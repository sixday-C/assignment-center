import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { asc, count, eq, inArray } from 'drizzle-orm';
import {
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';

import {
  assignment,
  assignmentRecipient,
  assignmentSubmission,
  rosterPerson,
} from '@server/database/schema';
import type {
  AssignmentExtraRecipientDto,
  AssignmentPersonDto,
  AssignmentRecipientListResponse,
  AssignmentRecipientStatusDto,
  AssignmentStatus,
  SubmissionListParams,
} from '@shared/api.interface';

import { normalizePaging } from './paging';
import type { AssignmentExecutor } from './types';

const EXTRA_KEY_PREFIX = 'extra:';

/** 发布时冻结的应填接收人：userId 为 null 表示身份未映射，仍计入应填但不授予提交权限 */
export interface RecipientSeed {
  recipientKey: string;
  personKey: string | null;
  userId: string | null;
  name: string;
  department: string;
  groupNames: string[];
}

interface ExistingRecipient {
  id: string;
  recipientKey: string;
  userId: string | null;
  name: string;
  department: string;
  groupNames: string[];
}

@Injectable()
export class AssignmentRecipientService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  /**
   * 应填名单快照：名册人员优先，临时接收人按 userId 去重，
   * 名册中出现多人绑定同一妙搭账号时直接 409，绝不默默错授身份。
   */
  async buildSeeds(
    people: AssignmentPersonDto[],
    extraRecipients: AssignmentExtraRecipientDto[],
    verified?: Map<string,string|null>,
  ): Promise<RecipientSeed[]> {
    const miaodaUserIds = verified??await this.loadMiaodaUserIds(
      people.map((person: AssignmentPersonDto) => person.personKey),
    );

    const ownerByUserId = new Map<string, string>();
    const seeds: RecipientSeed[] = [];

    people.forEach((person: AssignmentPersonDto) => {
      const userId = miaodaUserIds.get(person.personKey) ?? null;
      if (userId) {
        const owner = ownerByUserId.get(userId);
        if (owner && owner !== person.personKey) {
          throw new ConflictException(
            '名册中有多人绑定同一个妙搭账号，请先核对企业邮箱后重新发布',
          );
        }
        ownerByUserId.set(userId, person.personKey);
      }
      seeds.push({
        recipientKey: person.personKey,
        personKey: person.personKey,
        userId,
        name: person.name,
        department: person.department,
        groupNames: person.groupNames,
      });
    });

    extraRecipients.forEach((recipient: AssignmentExtraRecipientDto) => {
      // 跨组去重后名册优先：临时接收人命中已映射的名册账号时不再重复计入
      if (ownerByUserId.has(recipient.userId)) return;
      ownerByUserId.set(recipient.userId, `${EXTRA_KEY_PREFIX}${recipient.userId}`);
      seeds.push({
        recipientKey: `${EXTRA_KEY_PREFIX}${recipient.userId}`,
        personKey: null,
        userId: recipient.userId,
        name: recipient.name,
        department: '',
        groupNames: [],
      });
    });

    return seeds;
  }

  /**
   * 同步应填名单（调用方已持有 assignment 行锁的同一事务）：
   * - 已有提交：不允许改回草稿或改变应填名单（keys + userIds 对比），只更新展示信息；
   * - 无提交：整体重建名单，草稿状态清空名单。
   */
  async syncRecipients(
    executor: AssignmentExecutor,
    assignmentId: string,
    seeds: RecipientSeed[],
    status: AssignmentStatus,
    actorUserId: string,
  ): Promise<void> {
    const existing = await executor
      .select({
        id: assignmentRecipient.id,
        recipientKey: assignmentRecipient.recipientKey,
        userId: assignmentRecipient.userId,
        name: assignmentRecipient.name,
        department: assignmentRecipient.department,
        groupNames: assignmentRecipient.groupNames,
      })
      .from(assignmentRecipient)
      .where(eq(assignmentRecipient.assignmentId, assignmentId));

    const submittedRows = await executor
      .select({ id: assignmentSubmission.id })
      .from(assignmentSubmission)
      .where(eq(assignmentSubmission.assignmentId, assignmentId))
      .limit(1);
    const hasSubmissions = submittedRows.length > 0;

    const desiredByKey = new Map<string, RecipientSeed>(
      seeds.map((seed: RecipientSeed) => [seed.recipientKey, seed]),
    );
    const existingByKey = new Map<string, ExistingRecipient>(
      existing.map((row) => [row.recipientKey, row]),
    );
    const sameKeys =
      existing.length === seeds.length &&
      existing.every((row) => desiredByKey.has(row.recipientKey));

    if (hasSubmissions) {
      if (status !== 'published') {
        throw new ConflictException(
          '已有接收人提交，不能改回草稿；如需调整请新建作业',
        );
      }
      const identityChanged = seeds.some(
        (seed: RecipientSeed) =>
          (existingByKey.get(seed.recipientKey)?.userId ?? null) !== seed.userId,
      );
      if (!sameKeys || identityChanged) {
        throw new ConflictException(
          '已有接收人提交，不能再修改应填名单；如需调整请新建作业',
        );
      }
      await this.updateDescriptions(executor, seeds, existingByKey, actorUserId);
      return;
    }

    // 保留仍在名单内的行，防止旧版催报明细因外键级联丢失。
    const removedIds=existing.filter(row=>!desiredByKey.has(row.recipientKey)).map(row=>row.id);
    if(removedIds.length) {
      await executor.delete(assignmentRecipient).where(inArray(assignmentRecipient.id,removedIds));
    }
    if(status!=='published'||seeds.length===0)return;
    await this.updateDescriptions(executor,seeds,existingByKey,actorUserId);
    const additions=seeds.filter(seed=>!existingByKey.has(seed.recipientKey));
    if(!additions.length)return;

    await executor.insert(assignmentRecipient).values(
      additions.map((seed: RecipientSeed) => ({
        assignmentId,
        recipientKey: seed.recipientKey,
        personKey: seed.personKey,
        userId: seed.userId,
        name: seed.name,
        department: seed.department,
        groupNames: seed.groupNames,
        createdBy: actorUserId,
        updatedBy: actorUserId,
      })),
    );
  }

  /** 名单 + 本人已填时间 + 逾期标记（名单对登录用户可读，正文另受限制） */
  async listStatuses(
    assignmentId: string,
    params: SubmissionListParams,
  ): Promise<AssignmentRecipientListResponse> {
    const assignmentRows = await this.db
      .select({ id: assignment.id, dueAt: assignment.dueAt })
      .from(assignment)
      .where(eq(assignment.id, assignmentId))
      .limit(1);
    if (assignmentRows.length === 0) {
      throw new NotFoundException('作业不存在或已被删除');
    }
    const dueAt = assignmentRows[0].dueAt ?? null;

    const { page, pageSize, offset } = normalizePaging(params);
    const totals = await this.db
      .select({ value: count() })
      .from(assignmentRecipient)
      .where(eq(assignmentRecipient.assignmentId, assignmentId));
    const rows = await this.db
      .select({
        recipientKey: assignmentRecipient.recipientKey,
        name: assignmentRecipient.name,
        department: assignmentRecipient.department,
        groupNames: assignmentRecipient.groupNames,
        userId: assignmentRecipient.userId,
        submittedAt: assignmentSubmission.submittedAt,
      })
      .from(assignmentRecipient)
      .leftJoin(
        assignmentSubmission,
        eq(assignmentSubmission.recipientId, assignmentRecipient.id),
      )
      .where(eq(assignmentRecipient.assignmentId, assignmentId))
      .orderBy(
        asc(assignmentRecipient.createdAt),
        asc(assignmentRecipient.recipientKey),
      )
      .limit(pageSize)
      .offset(offset);

    const items: AssignmentRecipientStatusDto[] = rows.map((row) => ({
      recipientKey: row.recipientKey,
      name: row.name,
      department: row.department,
      groupNames: row.groupNames ?? [],
      identityMapped: Boolean(row.userId),
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
      late: isLate(row.submittedAt ?? null, dueAt),
    }));

    return {
      items,
      total: totals[0]?.value ?? 0,
      page,
      pageSize,
    };
  }

  private async updateDescriptions(
    executor: AssignmentExecutor,
    seeds: RecipientSeed[],
    existingByKey: Map<string, ExistingRecipient>,
    actorUserId: string,
  ): Promise<void> {
    for (const seed of seeds) {
      const current = existingByKey.get(seed.recipientKey);
      if (!current) continue;
      const changed =
        current.name !== seed.name ||
        current.department !== seed.department ||
        (current.groupNames ?? []).join('|') !== seed.groupNames.join('|');
      if (!changed) continue;
      await executor
        .update(assignmentRecipient)
        .set({
          name: seed.name,
          department: seed.department,
          groupNames: seed.groupNames,
          updatedAt: new Date(),
          updatedBy: actorUserId,
        })
        .where(eq(assignmentRecipient.id, current.id));
    }
  }

  private async loadMiaodaUserIds(
    personKeys: string[],
  ): Promise<Map<string, string | null>> {
    const map = new Map<string, string | null>();
    if (personKeys.length === 0) return map;

    const rows = await this.db
      .select({
        personKey: rosterPerson.personKey,
        miaodaUserId: rosterPerson.miaodaUserId,
      })
      .from(rosterPerson)
      .where(inArray(rosterPerson.personKey, personKeys));

    rows.forEach((row) => {
      map.set(row.personKey, row.miaodaUserId ?? null);
    });
    return map;
  }
}

export const isLate = (
  submittedAt: Date | null,
  dueAt: Date | null,
): boolean => Boolean(submittedAt && dueAt && submittedAt > dueAt);
