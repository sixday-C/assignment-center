import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';

import { readErrorMessage } from '@client/src/api/http';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import type {
  SubmissionListParams,
  SubmissionSummaryDto,
} from '@shared/api.interface';

import { useSubmissionList } from '../lib/queries';
import { formatSubmissionTime } from '../lib/submission';
import SubmissionContentDialog from './SubmissionContentDialog';

interface SubmissionListPanelProps {
  assignmentId: string | null;
  /** 服务端权限：接收人与发布人可见 */
  canView: boolean;
  title?: string;
  description?: string;
  emptyDescription?: string;
  pageSize?: number;
}

const SKELETON_ROWS = 5;

const SubmissionListPanel = ({
  assignmentId,
  canView,
  title = '同事填报',
  description = '同一作业的成员之间只读查看，不能修改他人记录。',
  emptyDescription = '这份作业还没有人确认已填报。',
  pageSize = 5,
}: SubmissionListPanelProps): ReactElement => {
  const [page, setPage] = useState<number>(1);
  const [active, setActive] = useState<SubmissionSummaryDto | null>(null);

  const params: SubmissionListParams = useMemo(
    () => ({ page, pageSize }),
    [page, pageSize],
  );

  const listQuery = useSubmissionList(
    assignmentId ?? '',
    params,
    canView && Boolean(assignmentId),
  );

  const items: SubmissionSummaryDto[] = listQuery.data?.items ?? [];
  const total: number = listQuery.data?.total ?? 0;
  const totalPages: number = Math.max(1, Math.ceil(total / pageSize));

  const handlePrev = (): void => setPage((prev: number) => Math.max(1, prev - 1));
  const handleNext = (): void =>
    setPage((prev: number) => Math.min(totalPages, prev + 1));

  const renderBody = (): ReactElement => {
    if (!canView) {
      return (
        <div className="mt-3 rounded-md border border-dashed border-border px-4 py-6 text-center">
          <p className="text-[13px] break-words text-muted-foreground">
            只有这份作业的成员和发布人可以查看填报记录。
          </p>
        </div>
      );
    }
    if (listQuery.isLoading) {
      return (
        <div className="mt-3 space-y-2">
          {Array.from({ length: SKELETON_ROWS }).map(
            (_item: unknown, index: number) => (
              <div
                key={index}
                className="flex items-center gap-3 border-t border-border py-2.5"
              >
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-5 w-12 rounded-full" />
                <Skeleton className="ml-auto h-8 w-14 rounded-md" />
              </div>
            ),
          )}
        </div>
      );
    }
    if (listQuery.isError) {
      return (
        <div className="mt-3 flex flex-col items-center gap-2 rounded-md border border-dashed border-border px-4 py-6 text-center">
          <p className="text-[13px] break-words text-destructive">
            {readErrorMessage(listQuery.error, '填报记录读取失败，请重试。')}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void listQuery.refetch()}
          >
            重试
          </Button>
        </div>
      );
    }
    if (items.length === 0) {
      return (
        <div className="mt-3 rounded-md border border-dashed border-border px-4 py-6 text-center">
          <p className="text-[13px] break-words text-muted-foreground">
            {emptyDescription}
          </p>
        </div>
      );
    }
    return (
      <>
        <div className="mt-3 hidden grid-cols-[minmax(0,1fr)_150px_90px_72px] gap-3 border-b border-border pb-1.5 text-[11px] text-muted-foreground sm:grid">
          <span>填报人</span>
          <span>填报时间</span>
          <span>状态</span>
          <span className="text-right">记录</span>
        </div>
        <div className="divide-y divide-border">
          {items.map((item: SubmissionSummaryDto) => (
            <div
              key={item.id}
              className="grid gap-1.5 py-2.5 transition-colors duration-150 hover:bg-muted sm:grid-cols-[minmax(0,1fr)_150px_90px_72px] sm:items-center sm:gap-3"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-medium break-words text-foreground">
                  {item.name}
                </span>
                {item.isMine ? (
                  <Badge
                    variant="outline"
                    className="rounded-full border-primary/30 bg-primary/5 text-[10px] text-primary"
                  >
                    我
                  </Badge>
                ) : null}
              </div>
              <span className="tnum text-[12px] text-muted-foreground">
                {formatSubmissionTime(item.submittedAt)}
              </span>
              <span>
                {item.late ? (
                  <Badge
                    variant="outline"
                    className="rounded-full border-destructive/40 bg-destructive/5 text-[10px] text-destructive"
                  >
                    逾期
                  </Badge>
                ) : (
                  <span className="text-[11px] text-status-published">按时</span>
                )}
              </span>
              <span className="sm:text-right">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActive(item)}
                >
                  查看
                </Button>
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            共 <span className="tnum text-foreground">{total}</span> 人已填报
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={page <= 1}
              onClick={handlePrev}
            >
              上一页
            </Button>
            <span className="tnum text-[12px] text-muted-foreground">
              {page} / {totalPages}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={page >= totalPages}
              onClick={handleNext}
            >
              下一页
            </Button>
          </div>
        </div>
      </>
    );
  };

  return (
    <section className="workbench-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="workbench-card-title text-foreground">{title}</h2>
        {canView && total > 0 ? (
          <span className="text-[12px] text-muted-foreground">
            已填报 <span className="tnum text-foreground">{total}</span> 人
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[12px] break-words text-muted-foreground">
        {description}
      </p>
      {renderBody()}

      <SubmissionContentDialog
        assignmentId={assignmentId ?? ''}
        summary={active}
        open={active !== null}
        onOpenChange={(next: boolean) => {
          if (!next) setActive(null);
        }}
      />
    </section>
  );
};

export default SubmissionListPanel;
