import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  isNotNull,
  isNull,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';

import {
  assignment,
  assignmentRecipient,
  assignmentSubmission,
} from '@server/database/schema';
import { isSubmissionKind } from '@shared/api.interface';
import type {
  AssignmentCategory,
  AssignmentCompletionDto,
  MyAssignmentDto,
  MyAssignmentListParams,
  MyAssignmentListResponse,
  SaveSubmissionResponse,
  SubmissionContextDto,
  SubmissionDetailResponse,
  SubmissionDto,
  SubmissionFilter,
  SubmissionListParams,
  SubmissionListResponse,
  SubmissionSummaryDto,
} from '@shared/api.interface';

import { AssignmentCompletionService } from './assignment-completion.service';
import { isLate } from './assignment-recipient.service';
import { toAssignmentRecordDto } from './assignment.mapper';
import { normalizePaging } from './paging';
import {
  SUBMISSION_KIND_CONTENT,
  SUBMISSION_KIND_EXTERNAL,
  toSubmissionDto,
  toSubmissionSummaryDto,
} from './submission.mapper';
import type { AssignmentActor } from './types';

type AssignmentRow = typeof assignment.$inferSelect;

interface MyAssignmentQueryParams extends MyAssignmentListParams {
  category?: AssignmentCategory;
  submissionStatus?: SubmissionFilter;
}

const MAX_CONTENT_LENGTH = 10000;

@Injectable()
export class AssignmentSubmissionService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly completionService: AssignmentCompletionService,
  ) {}

  /** 我的作业台：只看已发布且本人是接收人的作业 */
  async listMyAssignments(
    actor: AssignmentActor,
    params: MyAssignmentQueryParams,
  ): Promise<MyAssignmentListResponse> {
    if (!actor.userId) {
      throw new ForbiddenException('当前登录上下文缺少用户身份');
    }
    const { page, pageSize, offset } = normalizePaging(params);

    const conditions: SQL[] = [
      eq(assignmentRecipient.userId, actor.userId),
      eq(assignment.status, 'published'),
    ];
    if (params.category) {
      conditions.push(eq(assignment.category, params.category));
    }
    if (params.submissionStatus === 'pending') {
      conditions.push(isNull(assignmentSubmission.id));
    }
    if (params.submissionStatus === 'submitted') {
      conditions.push(isNotNull(assignmentSubmission.id));
    }
    const where = and(...conditions);

    const rows = await this.db
      .select({
        assignment,
        recipientName: assignmentRecipient.name,
        submittedAt: assignmentSubmission.submittedAt,
        modifiedAt: assignmentSubmission.modifiedAt,
      })
      .from(assignmentRecipient)
      .innerJoin(
        assignment,
        eq(assignment.id, assignmentRecipient.assignmentId),
      )
      .leftJoin(
        assignmentSubmission,
        eq(assignmentSubmission.recipientId, assignmentRecipient.id),
      )
      .where(where)
      .orderBy(desc(assignment.createdAt), asc(assignmentRecipient.recipientKey))
      .limit(pageSize)
      .offset(offset);

    const totals = await this.db
      .select({ value: count() })
      .from(assignmentRecipient)
      .innerJoin(
        assignment,
        eq(assignment.id, assignmentRecipient.assignmentId),
      )
      .leftJoin(
        assignmentSubmission,
        eq(assignmentSubmission.recipientId, assignmentRecipient.id),
      )
      .where(where);

    const counts = await this.completionService.countsFor(
      rows.map((row) => row.assignment.id),
    );
    const items: MyAssignmentDto[] = rows.map((row) => ({
      assignment: toAssignmentRecordDto(
        row.assignment,
        this.completionService.toCompletion(counts.get(row.assignment.id)),
      ),
      recipientName: row.recipientName,
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
      modifiedAt: row.modifiedAt ? row.modifiedAt.toISOString() : null,
      late: isLate(row.submittedAt ?? null, row.assignment.dueAt ?? null),
    }));

    return { items, total: totals[0]?.value ?? 0, page, pageSize };
  }

  async getContext(
    assignmentId: string,
    actor: AssignmentActor,
  ): Promise<SubmissionContextDto> {
    const row = await this.loadAssignment(assignmentId);
    const recipient = await this.loadRecipient(assignmentId, actor.userId);
    const mySubmission = recipient
      ? await this.loadOwnSubmission(
          recipient.id,
          row.dueAt ?? null,
          actor.userId,
        )
      : null;

    return {
      assignment: toAssignmentRecordDto(
        row,
        await this.completionFor(assignmentId),
      ),
      canSubmit: row.status === 'published' && recipient !== null,
      canViewSubmissions:
        recipient !== null || this.isPublisher(row, actor.userId),
      recipientName: recipient?.name ?? null,
      mySubmission,
    };
  }

  /**
   * 站内正文提交：与作业名单变更共用 assignment 行锁，
   * 同一接收人唯一一条，重复提交只更新正文与修改时间，首次提交时间不变。
   */
  async saveSubmission(
    assignmentId: string,
    actor: AssignmentActor,
    content: string,
  ): Promise<SaveSubmissionResponse> {
    if (!actor.userId) {
      throw new ForbiddenException('当前登录上下文缺少用户身份');
    }
    const trimmed = content.trim();
    if (!trimmed) {
      throw new BadRequestException('请填写作业正文后再提交');
    }
    if (trimmed.length > MAX_CONTENT_LENGTH) {
      throw new BadRequestException(
        `正文不能超过 ${MAX_CONTENT_LENGTH} 字，请精简后再提交`,
      );
    }

    const result = await this.db.transaction(async (tx) => {
      // 与名单变更互斥：同一作业行锁
      await tx.execute(
        sql`SELECT id FROM assignment WHERE id = ${assignmentId} FOR UPDATE`,
      );
      const rows = await tx
        .select()
        .from(assignment)
        .where(eq(assignment.id, assignmentId))
        .limit(1);
      if (rows.length === 0) {
        throw new NotFoundException('作业不存在或已被删除');
      }
      const assignmentRow: AssignmentRow = rows[0];
      if (assignmentRow.status !== 'published') {
        throw new ForbiddenException('作业尚未发布，不能提交');
      }

      const recipients = await tx
        .select({
          id: assignmentRecipient.id,
          recipientKey: assignmentRecipient.recipientKey,
          name: assignmentRecipient.name,
        })
        .from(assignmentRecipient)
        .where(
          and(
            eq(assignmentRecipient.assignmentId, assignmentId),
            eq(assignmentRecipient.userId, actor.userId),
          ),
        )
        .limit(1);
      if (recipients.length === 0) {
        throw new ForbiddenException('你不是本作业的接收人，不能提交');
      }
      const recipient = recipients[0];

      // 旧正文入口只写 kind=content：已确认外链填报的行不能被改成正文
      const existingRows = await tx
        .select({ kind: assignmentSubmission.kind })
        .from(assignmentSubmission)
        .where(eq(assignmentSubmission.recipientId, recipient.id))
        .limit(1);
      if (existingRows.length > 0) {
        const existingKind: string = existingRows[0].kind;
        if (!isSubmissionKind(existingKind)) {
          throw new BadRequestException(
            `历史填报类型「${existingKind}」无法识别，请联系发布人核查数据`,
          );
        }
        if (existingKind === SUBMISSION_KIND_EXTERNAL) {
          throw new ConflictException(
            '该接收人已确认外链填报，旧正文入口不再适用',
          );
        }
      }

      const now = new Date();
      const saved = await tx
        .insert(assignmentSubmission)
        .values({
          assignmentId,
          recipientId: recipient.id,
          userId: actor.userId,
          kind: SUBMISSION_KIND_CONTENT,
          content: trimmed,
          submittedAt: now,
          modifiedAt: now,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        })
        .onConflictDoUpdate({
          target: assignmentSubmission.recipientId,
          // 首次提交时间保持原值，只更新正文、修改时间与审计；kind 保持 content
          set: {
            kind: SUBMISSION_KIND_CONTENT,
            content: trimmed,
            modifiedAt: now,
            updatedAt: now,
            updatedBy: actor.userId,
          },
        })
        .returning();
      if (saved.length === 0) {
        throw new ConflictException('提交失败，请刷新后重试');
      }

      return {
        submission: saved[0],
        recipient,
        dueAt: assignmentRow.dueAt ?? null,
      };
    });

    return {
      item: toSubmissionDto(
        result.submission,
        result.recipient,
        result.dueAt,
        actor.userId,
      ),
      completion: await this.completionFor(assignmentId),
    };
  }

  /** 同作业提交摘要列表：仅本作业接收人或发布人可看 */
  async listSubmissions(
    assignmentId: string,
    actor: AssignmentActor,
    params: SubmissionListParams,
  ): Promise<SubmissionListResponse> {
    const row = await this.loadAssignment(assignmentId);
    const recipient = await this.loadRecipient(assignmentId, actor.userId);
    this.assertCanView(row, recipient !== null, actor.userId);

    const { page, pageSize, offset } = normalizePaging(params);
    const totals = await this.db
      .select({ value: count() })
      .from(assignmentSubmission)
      .where(eq(assignmentSubmission.assignmentId, assignmentId));
    const rows = await this.db
      .select({
        id: assignmentSubmission.id,
        assignmentId: assignmentSubmission.assignmentId,
        userId: assignmentSubmission.userId,
        kind: assignmentSubmission.kind,
        submittedAt: assignmentSubmission.submittedAt,
        modifiedAt: assignmentSubmission.modifiedAt,
        recipientKey: assignmentRecipient.recipientKey,
        name: assignmentRecipient.name,
      })
      .from(assignmentSubmission)
      .innerJoin(
        assignmentRecipient,
        eq(assignmentRecipient.id, assignmentSubmission.recipientId),
      )
      .where(eq(assignmentSubmission.assignmentId, assignmentId))
      .orderBy(
        asc(assignmentSubmission.submittedAt),
        asc(assignmentSubmission.id),
      )
      .limit(pageSize)
      .offset(offset);

    const items: SubmissionSummaryDto[] = rows.map((item) =>
      toSubmissionSummaryDto(item, row.dueAt ?? null, actor.userId),
    );
    return { items, total: totals[0]?.value ?? 0, page, pageSize };
  }

  /** 单条正文只读查看：跨作业提交一律 404，无资格 403 */
  async getSubmission(
    assignmentId: string,
    submissionId: string,
    actor: AssignmentActor,
  ): Promise<SubmissionDetailResponse> {
    const row = await this.loadAssignment(assignmentId);
    const rows = await this.db
      .select({
        id: assignmentSubmission.id,
        assignmentId: assignmentSubmission.assignmentId,
        userId: assignmentSubmission.userId,
        kind: assignmentSubmission.kind,
        content: assignmentSubmission.content,
        submittedAt: assignmentSubmission.submittedAt,
        modifiedAt: assignmentSubmission.modifiedAt,
        recipientKey: assignmentRecipient.recipientKey,
        name: assignmentRecipient.name,
      })
      .from(assignmentSubmission)
      .innerJoin(
        assignmentRecipient,
        eq(assignmentRecipient.id, assignmentSubmission.recipientId),
      )
      .where(
        and(
          eq(assignmentSubmission.id, submissionId),
          eq(assignmentSubmission.assignmentId, assignmentId),
        ),
      )
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException('提交记录不存在或已被删除');
    }
    const recipient = await this.loadRecipient(assignmentId, actor.userId);
    this.assertCanView(row, recipient !== null, actor.userId);

    return {
      item: toSubmissionDto(
        rows[0],
        rows[0],
        row.dueAt ?? null,
        actor.userId,
      ),
    };
  }

  private isPublisher(row: AssignmentRow, userId: string): boolean {
    return Boolean(userId) && row.createdBy === userId;
  }

  private assertCanView(
    row: AssignmentRow,
    isRecipient: boolean,
    userId: string,
  ): void {
    if (!isRecipient && !this.isPublisher(row, userId)) {
      throw new ForbiddenException(
        '只有本作业的接收人或发布人可以查看提交内容',
      );
    }
  }

  private async loadAssignment(assignmentId: string): Promise<AssignmentRow> {
    const rows = await this.db
      .select()
      .from(assignment)
      .where(eq(assignment.id, assignmentId))
      .limit(1);
    if (rows.length === 0) {
      throw new NotFoundException('作业不存在或已被删除');
    }
    return rows[0];
  }

  private async loadRecipient(
    assignmentId: string,
    userId: string,
  ): Promise<{ id: string; name: string; recipientKey: string } | null> {
    if (!userId) return null;
    const rows = await this.db
      .select({
        id: assignmentRecipient.id,
        name: assignmentRecipient.name,
        recipientKey: assignmentRecipient.recipientKey,
      })
      .from(assignmentRecipient)
      .where(
        and(
          eq(assignmentRecipient.assignmentId, assignmentId),
          eq(assignmentRecipient.userId, userId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  private async loadOwnSubmission(
    recipientId: string,
    dueAt: Date | null,
    viewerId: string,
  ): Promise<SubmissionDto | null> {
    const rows = await this.db
      .select({
        id: assignmentSubmission.id,
        assignmentId: assignmentSubmission.assignmentId,
        userId: assignmentSubmission.userId,
        kind: assignmentSubmission.kind,
        content: assignmentSubmission.content,
        submittedAt: assignmentSubmission.submittedAt,
        modifiedAt: assignmentSubmission.modifiedAt,
        recipientKey: assignmentRecipient.recipientKey,
        name: assignmentRecipient.name,
      })
      .from(assignmentSubmission)
      .innerJoin(
        assignmentRecipient,
        eq(assignmentRecipient.id, assignmentSubmission.recipientId),
      )
      .where(eq(assignmentSubmission.recipientId, recipientId))
      .limit(1);
    if (rows.length === 0) return null;
    return toSubmissionDto(rows[0], rows[0], dueAt, viewerId);
  }

  private async completionFor(
    assignmentId: string,
  ): Promise<AssignmentCompletionDto> {
    const counts = await this.completionService.countsFor([assignmentId]);
    return this.completionService.toCompletion(counts.get(assignmentId));
  }

}
