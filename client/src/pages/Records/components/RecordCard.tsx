import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Send,
  Users,
} from 'lucide-react';

import AssignmentCategoryBadge from '@client/src/components/AssignmentCategoryBadge';
import AssignmentCompletion, {
  AssignmentRosterSyncHint,
} from '@client/src/components/AssignmentCompletion';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';
import {
  PRIORITY_BADGE_CLASS,
  PRIORITY_LABELS,
  STATUS_BADGE_CLASS,
  STATUS_LABELS,
  formatDueAt,
  formatRecordTime,
} from '@client/src/pages/Assignment/lib/format';
import {
  NOTIFY_STATUS_LABELS,
  type AssignmentRecordDto,
  type NotifyStatus,
} from '@shared/api.interface';

const NOTIFY_BADGE_CLASS: Record<NotifyStatus, string> = {
  pending: 'border-status-draft/30 bg-status-draft/10 text-status-draft',
  sent: 'border-status-published/30 bg-status-published/10 text-status-published',
  partial: 'border-status-mid/30 bg-status-mid/10 text-status-mid',
  failed: 'border-destructive/40 bg-destructive/5 text-destructive',
  channel_unavailable: 'border-destructive/40 bg-destructive/5 text-destructive',
  no_recipient: 'border-status-mid/30 bg-status-mid/10 text-status-mid',
};

interface RecordCardProps {
  record: AssignmentRecordDto;
  trackNames: string[];
  onOpenRoster: (record: AssignmentRecordDto) => void;
}

const RecordCard = ({
  record,
  trackNames,
  onOpenRoster,
}: RecordCardProps): ReactElement => {
  const isDraft = record.status === 'draft';
  const { notify } = record;
  const timeLabel = isDraft ? '创建' : '发布';
  const timeValue = formatRecordTime(
    isDraft ? record.createdAt : record.publishedAt ?? record.createdAt,
  );

  return (
    <article className="rise workbench-panel border border-border p-4 transition duration-150 hover:border-primary/40 hover:shadow-md sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn('rounded-full', STATUS_BADGE_CLASS[record.status])}
            >
              {STATUS_LABELS[record.status]}
            </Badge>
            {isDraft ? null : (
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full',
                  NOTIFY_BADGE_CLASS[notify.status],
                )}
              >
                {NOTIFY_STATUS_LABELS[notify.status]}
              </Badge>
            )}
            <AssignmentCategoryBadge category={record.category} />
            <Badge
              variant="outline"
              className={cn(
                'rounded-full',
                PRIORITY_BADGE_CLASS[record.priority],
              )}
            >
              {PRIORITY_LABELS[record.priority]}优先级
            </Badge>
            <span className="text-[11px] text-muted-foreground">
              第&nbsp;
              <span className="tnum text-foreground">{record.period}</span>
              &nbsp;期
            </span>
          </div>
          <h3 className="workbench-card-title break-words text-foreground">
            {record.title}
          </h3>
        </div>

        {isDraft ? (
          <Button asChild variant="outline" size="sm">
            <Link to={`/publish?draft=${record.id}`}>
              继续编辑
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <Link to={`/assignments/${record.id}/submit`}>查看填报</Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenRoster(record)}
            >
              <Users className="size-3.5" aria-hidden="true" />
              查看名单
            </Button>
          </div>
        )}
      </div>

      {trackNames.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {trackNames.map((name: string) => (
            <span
              key={name}
              className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              {name}
            </span>
          ))}
        </div>
      )}

      {isDraft ? null : (
        <div className="mt-3">
          <AssignmentCompletion completion={record.completion} />
          <AssignmentRosterSyncHint record={record} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-3 text-[12px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <CalendarClock className="size-3.5" aria-hidden="true" />
          截止
          <span className="tnum text-foreground">
            {formatDueAt(record.dueAt)}
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          <Users className="size-3.5" aria-hidden="true" />
          应填
          <span className="tnum text-foreground">
            {record.completion.expectedCount}
          </span>
          人
        </span>
        {isDraft ? null : (
          <>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              成功
              <span className="tnum text-foreground">{notify.successCount}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Send className="size-3.5" aria-hidden="true" />
              失败
              <span
                className={cn(
                  'tnum',
                  notify.failedCount > 0
                    ? 'font-medium text-destructive'
                    : 'text-foreground',
                )}
              >
                {notify.failedCount}
              </span>
            </span>
          </>
        )}
        <span className="flex items-center gap-1.5">
          <Clock className="size-3.5" aria-hidden="true" />
          {timeLabel}
          <span className="tnum">{timeValue}</span>
        </span>
      </div>

      {isDraft ? null : notify.message ? (
        <p className="mt-2 text-[11px] break-words text-muted-foreground">
          {notify.message}
        </p>
      ) : null}
    </article>
  );
};

export default RecordCard;
