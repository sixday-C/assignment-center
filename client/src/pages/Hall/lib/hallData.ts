import dayjs from 'dayjs';

import {
  ASSIGNMENT_CATEGORIES,
  ASSIGNMENT_PRIORITY_CODES,
  type AssignmentCategory,
  type AssignmentPriority,
  type AssignmentRecordDto,
  type NotifyStatus,
} from '@shared/api.interface';

/** 大厅分区顺序固定：大促作业 → 供给作业 → 专项作业 → 市占调研 → 其他作业 */
export const HALL_CATEGORIES: readonly AssignmentCategory[] =
  ASSIGNMENT_CATEGORIES;

export const PRIORITY_TAG_CLASS: Record<AssignmentPriority, string> = {
  high: 'border-priority-p0/30 bg-priority-p0/10 text-priority-p0',
  medium: 'border-priority-p1/30 bg-priority-p1/10 text-priority-p1',
  low: 'border-priority-p2/30 bg-priority-p2/10 text-priority-p2',
};

export const NOTIFY_TAG_CLASS: Record<NotifyStatus, string> = {
  not_requested: 'border-status-draft/30 bg-status-draft/10 text-status-draft',
  pending: 'border-status-draft/30 bg-status-draft/10 text-status-draft',
  sent: 'border-status-published/30 bg-status-published/10 text-status-published',
  partial: 'border-status-mid/30 bg-status-mid/10 text-status-mid',
  failed: 'border-destructive/40 bg-destructive/5 text-destructive',
  channel_unavailable: 'border-destructive/40 bg-destructive/5 text-destructive',
  no_recipient: 'border-status-mid/30 bg-status-mid/10 text-status-mid',
};

/** 五类分区的一桶：某类作业的全部已发布记录 */
export interface CategoryBucket {
  category: AssignmentCategory;
  records: AssignmentRecordDto[];
}

export const priorityCode = (priority: AssignmentPriority): string =>
  ASSIGNMENT_PRIORITY_CODES[priority];

/** 待填报人数：来自服务端本人确认填报统计，分母为应填快照 */
export const pendingCount = (record: AssignmentRecordDto): number =>
  record.completion.pendingCount;

const PRIORITY_WEIGHT: Record<AssignmentPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/** 空值或无法解析的截止时间视为最晚，排在同一优先级末尾 */
const dueAtValue = (record: AssignmentRecordDto): number => {
  if (!record.dueAt) return Number.POSITIVE_INFINITY;
  const value = dayjs(record.dueAt).valueOf();
  return Number.isNaN(value) ? Number.POSITIVE_INFINITY : value;
};

const compareDue = (left: number, right: number): number => {
  if (left === right) return 0;
  return left - right;
};

/** 分类分区内：P0 → P1 → P2，同级按截止时间升序，再按创建时间倒序 */
export const sortByPriorityAndDue = (
  records: AssignmentRecordDto[],
): AssignmentRecordDto[] =>
  [...records].sort((a: AssignmentRecordDto, b: AssignmentRecordDto) => {
    const priorityDiff =
      PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    if (priorityDiff !== 0) return priorityDiff;

    const dueDiff = compareDue(dueAtValue(a), dueAtValue(b));
    if (dueDiff !== 0) return dueDiff;

    return dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf();
  });

export const sortByCreatedDesc = (
  records: AssignmentRecordDto[],
): AssignmentRecordDto[] =>
  [...records].sort(
    (a: AssignmentRecordDto, b: AssignmentRecordDto) =>
      dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
  );

export const publishedRecords = (
  records: AssignmentRecordDto[],
): AssignmentRecordDto[] =>
  records.filter((record: AssignmentRecordDto) => record.status === 'published');

export const myPublishedRecords = (
  records: AssignmentRecordDto[],
  userId: string | null,
): AssignmentRecordDto[] => {
  if (!userId) return [];
  return sortByCreatedDesc(
    publishedRecords(records).filter(
      (record: AssignmentRecordDto) => record.createdByUserId === userId,
    ),
  );
};

/** 类型筛选：'all' 表示全部类型 */
export const filterByCategory = (
  records: AssignmentRecordDto[],
  category: AssignmentCategory | 'all',
): AssignmentRecordDto[] => {
  if (category === 'all') return records;
  return records.filter(
    (record: AssignmentRecordDto) => record.category === category,
  );
};

/** 按固定五类顺序分桶，每桶只含已发布作业；onlyPending 只收未交作业 */
export const buildCategoryBuckets = (
  records: AssignmentRecordDto[],
  onlyPending: boolean,
): CategoryBucket[] => {
  const published = publishedRecords(records);
  return HALL_CATEGORIES.map((category: AssignmentCategory) => {
    const rows = published.filter((record: AssignmentRecordDto) => {
      if (record.category !== category) return false;
      return onlyPending ? pendingCount(record) > 0 : true;
    });
    return {
      category,
      records: sortByPriorityAndDue(rows),
    };
  });
};
