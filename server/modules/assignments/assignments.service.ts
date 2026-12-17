import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  AuthNPaasService,
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';

import { assignment, rosterEntry, rosterPerson } from '@server/database/schema';
import type {
  AssignmentDetailResponse,
  AssignmentExtraRecipientDto,
  AssignmentListResponse,
  AssignmentPersonDto,
  AssignmentRecordDto,
  NotifyRecipientDto,
  NotifyStatus,
  RosterEntryDto,
  RosterResponse,
  VerifyRosterItemDto,
  VerifyRosterResponse,
} from '@shared/api.interface';
import { isAssignmentPriority, isAssignmentStatus } from '@shared/api.interface';

import {
  parseExtraRecipients,
  parseNotifyResults,
  parsePeopleSnapshot,
  toAssignmentRecordDto,
} from './assignment.mapper';
import { AssignmentCompletionService } from './assignment-completion.service';
import { AssignmentRecipientService } from './assignment-recipient.service';
import { buildSubmissionUrl } from './app-url';
import type { SaveAssignmentDto } from './dto/save-assignment.dto';
import { buildNotifyBody } from './notify-message';
import {
  PluginNotifyService,
  type NotifyTarget,
} from './plugin-notify.service';
import type { AssignmentActor } from './types';

type PersonContact = {
  name: string;
  email: string | null;
  miaodaUserId: string | null;
  openId: string | null;
};

type AssignmentRow = typeof assignment.$inferSelect;

interface AssignmentPayload {
  values: typeof assignment.$inferInsert;
  people: AssignmentPersonDto[];
  extraRecipients: AssignmentExtraRecipientDto[];
}

const MAX_LIST_ITEMS = 200;
const NOTIFY_BATCH_SIZE = 5;
const EXTRA_KEY_PREFIX = 'extra:';
const LIST_USERS_BATCH = 100;

@Injectable()
export class AssignmentsService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly pluginNotify: PluginNotifyService,
    private readonly completionService: AssignmentCompletionService,
    private readonly recipientService: AssignmentRecipientService,
    @Inject(AuthNPaasService)
    private readonly authNPaas: AuthNPaasService,
  ) {}

  async listRoster(): Promise<RosterResponse> {
    const rows = await this.db
      .select({
        personKey: rosterEntry.personKey,
        name: rosterPerson.name,
        email: rosterPerson.email,
        openId: rosterPerson.openId,
        trackL3Id: rosterEntry.trackL3Id,
        trackL3Name: rosterEntry.trackL3Name,
        trackGroupId: rosterEntry.trackGroupId,
        trackGroupName: rosterEntry.trackGroupName,
        department: rosterEntry.department,
        sortOrder: rosterEntry.sortOrder,
      })
      .from(rosterEntry)
      .innerJoin(
        rosterPerson,
        eq(rosterPerson.personKey, rosterEntry.personKey),
      )
      .orderBy(asc(rosterPerson.sortOrder), asc(rosterEntry.sortOrder));

    const entries: RosterEntryDto[] = rows.map((row: RosterEntryDto) => ({
      ...row,
      email: row.email ?? null,
      openId: row.openId ?? null,
    }));
    return { entries };
  }

  async list(): Promise<AssignmentListResponse> {
    const rows = await this.db
      .select()
      .from(assignment)
      .orderBy(desc(assignment.createdAt))
      .limit(MAX_LIST_ITEMS);

    const counts = await this.completionService.countsFor(
      rows.map((row: AssignmentRow) => row.id),
    );
    return {
      items: rows.map((row: AssignmentRow) =>
        toAssignmentRecordDto(
          row,
          this.completionService.toCompletion(counts.get(row.id)),
        ),
      ),
    };
  }

  async getById(id: string): Promise<AssignmentDetailResponse> {
    const rows = await this.db
      .select()
      .from(assignment)
      .where(eq(assignment.id, id))
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException('作业不存在或已被删除');
    }
    return { item: await this.toDetailRecord(rows[0]) };
  }

  async create(
    dto: SaveAssignmentDto,
    actor: AssignmentActor,
  ): Promise<AssignmentDetailResponse> {
    if (!actor.userId) {
      throw new ForbiddenException('当前登录上下文缺少用户身份');
    }
    const payload = await this.buildPayload(dto, actor.userId);
    const seeds =
      dto.status === 'published'
        ? await this.recipientService.buildSeeds(
            payload.people,
            payload.extraRecipients,
          )
        : [];

    // 作业行与应填名单快照同一事务，任一失败共同回滚
    const saved = await this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(assignment)
        .values(payload.values)
        .returning();
      const row: AssignmentRow = inserted[0];
      if (row.status === 'published') {
        await this.recipientService.syncRecipients(
          tx,
          row.id,
          seeds,
          'published',
          actor.userId,
        );
      }
      return row;
    });

    const finalRow =
      saved.status === 'published'
        ? await this.applyNotify(
            saved,
            buildSubmissionUrl(actor.origin, saved.id),
          )
        : saved;
    return { item: await this.toDetailRecord(finalRow) };
  }

  async update(
    id: string,
    dto: SaveAssignmentDto,
    actor: AssignmentActor,
  ): Promise<AssignmentDetailResponse> {
    const payload = await this.buildPayload(dto, actor.userId);
    const seeds =
      dto.status === 'published'
        ? await this.recipientService.buildSeeds(
            payload.people,
            payload.extraRecipients,
          )
        : [];

    const result = await this.db.transaction(async (tx) => {
      // 与提交互斥：锁定作业行后再变更名单，避免并发写入交叉
      await tx.execute(
        sql`SELECT id FROM assignment WHERE id = ${id} FOR UPDATE`,
      );
      const locked = await tx
        .select({
          id: assignment.id,
          status: assignment.status,
          publishedAt: assignment.publishedAt,
          createdBy: assignment.createdBy,
        })
        .from(assignment)
        .where(eq(assignment.id, id))
        .limit(1);

      if (locked.length === 0) {
        throw new NotFoundException('作业不存在或已被删除');
      }
      const existing = locked[0];
      this.assertCanManage(existing.createdBy ?? null, actor.userId);
      const wasPublished = existing.status === 'published';
      const publishedAt =
        dto.status === 'published'
          ? existing.publishedAt ?? new Date()
          : existing.publishedAt;

      const updated = await tx
        .update(assignment)
        .set({
          ...payload.values,
          publishedAt,
          createdBy: existing.createdBy,
          updatedBy: actor.userId,
          updatedAt: new Date(),
        })
        .where(eq(assignment.id, id))
        .returning();

      if (updated.length === 0) {
        throw new NotFoundException('作业不存在或已被删除');
      }
      const row = updated[0];
      const status = isAssignmentStatus(row.status) ? row.status : 'draft';
      await this.recipientService.syncRecipients(
        tx,
        row.id,
        seeds,
        status,
        actor.userId,
      );
      return { row, wasPublished };
    });

    const finalRow =
      result.row.status === 'published'
        ? await this.applyNotify(
            result.row,
            buildSubmissionUrl(actor.origin, result.row.id),
            // 已发布过的作业不重复打扰已发送的人，只补发失败的人
            result.wasPublished,
          )
        : result.row;
    return { item: await this.toDetailRecord(finalRow) };
  }

  /** 重试发送：只补发上次没有发送成功的人，已发送的不重复打扰 */
  async retryNotify(
    id: string,
    actor: AssignmentActor,
  ): Promise<AssignmentDetailResponse> {
    const rows = await this.db
      .select()
      .from(assignment)
      .where(eq(assignment.id, id))
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException('作业不存在或已被删除');
    }
    const row = rows[0];
    this.assertCanManage(row.createdBy ?? null, actor.userId);
    if (row.status !== 'published') {
      throw new BadRequestException('草稿还没有发布，不能重试通知');
    }

    const updated = await this.applyNotify(
      row,
      buildSubmissionUrl(actor.origin, row.id),
      true,
    );
    return { item: await this.toDetailRecord(updated) };
  }

  private async buildPayload(
    dto: SaveAssignmentDto,
    actorUserId: string,
  ): Promise<AssignmentPayload> {
    const personKeys: string[] = Array.from(new Set(dto.personKeys));
    const people: AssignmentPersonDto[] = await this.resolvePeople(personKeys);
    const extraRecipientUserIds: string[] = Array.from(
      new Set(dto.extraRecipientUserIds ?? []),
    );
    const extraRecipients: AssignmentExtraRecipientDto[] =
      await this.resolveExtraRecipients(extraRecipientUserIds);

    if (
      dto.status === 'published' &&
      people.length + extraRecipients.length === 0
    ) {
      throw new BadRequestException('发布前至少要选择 1 位接收人');
    }

    return {
      people,
      extraRecipients,
      values: {
        title: dto.title.trim() || '未命名作业',
        period: dto.period.trim(),
        dueAt: this.parseDueAt(dto.dueAt),
        priority: dto.priority,
        category: dto.category ?? 'other',
        formLink: this.normalizeFormLink(dto.formLink),
        l3Ids: Array.from(new Set(dto.l3Ids)),
        personKeys,
        peopleSnapshot: people,
        extraRecipients,
        status: dto.status,
        notifiedCount: people.length + extraRecipients.length,
        publishedAt: dto.status === 'published' ? new Date() : null,
        createdBy: actorUserId,
        updatedBy: actorUserId,
      },
    };
  }

  /** 填报链接选填：留空保存空串，非空必须是 http(s) 链接 */
  private normalizeFormLink(value: string | undefined): string {
    const trimmed = (value ?? '').trim();
    if (!trimmed) return '';
    if (!/^https?:\/\/\S+$/iu.test(trimmed)) {
      throw new BadRequestException(
        '填报链接需以 http:// 或 https:// 开头，或留空',
      );
    }
    return trimmed;
  }

  /** 只有发布人能修改或补发 */
  private assertCanManage(
    createdByUserId: string | null,
    userId: string,
  ): void {
    if (!userId) {
      throw new ForbiddenException('当前登录上下文缺少用户身份');
    }
    if (createdByUserId !== userId) {
      throw new ForbiddenException('只有作业发布人可以修改或补发这份作业');
    }
  }

  /** 统一出口：完成态一律来自真实计数查询 */
  private async toDetailRecord(
    row: AssignmentRow,
  ): Promise<AssignmentRecordDto> {
    const counts = await this.completionService.countsFor([row.id]);
    return toAssignmentRecordDto(
      row,
      this.completionService.toCompletion(counts.get(row.id)),
    );
  }

  private parseDueAt(value: string | null | undefined): Date | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('截止时间格式不正确');
    }
    return date;
  }

  private async resolvePeople(
    personKeys: string[],
  ): Promise<AssignmentPersonDto[]> {
    if (personKeys.length === 0) return [];

    const rows = await this.db
      .select({
        personKey: rosterEntry.personKey,
        name: rosterPerson.name,
        department: rosterEntry.department,
        trackL3Id: rosterEntry.trackL3Id,
        trackGroupName: rosterEntry.trackGroupName,
      })
      .from(rosterEntry)
      .innerJoin(
        rosterPerson,
        eq(rosterPerson.personKey, rosterEntry.personKey),
      )
      .where(inArray(rosterEntry.personKey, personKeys))
      .orderBy(asc(rosterPerson.sortOrder), asc(rosterEntry.sortOrder));

    const byKey = new Map<string, AssignmentPersonDto>();
    rows.forEach((row) => {
      const existing = byKey.get(row.personKey);
      if (!existing) {
        byKey.set(row.personKey, {
          personKey: row.personKey,
          name: row.name,
          department: row.department,
          groupNames: [row.trackGroupName],
          l3Ids: [row.trackL3Id],
        });
        return;
      }
      if (!existing.groupNames.includes(row.trackGroupName)) {
        existing.groupNames.push(row.trackGroupName);
      }
      if (!existing.l3Ids.includes(row.trackL3Id)) {
        existing.l3Ids.push(row.trackL3Id);
      }
    });

    return personKeys.flatMap((personKey: string) => {
      const person = byKey.get(personKey);
      return person ? [person] : [];
    });
  }

  /** 通讯录临时接收人：按 userId 去重后经平台通讯录回查真实姓名作快照 */
  private async resolveExtraRecipients(
    userIds: string[],
  ): Promise<AssignmentExtraRecipientDto[]> {
    if (userIds.length === 0) return [];

    const nameByUserId = new Map<string, string>();
    for (let index = 0; index < userIds.length; index += LIST_USERS_BATCH) {
      const batch = userIds.slice(index, index + LIST_USERS_BATCH);
      try {
        const users = await this.authNPaas.listUsersByIds(batch);
        batch.forEach((userId: string, batchIndex: number) => {
          const name =
            users[batchIndex]?.name?.zh_cn ??
            users[batchIndex]?.name?.en_us ??
            '';
          if (name) nameByUserId.set(userId, name);
        });
      } catch {
        throw new BadRequestException('通讯录接收人解析失败，请稍后重试');
      }
    }

    const missing = userIds.filter(
      (userId: string) => !nameByUserId.has(userId),
    ).length;
    if (missing > 0) {
      throw new BadRequestException(
        `通讯录接收人中有 ${missing} 位查不到账号，请重新选择`,
      );
    }

    return userIds.map((userId: string) => ({
      userId,
      name: nameByUserId.get(userId) ?? '',
    }));
  }

  /** 发布 / 重试时按人发送飞书单聊提醒，并把结果写回记录 */
  private async applyNotify(
    row: AssignmentRow,
    formUrl: string,
    onlyFailed = false,
  ): Promise<AssignmentRow> {
    const people = parsePeopleSnapshot(row.peopleSnapshot);
    const extraRecipients = parseExtraRecipients(row.extraRecipients);
    const previous = onlyFailed ? parseNotifyResults(row.notifyResults) : [];
    const previousSent = new Map<string, NotifyRecipientDto>(
      previous
        .filter((item: NotifyRecipientDto) => item.status === 'sent')
        .map((item: NotifyRecipientDto) => [item.personKey, item]),
    );

    const contacts = await this.loadPersonContacts(
      people.map((person: AssignmentPersonDto) => person.personKey),
    );
    const targets: NotifyTarget[] = [
      ...people.map((person: AssignmentPersonDto): NotifyTarget => {
        const contact = contacts.get(person.personKey);
        return {
          personKey: person.personKey,
          name: person.name,
          email: contact?.email ?? null,
          miaodaUserId: contact?.miaodaUserId ?? null,
          openId: contact?.openId ?? null,
        };
      }),
      ...extraRecipients.map(
        (recipient: AssignmentExtraRecipientDto): NotifyTarget => ({
          personKey: `${EXTRA_KEY_PREFIX}${recipient.userId}`,
          name: recipient.name,
          email: null,
          miaodaUserId: recipient.userId,
          openId: null,
        }),
      ),
    ];
    const resolved = await this.pluginNotify.resolvePeople(targets);
    await this.cacheMiaodaUserIds(targets, resolved);
    const priority = isAssignmentPriority(row.priority)
      ? row.priority
      : 'medium';
    const body = buildNotifyBody({
      title: row.title,
      period: row.period,
      dueAt: row.dueAt,
      priority,
    });

    const fresh = new Map<string, NotifyRecipientDto>();
    const pending = targets.filter(
      (target: NotifyTarget) => !previousSent.has(target.personKey),
    );

    for (let index = 0; index < pending.length; index += NOTIFY_BATCH_SIZE) {
      const batch = pending.slice(index, index + NOTIFY_BATCH_SIZE);
      const results = await Promise.all(
        batch.map(
          async (target: NotifyTarget): Promise<NotifyRecipientDto> => {
            const isExtra = target.personKey.startsWith(EXTRA_KEY_PREFIX);
            if (!isExtra && !target.email) {
              return {
                personKey: target.personKey,
                name: target.name,
                openId: null,
                recipientId: null,
                status: 'failed',
                error: 'MISSING_EMAIL 名册缺少企业邮箱',
              };
            }
            const resolution = resolved.get(target.personKey);
            if (!resolution?.userId) {
              return {
                personKey: target.personKey,
                name: target.name,
                openId: null,
                recipientId: null,
                status: 'failed',
                error:
                  resolution?.error ??
                  'RECIPIENT_NOT_FOUND 企业邮箱未匹配到妙搭用户',
              };
            }
            const send = await this.pluginNotify.sendCard(
              resolution.userId,
              body,
              formUrl,
            );
            return {
              personKey: target.personKey,
              name: target.name,
              openId: null,
              recipientId: resolution.userId,
              status: send.ok ? 'sent' : 'failed',
              error: send.ok ? null : send.error,
            };
          },
        ),
      );
      results.forEach((item: NotifyRecipientDto) =>
        fresh.set(item.personKey, item),
      );
    }

    const recipients: NotifyRecipientDto[] = targets.flatMap(
      (target: NotifyTarget) => {
        const result =
          fresh.get(target.personKey) ?? previousSent.get(target.personKey);
        return result ? [result] : [];
      },
    );

    const successCount = recipients.filter(
      (item: NotifyRecipientDto) => item.status === 'sent',
    ).length;
    const failedCount = recipients.length - successCount;

    let status: NotifyStatus = 'pending';
    let errorCode: string | null = null;
    let message: string | null = null;

    if (targets.length === 0) {
      status = 'no_recipient';
      errorCode = 'EMPTY_LIST';
      message = '名单为空，没有需要发送的接收人。';
    } else if (successCount === recipients.length) {
      status = 'sent';
      message = `已给 ${successCount} 人发送飞书单聊提醒。`;
    } else if (successCount > 0) {
      status = 'partial';
      errorCode = 'MESSAGE_SEND_PARTIAL';
      message = `发送成功 ${successCount} 人，失败 ${failedCount} 人，可重试失败的人。`;
    } else {
      status = 'failed';
      errorCode = 'MESSAGE_SEND_FAILED';
      message = `${failedCount} 人全部发送失败，可重试。`;
    }

    const updated = await this.db
      .update(assignment)
      .set({
        notifyStatus: status,
        notifyChannel: 'app_bot',
        notifyErrorCode: errorCode,
        notifyMessage: message,
        notifySentAt: new Date(),
        notifySuccessCount: successCount,
        notifyFailedCount: failedCount,
        notifyResults: recipients,
        updatedAt: new Date(),
      })
      .where(eq(assignment.id, row.id))
      .returning();

    return updated[0] ?? row;
  }

  /** 只读校验勾选人员的收件人解析结果，不发消息、不创建作业 */
  async verifyNotifyTargets(
    personKeys: string[],
  ): Promise<VerifyRosterResponse> {
    const uniqueKeys = Array.from(new Set(personKeys));
    if (uniqueKeys.length === 0) {
      return { total: 0, matched: 0, unmatchedCount: 0, items: [] };
    }
    const contacts = await this.loadPersonContacts(uniqueKeys);
    const targets: NotifyTarget[] = uniqueKeys.map((personKey: string) => ({
      personKey,
      name: contacts.get(personKey)?.name ?? personKey,
      email: contacts.get(personKey)?.email ?? null,
      miaodaUserId: contacts.get(personKey)?.miaodaUserId ?? null,
      openId: contacts.get(personKey)?.openId ?? null,
    }));
    const resolved = await this.pluginNotify.resolvePeople(targets);

    const items: VerifyRosterItemDto[] = targets.map((target: NotifyTarget) => {
      const resolution = resolved.get(target.personKey);
      return {
        personKey: target.personKey,
        name: target.name,
        email: target.email,
        recipientId: resolution?.userId ?? null,
        reason: resolution?.error ?? null,
      };
    });
    const matched = items.filter(
      (item: VerifyRosterItemDto) => item.recipientId !== null,
    ).length;
    return {
      total: items.length,
      matched,
      unmatchedCount: items.length - matched,
      items,
    };
  }

  /** 把本次平台转换得到的妙搭 userId 回填名册，后续发送直接走缓存 */
  private async cacheMiaodaUserIds(
    targets: NotifyTarget[],
    resolved: Map<string, { userId: string | null; error: string | null }>,
  ): Promise<void> {
    const updates = targets.filter((target: NotifyTarget) => {
      if (target.miaodaUserId) return false;
      return Boolean(resolved.get(target.personKey)?.userId);
    });
    if (updates.length === 0) return;

    await Promise.all(
      updates.map((target: NotifyTarget) =>
        this.db
          .update(rosterPerson)
          .set({
            miaodaUserId: resolved.get(target.personKey)?.userId ?? null,
            updatedAt: new Date(),
          })
          .where(eq(rosterPerson.personKey, target.personKey)),
      ),
    );
  }

  private async loadPersonContacts(
    personKeys: string[],
  ): Promise<Map<string, PersonContact>> {
    const contacts = new Map<string, PersonContact>();
    if (personKeys.length === 0) return contacts;

    const rows = await this.db
      .select({
        personKey: rosterPerson.personKey,
        name: rosterPerson.name,
        email: rosterPerson.email,
        miaodaUserId: rosterPerson.miaodaUserId,
        openId: rosterPerson.openId,
      })
      .from(rosterPerson)
      .where(inArray(rosterPerson.personKey, personKeys));

    rows.forEach((row) => {
      contacts.set(row.personKey, {
        name: row.name,
        email: row.email ?? null,
        miaodaUserId: row.miaodaUserId ?? null,
        openId: row.openId ?? null,
      });
    });
    return contacts;
  }
}
