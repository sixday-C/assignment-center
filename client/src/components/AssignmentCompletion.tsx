import type { ReactElement } from 'react';

import type {
  AssignmentCompletionDto,
  AssignmentRecordDto,
} from '@shared/api.interface';

export interface AssignmentCompletionProps {
  completion: AssignmentCompletionDto;
}

const AssignmentCompletion = ({ completion }: AssignmentCompletionProps): ReactElement => (
  <div className="space-y-2 text-[13px]">
    <div className="flex flex-wrap items-center gap-3 tnum">
      <span>应填 {completion.expectedCount} 人</span>
      <span className="text-status-published">已填报 {completion.submittedCount} 人</span>
      <span className="text-muted-foreground">待填报 {completion.pendingCount} 人</span>
      <span className="font-medium text-primary">
        {completion.rate === null ? '暂无应填人员' : `完成率 ${completion.rate}%`}
      </span>
    </div>
    {completion.rate !== null && (
      <div role="progressbar" aria-label="作业完成率" aria-valuemin={0}
        aria-valuemax={100} aria-valuenow={completion.rate}
        className="h-1.5 overflow-hidden rounded-sm bg-muted">
        <div className="h-full bg-primary" style={{ width: `${completion.rate}%` }} />
      </div>
    )}
    {completion.unmappedCount > 0 && (
      <p className="text-destructive">
        {completion.unmappedCount} 人身份待确认，暂无法确认已填报
      </p>
    )}
  </div>
);

/**
 * 应填快照尚未生成、而分享时的原始名单非空：只提示名单待同步，
 * 不虚构人数、不改零分母口径（应填 0 时完成率仍为「暂无应填人员」）。
 */
export const isRosterPendingSync = (record: AssignmentRecordDto): boolean =>
  record.status === 'published' &&
  record.completion.expectedCount === 0 &&
  record.people.length + record.extraRecipients.length > 0;

export interface AssignmentRosterSyncHintProps {
  record: AssignmentRecordDto;
}

export const AssignmentRosterSyncHint = ({
  record,
}: AssignmentRosterSyncHintProps): ReactElement | null => {
  if (!isRosterPendingSync(record)) return null;
  return (
    <p className="text-[11px] break-words text-status-mid">
      填报名单待同步：发布时已选的人员还没生成应填快照，应填与已填暂按 0 显示。名单同步后会自动计入，不需要重新发布。
    </p>
  );
};

export default AssignmentCompletion;
