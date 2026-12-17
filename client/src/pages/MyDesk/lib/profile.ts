import dayjs from 'dayjs';

import {
  ASSIGNMENT_PRIORITY_CODES,
  type AssignmentExtraRecipientDto,
  type AssignmentRecordDto,
  type RosterEntryDto,
} from '@shared/api.interface';

/** 从名册里匹配到的本人：一人多组时组名合并去重 */
export interface MatchedPerson {
  personKey: string;
  name: string;
  email: string | null;
  groupNames: string[];
}

/** 本人待办：作业本体 + 是否已过期（按当前时间真实计算） */
export interface DeskTodo {
  record: AssignmentRecordDto;
  overdue: boolean;
}

const normalizeEmail = (value: string | null | undefined): string =>
  (value ?? '').trim().toLowerCase();

const dueAtValue = (dueAt: string | null): number => {
  if (!dueAt) return Number.POSITIVE_INFINITY;
  const value = dayjs(dueAt).valueOf();
  return Number.isNaN(value) ? Number.POSITIVE_INFINITY : value;
};

/** 先按企业邮箱匹配，匹配不到再退回姓名；都匹配不到返回 null */
export const matchRosterPerson = (
  entries: RosterEntryDto[],
  email: string | null | undefined,
  name: string | null | undefined,
): MatchedPerson | null => {
  const targetEmail = normalizeEmail(email);
  const targetName = (name ?? '').trim();
  if (entries.length === 0 || (!targetEmail && !targetName)) return null;

  const byEmail = targetEmail
    ? entries.find((entry) => normalizeEmail(entry.email) === targetEmail)
    : undefined;
  const byName =
    !byEmail && targetName
      ? entries.find((entry) => entry.name.trim() === targetName)
      : undefined;
  const hit = byEmail ?? byName;
  if (!hit) return null;

  const rows = entries.filter((entry) => entry.personKey === hit.personKey);
  const groupNames = Array.from(
    new Set(
      rows
        .map((row) => row.trackGroupName.trim())
        .filter((groupName) => groupName.length > 0),
    ),
  );

  return {
    personKey: hit.personKey,
    name: hit.name,
    email: hit.email,
    groupNames,
  };
};

/** 该作业是否把 userId 列为通讯录接收人（与名册 personKey 名单相互独立） */
export const isExtraRecipientOf = (
  record: AssignmentRecordDto,
  userId: string,
): boolean =>
  userId.length > 0 &&
  record.extraRecipients.some(
    (item: AssignmentExtraRecipientDto) => item.userId === userId,
  );

/** 已发布且名单含本人 personKey 或本人为通讯录接收人的作业，按截止时间升序 */
export const buildTodos = (
  records: AssignmentRecordDto[],
  personKey: string | null,
  userId: string,
): DeskTodo[] => {
  if (!personKey && !userId) return [];
  const now = dayjs().valueOf();

  return records
    .filter(
      (record) =>
        record.status === 'published' &&
        ((personKey !== null &&
          personKey.length > 0 &&
          record.personKeys.includes(personKey)) ||
          isExtraRecipientOf(record, userId)),
    )
    .map((record) => ({
      record,
      overdue: dueAtValue(record.dueAt) < now,
    }))
    .sort((a, b) => dueAtValue(a.record.dueAt) - dueAtValue(b.record.dueAt));
};

/** 「缺哪几项」用「优先级 · 作业名」表达 */
export const buildMissingLabels = (todos: DeskTodo[]): string[] =>
  todos.map(
    (todo) =>
      `${ASSIGNMENT_PRIORITY_CODES[todo.record.priority]} · ${todo.record.title}`,
  );
