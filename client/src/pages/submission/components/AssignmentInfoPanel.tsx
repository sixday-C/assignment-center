import type { ReactElement } from 'react';
import { ExternalLink } from 'lucide-react';

import AssignmentCategoryBadge from '@client/src/components/AssignmentCategoryBadge';
import AssignmentCompletion from '@client/src/components/AssignmentCompletion';
import { Badge } from '@client/src/components/ui/badge';
import { cn } from '@client/src/lib/utils';
import {
  PRIORITY_BADGE_CLASS,
  formatDueAt,
} from '@client/src/pages/Assignment/lib/format';
import {
  ASSIGNMENT_PRIORITY_CODES,
  type AssignmentRecordDto,
  type SubmissionDto,
} from '@shared/api.interface';

import { formatSubmissionTime, isDueOverdue } from '../lib/submission';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';

interface AssignmentInfoPanelProps {
  assignment: AssignmentRecordDto;
  mySubmission: SubmissionDto | null;
  recipientName: string | null;
  canSubmit: boolean;
}

interface InfoRowProps {
  label: string;
  children: ReactElement | string;
}

const InfoRow = ({ label, children }: InfoRowProps): ReactElement => (
  <div className="flex items-baseline justify-between gap-3 py-1.5">
    <dt className="shrink-0 text-[12px] text-muted-foreground">{label}</dt>
    <dd className="min-w-0 text-right text-[13px] break-words text-foreground">
      {children}
    </dd>
  </div>
);

const AssignmentInfoPanel = ({
  assignment,
  mySubmission,
  recipientName,
  canSubmit,
}: AssignmentInfoPanelProps): ReactElement => {
  const submitted: boolean = mySubmission !== null;
  const overdue: boolean =
    mySubmission !== null
      ? mySubmission.late
      : isDueOverdue(assignment.dueAt);
  const dueOverdue: boolean = isDueOverdue(assignment.dueAt);

  return (
    <section className="workbench-panel p-4 sm:p-5">
      <h2 className="workbench-card-title text-foreground">作业信息</h2>

      <div className="mt-3">
        <AssignmentCompletion completion={assignment.completion} />
      </div>

      <dl className="mt-3 divide-y divide-border border-t border-border">
        <InfoRow label="期次">
          <span className="tnum">第 {assignment.period} 期</span>
        </InfoRow>
        <InfoRow label="截止">
          <span className="inline-flex flex-wrap items-center justify-end gap-1.5">
            <span className={cn('tnum', dueOverdue && 'font-medium text-destructive')}>
              {formatDueAt(assignment.dueAt)}
            </span>
            {dueOverdue ? (
              <Badge
                variant="outline"
                className="rounded-full border-destructive/40 bg-destructive/5 text-[11px] text-destructive"
              >
                已过截止
              </Badge>
            ) : null}
          </span>
        </InfoRow>
        <InfoRow label="优先级">
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn('rounded-full', PRIORITY_BADGE_CLASS[assignment.priority])}
            >
              <span className="tnum">
                {ASSIGNMENT_PRIORITY_CODES[assignment.priority]}
              </span>
            </Badge>
          </span>
        </InfoRow>
        <InfoRow label="类型">
          <AssignmentCategoryBadge category={assignment.category} />
        </InfoRow>
        {assignment.formLink ? (
          <InfoRow label="填报链接">
            <UniversalLink
              to={assignment.formLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 break-all text-primary hover:underline"
            >
              打开填报链接
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            </UniversalLink>
          </InfoRow>
        ) : (
          <InfoRow label="填报链接">
            <span className="text-muted-foreground">发布人暂未提供</span>
          </InfoRow>
        )}
      </dl>

      <div className="mt-3 rounded-md border border-border bg-muted/40 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] text-muted-foreground">本人状态</span>
          {submitted ? (
            <Badge
              variant="outline"
              className="rounded-full border-status-published/30 bg-status-published/10 text-status-published"
            >
              已填报
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="rounded-full border-status-draft/30 bg-status-draft/10 text-status-draft"
            >
              待填报
            </Badge>
          )}
        </div>
        <dl className="mt-1.5 space-y-1 text-[12px]">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">名单成员</dt>
            <dd className="min-w-0 text-right break-words text-foreground">
              {recipientName ?? '未匹配到本人接收记录'}
            </dd>
          </div>
          {submitted && mySubmission ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">首次确认</dt>
                <dd className="tnum text-right text-foreground">
                  {formatSubmissionTime(mySubmission.submittedAt)}
                </dd>
              </div>
              {mySubmission.kind === 'content' ? (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">最近修改</dt>
                  <dd className="tnum text-right text-foreground">
                    {formatSubmissionTime(mySubmission.modifiedAt)}
                  </dd>
                </div>
              ) : null}
            </>
          ) : null}
        </dl>
        {overdue ? (
          <p className="mt-2 text-[11px] break-words text-destructive">
            {submitted
              ? '首次确认晚于截止时间，已标为逾期。'
              : '已过截止时间，仍可确认已填报，确认后会标为逾期。'}
          </p>
        ) : null}
      </div>

      {canSubmit ? null : (
        <p className="mt-3 rounded-md border border-status-mid/30 bg-status-mid/5 px-3 py-2 text-[12px] break-words text-status-mid">
          你不是这份作业的填报名单成员，不能确认已填报；如为发布人，可在下方查看成员填报记录。
        </p>
      )}

      {assignment.formLink ? (
        <p className="mt-2 text-[11px] break-words text-muted-foreground">
          打开填报链接不会自动确认；请在链接里完成填写，再回到本页点「已填报」。
        </p>
      ) : (
        <p className="mt-2 text-[11px] break-words text-muted-foreground">
          发布人还没有填填报链接，请联系发布人补充；已填报以本人确认为准。
        </p>
      )}
    </section>
  );
};

export default AssignmentInfoPanel;
