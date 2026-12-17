import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import {toast} from 'sonner';
import {useMarkFilled} from '../../submission/lib/queries';
import {readErrorMessage} from '@client/src/api/http';

import AssignmentCategoryBadge from '@client/src/components/AssignmentCategoryBadge';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';
import {
  PRIORITY_BADGE_CLASS,
  formatDueAt,
} from '@client/src/pages/Assignment/lib/format';
import {
  formatSubmissionTime,
  isDueOverdue,
} from '@client/src/pages/submission/lib/submission';
import {
  ASSIGNMENT_PRIORITY_CODES,
  type MyAssignmentDto,
} from '@shared/api.interface';

interface ToDoRowProps {
  item: MyAssignmentDto;
}

const ToDoRow = ({ item }: ToDoRowProps): ReactElement => {
  const record = item.assignment;
  const mark=useMarkFilled(record.id);
  const submitted: boolean = item.submittedAt !== null;
  const overdue: boolean =
    item.late || (!submitted && isDueOverdue(record.dueAt));
  const rate: number | null = record.completion.rate;
  const detailPath: string = `/assignments/${record.id}/submit`;

  return (
    <div className="flex flex-col gap-2 rounded-sm px-2 py-3 transition-colors duration-150 hover:bg-muted sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-[14px] leading-5 font-medium break-words text-foreground">
          {record.title}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn('rounded-full', PRIORITY_BADGE_CLASS[record.priority])}
          >
            <span className="tnum">{ASSIGNMENT_PRIORITY_CODES[record.priority]}</span>
          </Badge>
          <AssignmentCategoryBadge category={record.category} />
          <span className="text-[11px] text-muted-foreground">
            第&nbsp;<span className="tnum text-foreground">{record.period}</span>&nbsp;期
          </span>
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
        {submitted && item.submittedAt ? (
          <p className="text-[11px] text-muted-foreground">
            已填报于 <span className="tnum">{formatSubmissionTime(item.submittedAt)}</span>
            {item.modifiedAt && item.modifiedAt !== item.submittedAt ? (
              <>
                {' · 修改于 '}
                <span className="tnum">{formatSubmissionTime(item.modifiedAt)}</span>
              </>
            ) : null}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[12px] sm:justify-end">
        <span className="text-muted-foreground">截止</span>
        <span className={cn('tnum', overdue ? 'font-medium text-destructive' : 'text-foreground')}>
          {formatDueAt(record.dueAt)}
        </span>
        {overdue ? (
          <Badge
            variant="outline"
            className="rounded-full border-destructive/40 bg-destructive/5 text-destructive"
          >
            已逾期
          </Badge>
        ) : null}
        <span className="text-[11px] text-muted-foreground">
          完成率{' '}
          <span className="tnum text-foreground">
            {rate === null ? '—' : `${rate}%`}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
        {!submitted && !record.ended && <Button variant="outline" size="sm" disabled={mark.isPending} onClick={()=>mark.mutate(undefined,{onSuccess:()=>toast.success("已记录本人确认"),onError:error=>toast.error(readErrorMessage(error,"确认失败"))})}>{mark.isPending?"保存中…":"已填报"}</Button>}
        {record.ended ? <Button asChild variant="ghost" size="sm"><Link to={detailPath}>已结束</Link></Button> : submitted ? (
          <Button asChild variant="ghost" size="sm">
            <Link to={detailPath}>查看</Link>
          </Button>
        ) : (
          <Button asChild size="sm">
            <a href={record.formLink} target="_blank" rel="noopener noreferrer">去填报</a>
          </Button>
        )}
      </div>
    </div>
  );
};

export default ToDoRow;
