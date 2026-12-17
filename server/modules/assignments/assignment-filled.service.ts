import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import {
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';

import {
  assignment,
  assignmentRecipient,
  assignmentSubmission,
} from '@server/database/schema';
import type {
  AssignmentCompletionDto,
  MarkFilledResponse,
} from '@shared/api.interface';

import { AssignmentCompletionService } from './assignment-completion.service';
import {
  SUBMISSION_KIND_EXTERNAL,
  toSubmissionDto,
} from './submission.mapper';
import type { AssignmentActor } from './types';

type AssignmentRow = typeof assignment.$inferSelect;
type SubmissionRow = typeof assignmentSubmission.$inferSelect;

@Injectable()
export class AssignmentFilledService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly completionService: AssignmentCompletionService,
  ) {}

  /**
   * 本人在作业中心确认「外链已填报」：无请求体，身份只取 req.userContext.userId。
   * 与名单变更共用 assignment 行锁；首次写入 kind=external、content 为空串，
   * 重复确认返回原记录，不改首次 / 修改时间，也不覆盖历史正文。
   */
  async markFilled(
    assignmentId: string,
    actor: AssignmentActor,
  ): Promise<MarkFilledResponse> {
    if (!actor.userId) {
      throw new ForbiddenException('当前登录上下文缺少用户身份');
    }
    const userId: string = actor.userId;

    const result = await this.db.transaction(async (tx) => {
      // 与名单变更互斥：同一作业行锁
      await tx.execute(
        sql`SELECT id FROM assignment WHERE id = ${assignmentId}::uuid FOR UPDATE`,
      );
      const assignmentRows = await tx
        .select()
        .from(assignment)
        .where(eq(assignment.id, assignmentId))
        .limit(1);
      if (assignmentRows.length === 0) {
        throw new NotFoundException('作业不存在或已被删除');
      }
      const assignmentRow: AssignmentRow = assignmentRows[0];
      if (assignmentRow.status !== 'published' || assignmentRow.ended) {
        throw new ForbiddenException('作业尚未发布，不能确认已填报');
      }

      const recipientRows = await tx
        .select({
          id: assignmentRecipient.id,
          recipientKey: assignmentRecipient.recipientKey,
          name: assignmentRecipient.name,
        })
        .from(assignmentRecipient)
        .where(
          and(
            eq(assignmentRecipient.assignmentId, assignmentId),
            eq(assignmentRecipient.userId, userId),
          ),
        )
        .limit(1);
      if (recipientRows.length === 0) {
        throw new ForbiddenException('你不是本作业的接收人，不能确认已填报');
      }
      const recipient = recipientRows[0];

      const existingRows = await tx
        .select()
        .from(assignmentSubmission)
        .where(eq(assignmentSubmission.recipientId, recipient.id))
        .limit(1);

      let submission: SubmissionRow;
      if (existingRows.length > 0) {
        // 已有记录（历史正文或此前确认）：原样返回，不更新任何时间与正文
        submission = existingRows[0];
      } else {
        const now = new Date();
        const inserted = await tx
          .insert(assignmentSubmission)
          .values({
            assignmentId,
            recipientId: recipient.id,
            userId,
            kind: SUBMISSION_KIND_EXTERNAL,
            content: '',
            submittedAt: now,
            modifiedAt: now,
            createdBy: userId,
            updatedBy: userId,
          })
          .onConflictDoNothing({
            target: assignmentSubmission.recipientId,
          })
          .returning();
        if (inserted.length > 0) {
          submission = inserted[0];
        } else {
          // 并发下另一事务先插入：读回已有记录，同样不回写
          const reread = await tx
            .select()
            .from(assignmentSubmission)
            .where(eq(assignmentSubmission.recipientId, recipient.id))
            .limit(1);
          if (reread.length === 0) {
            throw new ConflictException('确认失败，请刷新后重试');
          }
          submission = reread[0];
        }
      }

      return {
        submission,
        recipient,
        dueAt: assignmentRow.dueAt ?? null,
      };
    });

    return {
      item: toSubmissionDto(
        result.submission,
        result.recipient,
        result.dueAt,
        userId,
      ),
      completion: await this.completionFor(assignmentId),
    };
  }

  private async completionFor(
    assignmentId: string,
  ): Promise<AssignmentCompletionDto> {
    const counts = await this.completionService.countsFor([assignmentId]);
    return this.completionService.toCompletion(counts.get(assignmentId));
  }
}
