import {beijingInput} from '@shared/reminders';

import {
  ASSIGNMENT_PRIORITY_LABELS,
  ASSIGNMENT_STATUS_LABELS,
  type AssignmentPriority,
  type AssignmentStatus,
} from '@shared/api.interface';

export const PRIORITY_LABELS: Record<AssignmentPriority, string> =
  ASSIGNMENT_PRIORITY_LABELS;

export const PRIORITY_BADGE_CLASS: Record<AssignmentPriority, string> = {
  high: 'border-status-high/30 bg-status-high/10 text-status-high',
  medium: 'border-status-mid/30 bg-status-mid/10 text-status-mid',
  low: 'border-status-low/30 bg-status-low/10 text-status-low',
};

export const STATUS_LABELS: Record<AssignmentStatus, string> =
  ASSIGNMENT_STATUS_LABELS;

export const STATUS_BADGE_CLASS: Record<AssignmentStatus, string> = {
  draft: 'border-status-draft/30 bg-status-draft/10 text-status-draft',
  published:
    'border-status-published/30 bg-status-published/10 text-status-published',
};

export const TIME_OPTIONS: string[] = Array.from({ length: 48 }, (_, index) => {
  const hour = String(Math.floor(index / 2)).padStart(2, '0');
  const minute = index % 2 === 0 ? '00' : '30';
  return `${hour}:${minute}`;
});

export const formatDueAt = (dueAt: string | null): string =>
  dueAt ? beijingInput(dueAt).replace('T',' ') : '未设置';

export const formatRecordTime = (iso: string): string =>
  beijingInput(iso).replace('T',' ');
