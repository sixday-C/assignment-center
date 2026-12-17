import {
  BadRequestException, ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import {
  AuthNPaasService,
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';

import { notice } from '@server/database/notices';
import { and, inArray as inList } from 'drizzle-orm';
import { assignment, rosterEntry, rosterPerson } from '@server/database/schema';
import type {
  AssignmentDetailResponse,
  AssignmentExtraRecipientDto,
  AssignmentListResponse,
  AssignmentPersonDto,
  AssignmentRecordDto,

  RosterEntryDto,
  RosterResponse,
  VerifyRosterItemDto,
  VerifyRosterResponse,
} from '@shared/api.interface';
import { isAssignmentStatus } from '@shared/api.interface';

import {

  toAssignmentRecordDto,
} from './assignment.mapper';
import { AssignmentCompletionService } from './assignment-completion.service';
import { AssignmentRecipientService } from './assignment-recipient.service';
import { ReminderService } from './reminder.service';
import type { SaveAssignmentDto } from './dto/save-assignment.dto';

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
  seeds:import('./assignment-recipient.service').RecipientSeed[];
  values: typeof assignment.$inferInsert;
  people: AssignmentPersonDto[];
  extraRecipients: AssignmentExtraRecipientDto[];
}


const LIST_USERS_BATCH = 100;

@Injectable()
export class AssignmentsService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly reminders: ReminderService,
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
        accountId: rosterPerson.miaodaUserId,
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

  async list(page:number=1): Promise<AssignmentListResponse> {
    const rows = await this.db
      .select()
      .from(assignment)
      .orderBy(desc(assignment.createdAt),desc(assignment.id)).limit(101).offset((page-1)*100);
    const more=rows.length>100;
    if(more)rows.pop();

    const counts = await this.completionService.countsFor(
      rows.map((row: AssignmentRow) => row.id),
    );
    return {
      more,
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

  async preview(dto:SaveAssignmentDto) {
    const {people,extraRecipients,seeds}=await this.buildPayload(dto,'');
    return {people,extraRecipients,keys:seeds.map(s=>s.recipientKey),identities:seeds.map(s=>s.userId)};
  }

  create(dto:SaveAssignmentDto, actor:AssignmentActor){
    return this.save(null,dto,actor);
  }
  update(id:string,dto:SaveAssignmentDto,actor:AssignmentActor){
    return this.save(id,dto,actor);
  }

  private async save(id:string|null,dto:SaveAssignmentDto,actor:AssignmentActor):Promise<AssignmentDetailResponse>{
    if(!actor.userId) throw new ForbiddenException('请先登录');
    if(id) {
      const [owner]=await this.db.select({userId:assignment.createdBy}).from(assignment).where(eq(assignment.id,id));
      if(!owner) throw new NotFoundException('作业不存在');
      this.assertCanManage(owner.userId,actor.userId);
    }
    const {values,seeds}=await this.buildPayload(dto,actor.userId);
    const {row,job}=await this.db.transaction(async tx=>{
      const existing=id?(await tx.select().from(assignment).where(eq(assignment.id,id)).for('update'))[0]:null;
      if(id&&!existing) throw new NotFoundException('作业不存在');
      if(existing) this.assertCanManage(existing.createdBy,actor.userId);
      const published=existing?.status==='published';
      if(existing?.ended) throw new ConflictException('请先重新开启作业');
      if(published && dto.status!=='published') throw new ConflictException('已发布作业不能退回草稿');
      if(published && dto.notifyOnPublish) throw new ConflictException('作业已发布，请通过催报入口发送提醒');
      const initial=!published && dto.status==='published' && dto.notifyOnPublish===true;
      if(!published && dto.status==='published' && !initial) {values.notifyMessage='首次通知未开启';values.notifyStatus='not_requested';}
      const [row]=existing?await tx.update(assignment).set({...values,updatedAt:new Date(),publishedAt:existing.publishedAt??values.publishedAt})
        .where(eq(assignment.id,existing.id)).returning():await tx.insert(assignment).values(values).returning();
      await this.recipientService.syncRecipients(tx,row.id,seeds,isAssignmentStatus(row.status)?row.status:'draft',actor.userId);
      const job=await this.reminders.configure(tx,row,actor,initial,dto.reminders);
      return {row,job};
    });
    if(job) {
      // 发布已提交。即使通道出现异常，也不能让前端误判发布失败并新建重复作业。
      try { await this.reminders.run(job); } catch(error) { console.error('首次通知待核对',job,error); }
      return this.getById(row.id);
    }
    return {item:await this.toDetailRecord(row)};
  }

  async setEnded(id:string,actor:AssignmentActor,ended:boolean) {
    await this.db.transaction(async tx=>{
      const [row]=await tx.select().from(assignment).where(eq(assignment.id,id)).for('update');
      if(!row)throw new NotFoundException('作业不存在');
      this.assertCanManage(row.createdBy,actor.userId);
      if(row.status!=='published')throw new BadRequestException('草稿不能结束');
      const [running]=await tx.select().from(notice).where(and(eq(notice.assignmentId,id),eq(notice.state,'running'))).limit(1);
      if(running)throw new ConflictException('正在发送通知，请稍后重试');
      await tx.update(assignment).set({ended,updatedAt:new Date()}).where(eq(assignment.id,id));
      if(ended)await tx.update(notice).set({state:'cancelled',updatedAt:new Date()}).where(and(eq(notice.assignmentId,id),inList(notice.state,['waiting','draft'])));
    });
    return this.getById(id);
  }

  async retryNotify(id:string,actor:AssignmentActor) {
    await this.reminders.retry(id,actor);
    return this.getById(id);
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
    const extras: AssignmentExtraRecipientDto[] =
      await this.resolveExtraRecipients(extraRecipientUserIds);

    if(people.length!==personKeys.length) throw new BadRequestException('名册已变化，请重新核对名单');
    const due=this.parseDueAt(dto.dueAt);
    if(dto.status==='published') {
      if(!dto.title.trim()||!dto.period.trim()||!dto.formLink?.trim()) throw new BadRequestException('请填写作业名称、期次与填报链接');
      if(!due || due.getTime()<=Date.now()) throw new BadRequestException('截止时间需晚于当前时间');
    }
    const check=dto.status==='published'?await this.verifyNotifyTargets(personKeys):null;
    if(check?.unmatchedCount) {
      const failed=check.items.filter(item=>!item.recipientId);
      throw new BadRequestException('账号未核实，请检查名单或改用通讯录选择：'+failed.map(item=>item.name).join('、'));
    }
    const verified=check?new Map(check.items.map(item=>[item.personKey,item.recipientId])):undefined;
    const seeds=await this.recipientService.buildSeeds(people,extras,verified);
    if(dto.status==='published' && seeds.some(r=>!r.userId)){
      throw new BadRequestException('存在尚未绑定账号的成员，请先校验名单或通过通讯录重新选择');
    }
    if(dto.expectedIdentities && (dto.expectedIdentities.length!==seeds.length||seeds.some((r,i)=>r.userId!==dto.expectedIdentities?.[i]))) {
      throw new ConflictException('人员绑定已变化，请重新预览名单');
    }
    const confirmed=seeds.map(r=>r.recipientKey);
    if(dto.expectedKeys && (confirmed.length!==dto.expectedKeys.length || confirmed.some((k,i)=>k!==dto.expectedKeys?.[i]))) {
      throw new ConflictException('最终名单已变化，请重新预览');
    }
    const extraRecipients=extras.filter(e=>confirmed.includes('extra:'+e.userId));
    if (
      dto.status === 'published' &&
      seeds.length === 0
    ) {
      throw new BadRequestException('发布前至少要选择 1 位接收人');
    }

    return {
      people,
      seeds,
      extraRecipients,
      values: {
        title: dto.title.trim() || '未命名作业',
        period: dto.period.trim(),
        dueAt: due,
        priority: dto.priority,
        priorityManual: dto.priorityManual ?? true,
        category: dto.category ?? 'other',
        formLink: this.normalizeFormLink(dto.formLink),
        l3Ids: Array.from(new Set(dto.l3Ids)),
        personKeys,
        peopleSnapshot: people,
        extraRecipients,
        status: dto.status,
        notifiedCount: seeds.length,
        publishedAt: dto.status === 'published' ? new Date() : null,
        createdBy: actorUserId,
        updatedBy: actorUserId,
      },
    };
  }

  /** 草稿可留空，发布时必填 */
  private normalizeFormLink(value: string | undefined): string {
    const trimmed = (value ?? '').trim();
    if (!trimmed) return '';
    if (!/^https?:\/\/\S+$/iu.test(trimmed) || !URL.canParse(trimmed) || new URL(trimmed).username || new URL(trimmed).password) {
      throw new BadRequestException(
        '请输入有效的 http(s) 填报链接',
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
          if (name && users[batchIndex]?.miaodaUserID===userId) nameByUserId.set(userId, name);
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

  /** 只读校验勾选人员的收件人解析结果，不发消息、不创建作业 */
  async verifyNotifyTargets(
    personKeys: string[],extras:string[]=[],
  ): Promise<VerifyRosterResponse> {
    const uniqueKeys = Array.from(new Set(personKeys));
    if (uniqueKeys.length === 0 && !extras.length) {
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
    const known=new Set(items.map(r=>r.recipientId));
    const others=await this.resolveExtraRecipients([...new Set(extras)].filter(id=>!known.has(id)));
    for(const r of others)items.push({name:r.name,recipientId:r.userId,email:null,reason:null,personKey:'extra:'+r.userId});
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
