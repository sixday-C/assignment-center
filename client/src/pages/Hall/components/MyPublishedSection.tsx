import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Users } from 'lucide-react';

import AssignmentCategoryBadge from '@client/src/components/AssignmentCategoryBadge';
import AssignmentCompletion, {
  AssignmentRosterSyncHint,
} from '@client/src/components/AssignmentCompletion';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { cn } from '@client/src/lib/utils';
import { formatDueAt } from '@client/src/pages/Assignment/lib/format';
import {
  NOTIFY_TAG_CLASS,
  PRIORITY_TAG_CLASS,
  priorityCode,
} from '@client/src/pages/Hall/lib/hallData';
import {
  ASSIGNMENT_CATEGORY_LABELS,
  NOTIFY_STATUS_LABELS,
  type AssignmentCategory,
  type AssignmentRecordDto,
} from '@shared/api.interface';

interface MyPublishedSectionProps {
  records: AssignmentRecordDto[];
  identifying: boolean;
  categoryFilter: AssignmentCategory | 'all';
  onClearFilter: () => void;
  onOpenRoster: (record: AssignmentRecordDto) => void;
}

const IdentifyingRows = (): ReactElement => {
  return (
    <div className="space-y-3">
      <p className="text-[12px] text-muted-foreground">正在识别你的身份…</p>
      {[0, 1].map((index: number) => (
        <div key={index} className="workbench-panel space-y-2 p-4">
          <Skeleton className="h-4 w-24 rounded-sm" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
  );
};

const MyPublishedSection = ({
  records,
  identifying,
  categoryFilter,
  onClearFilter,
  onOpenRoster,
}: MyPublishedSectionProps): ReactElement => {
  return (
    <section className="workbench-zone-blue rise space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="workbench-card-title">我发布的作业</h2>
        {records.length > 0 && (
          <span className="tnum text-[12px] text-muted-foreground">
            共 {records.length} 份
          </span>
        )}
      </div>

      {identifying ? (
        <IdentifyingRows />
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-4 py-10 text-center">
          <p className="text-[14px] break-words text-muted-foreground">
            {categoryFilter === 'all'
              ? '你还没有发布过作业'
              : `你还没有发布过${ASSIGNMENT_CATEGORY_LABELS[categoryFilter]}作业`}
          </p>
          {categoryFilter === 'all' ? (
            <Button asChild size="sm">
              <Link to="/publish">
                去发布作业
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearFilter}
            >
              清除类型筛选
            </Button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {records.map((record: AssignmentRecordDto) => (
            <li
              key={record.id}
              className="workbench-panel flex flex-col gap-3 p-4 transition duration-150 hover:border-primary/30 hover:shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <AssignmentCategoryBadge category={record.category} />
                <Badge
                  variant="outline"
                  className={cn('rounded-sm', PRIORITY_TAG_CLASS[record.priority])}
                >
                  {priorityCode(record.priority)}
                </Badge>
                <span className="text-[12px] text-muted-foreground">
                  第&nbsp;
                  <span className="tnum text-foreground">{record.period}</span>
                  &nbsp;期
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    'rounded-sm',
                    NOTIFY_TAG_CLASS[record.notify.status],
                  )}
                >
                  {NOTIFY_STATUS_LABELS[record.notify.status]}
                </Badge>
              </div>

              <p className="text-[14px] font-medium break-words text-foreground">
                {record.title}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  截止
                  <span className="tnum text-foreground">
                    {formatDueAt(record.dueAt)}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <Users className="size-3.5" aria-hidden="true" />
                  应填
                  <span className="tnum text-foreground">
                    {record.completion.expectedCount}
                  </span>
                  人
                </span>
              </div>

              <AssignmentCompletion completion={record.completion} />
              <AssignmentRosterSyncHint record={record} />

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button asChild size="sm">
                  <Link to={`/assignments/${record.id}/submit`}>
                    看填报
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenRoster(record)}
                >
                  看明细
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default MyPublishedSection;
