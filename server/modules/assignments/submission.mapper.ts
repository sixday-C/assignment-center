import { BadRequestException } from '@nestjs/common';

import {
  isSubmissionKind,
  type SubmissionDto,
  type SubmissionKind,
  type SubmissionSummaryDto,
} from '@shared/api.interface';

import { isLate } from './assignment-recipient.service';

export const SUBMISSION_KIND_CONTENT = 'content';
export const SUBMISSION_KIND_EXTERNAL = 'external';

/** 库里的 kind 只允许 content / external；未知值直接报错，不猜测也不默认兜底 */
export const toSubmissionKind = (value: string): SubmissionKind => {
  if (!isSubmissionKind(value)) {
    throw new BadRequestException(
      `填报类型「${value}」无法识别，请联系发布人核查数据`,
    );
  }
  return value;
};

export interface SubmissionRowShape {
  id: string;
  assignmentId: string;
  userId: string;
  kind: string;
  submittedAt: Date;
  modifiedAt: Date;
}

export interface SubmissionRecipientShape {
  recipientKey: string;
  name: string;
}

export const toSubmissionSummaryDto = (
  row: SubmissionRowShape & SubmissionRecipientShape,
  dueAt: Date | null,
  viewerId: string,
): SubmissionSummaryDto => ({
  kind: toSubmissionKind(row.kind),
  id: row.id,
  assignmentId: row.assignmentId,
  recipientKey: row.recipientKey,
  name: row.name,
  submittedAt: row.submittedAt.toISOString(),
  modifiedAt: row.modifiedAt.toISOString(),
  late: isLate(row.submittedAt, dueAt),
  isMine: row.userId === viewerId,
});

export const toSubmissionDto = (
  row: SubmissionRowShape & { content: string },
  recipient: SubmissionRecipientShape,
  dueAt: Date | null,
  viewerId: string,
): SubmissionDto => ({
  ...toSubmissionSummaryDto({ ...row, ...recipient }, dueAt, viewerId),
  content: row.content,
});
