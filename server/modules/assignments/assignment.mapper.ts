import {recommendedPriority} from '@shared/priority';
import {
  isAssignmentCategory,
  isAssignmentPriority,
  isAssignmentStatus,
  isNotifyChannel,
  isNotifyRecipientStatus,
  isNotifyStatus,
  type AssignmentCompletionDto,
  type AssignmentExtraRecipientDto,
  type AssignmentPersonDto,
  type AssignmentRecordDto,
  type NotifyChannel,
  type NotifyRecipientDto,
} from '@shared/api.interface';

import type { assignment } from '@server/database/schema';

type AssignmentRow = typeof assignment.$inferSelect;

const isPersonSnapshot = (value: unknown): value is AssignmentPersonDto => {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.personKey === 'string' &&
    typeof record.name === 'string' &&
    typeof record.department === 'string' &&
    Array.isArray(record.groupNames) &&
    Array.isArray(record.l3Ids)
  );
};

export const parsePeopleSnapshot = (value: unknown): AssignmentPersonDto[] => {
  if (!Array.isArray(value)) return [];
  return value.filter(isPersonSnapshot).map((person: AssignmentPersonDto) => ({
    personKey: person.personKey,
    name: person.name,
    department: person.department,
    groupNames: person.groupNames.filter(
      (name: unknown): name is string => typeof name === 'string',
    ),
    l3Ids: person.l3Ids.filter(
      (id: unknown): id is string => typeof id === 'string',
    ),
  }));
};

export const parseExtraRecipients = (
  value: unknown,
): AssignmentExtraRecipientDto[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return [];
    const record = item as Record<string, unknown>;
    if (typeof record.userId !== 'string' || typeof record.name !== 'string') {
      return [];
    }
    if (seen.has(record.userId)) return [];
    seen.add(record.userId);
    return [{ userId: record.userId, name: record.name }];
  });
};

export const parseNotifyResults = (value: unknown): NotifyRecipientDto[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return [];
    const record = item as Record<string, unknown>;
    if (typeof record.personKey !== 'string' || typeof record.name !== 'string') {
      return [];
    }
    const status = record.status;
    if (typeof status !== 'string' || !isNotifyRecipientStatus(status)) {
      return [];
    }
      return [
        {
          personKey: record.personKey,
          name: record.name,
          openId: typeof record.openId === 'string' ? record.openId : null,
          recipientId:
            typeof record.recipientId === 'string' ? record.recipientId : null,
          status,
          error: typeof record.error === 'string' ? record.error : null,
        },
      ];
  });
};

const parseChannel = (value: string | null): NotifyChannel | null =>
  value && isNotifyChannel(value) ? value : null;

/** completion 必须由真实统计查询填充（草稿或无接收人时为 0），不在此处兜底假数据 */
export const toAssignmentRecordDto = (
  row: AssignmentRow,
  completion: AssignmentCompletionDto,
): AssignmentRecordDto => ({
  id: row.id,
  ended: row.ended,
  priorityManual: row.priorityManual,
  category: isAssignmentCategory(row.category) ? row.category : 'other',
  title: row.title,
  period: row.period,
  dueAt: row.dueAt ? row.dueAt.toISOString() : null,
  priority: row.priorityManual ? (isAssignmentPriority(row.priority) ? row.priority : 'medium') : recommendedPriority(row.dueAt),
  formLink: row.formLink,
  l3Ids: row.l3Ids ?? [],
  personKeys: row.personKeys ?? [],
  people: parsePeopleSnapshot(row.peopleSnapshot),
  extraRecipients: parseExtraRecipients(row.extraRecipients),
  status: isAssignmentStatus(row.status) ? row.status : 'draft',
  notifiedCount: row.notifiedCount,
  notify: {
    status: isNotifyStatus(row.notifyStatus) ? row.notifyStatus : 'pending',
    channel: parseChannel(row.notifyChannel),
    errorCode: row.notifyErrorCode ?? null,
    message: row.notifyMessage ?? null,
    successCount: row.notifySuccessCount,
    failedCount: row.notifyFailedCount,
    sentAt: row.notifySentAt ? row.notifySentAt.toISOString() : null,
    recipients: parseNotifyResults(row.notifyResults),
  },
  createdAt: row.createdAt.toISOString(),
  createdByUserId: row.createdBy ?? null,
  publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  completion,
});
