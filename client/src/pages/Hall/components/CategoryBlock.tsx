import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Users } from 'lucide-react';

import AssignmentCompletion, {
  AssignmentRosterSyncHint,
} from '@client/src/components/AssignmentCompletion';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';
import { formatDueAt } from '@client/src/pages/Assignment/lib/format';
import {
  PRIORITY_TAG_CLASS,
  priorityCode,
  type CategoryBucket,
} from '@client/src/pages/Hall/lib/hallData';
import {
  ASSIGNMENT_CATEGORY_LABELS,
  type AssignmentRecordDto,
} from '@shared/api.interface';

interface CategoryBlockProps {
  bucket: CategoryBucket;
  onOpenRoster: (record: AssignmentRecordDto) => void;
}

const CategoryBlock = ({
  bucket,
  onOpenRoster,
}: CategoryBlockProps): ReactElement => {
  return (
    <section
      className="workbench-zone rise p-4 sm:p-5"
      data-assignment-category={bucket.category}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="workbench-card-title assignment-category-title">
          {ASSIGNMENT_CATEGORY_LABELS[bucket.category]}
        </h3>
        <span className="tnum text-[12px] text-muted-foreground">
          {bucket.records.length} 份
        </span>
      </div>

      {bucket.records.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-border/80 bg-card px-4 py-6 text-center text-[14px] text-muted-foreground">
          暂无该类作业
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {bucket.records.map((record: AssignmentRecordDto) => (
            <li
              key={record.id}
              className="workbench-panel flex flex-col gap-3 p-4 transition duration-150 hover:border-primary/30 hover:shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="outline"
                  className={cn(
                    'rounded-sm',
                    PRIORITY_TAG_CLASS[record.priority],
                  )}
                >
                  {priorityCode(record.priority)}
                </Badge>
                <span className="text-[12px] text-muted-foreground">
                  第&nbsp;
                  <span className="tnum">{record.period}</span>
                  &nbsp;期
                </span>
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

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <Button asChild size="sm">
                  <Link to={`/assignments/${record.id}/submit`}>
                    去填报
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="border border-border hover:text-primary"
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

export default CategoryBlock;
