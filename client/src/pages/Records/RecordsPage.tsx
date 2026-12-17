import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileClock } from 'lucide-react';
import { toast } from 'sonner';

import { readErrorMessage } from '@client/src/api/http';
import AssignmentCategoryFilter from '@client/src/components/AssignmentCategoryFilter';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import {
  useAssignmentList,
  useRetryNotify,
  useRoster,
} from '@client/src/pages/Assignment/lib/queries';
import { buildRosterIndex } from '@client/src/pages/Assignment/lib/rosterIndex';
import {
  ASSIGNMENT_CATEGORY_LABELS,
  NOTIFY_STATUS_LABELS,
  type AssignmentCategory,
  type AssignmentRecordDto,
} from '@shared/api.interface';

import NotifiedRosterDialog from './components/NotifiedRosterDialog';
import RecordCard from './components/RecordCard';

const RecordsSkeleton = (): ReactElement => {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="workbench-panel p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex gap-1.5">
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-5 w-2/3" />
            </div>
            <Skeleton className="h-8 w-24" />
          </div>
          <div className="mt-4 flex gap-4 border-t border-border pt-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
};

const RecordsPage = (): ReactElement => {
  const listQuery = useAssignmentList();
  const rosterQuery = useRoster();
  const retryMutation = useRetryNotify();

  const roster = useMemo(
    () => buildRosterIndex(rosterQuery.data ?? []),
    [rosterQuery.data],
  );
  const l3NameById = useMemo(
    () => new Map(roster.l3s.map((track) => [track.id, track.name])),
    [roster],
  );

  const records: AssignmentRecordDto[] = listQuery.data ?? [];

  const [category, setCategory] = useState<AssignmentCategory | 'all'>('all');

  /** 草稿与已发布一起按作业类型筛选，全部条数口径保持不变 */
  const visibleRecords = useMemo<AssignmentRecordDto[]>(
    () =>
      category === 'all'
        ? records
        : records.filter(
            (record: AssignmentRecordDto) => record.category === category,
          ),
    [records, category],
  );
  const categoryLabel: string =
    category === 'all' ? '全部类型' : ASSIGNMENT_CATEGORY_LABELS[category];

  const [rosterRecord, setRosterRecord] = useState<AssignmentRecordDto | null>(
    null,
  );
  const [rosterOpen, setRosterOpen] = useState<boolean>(false);

  const handleOpenRoster = (record: AssignmentRecordDto) => {
    setRosterRecord(record);
    setRosterOpen(true);
  };

  const handleRetryNotify = () => {
    if (!rosterRecord) return;
    retryMutation.mutate(rosterRecord.id, {
      onSuccess: (record: AssignmentRecordDto) => {
        setRosterRecord(record);
        const description = `${record.title} · ${NOTIFY_STATUS_LABELS[record.notify.status]}，成功 ${record.notify.successCount} 人、失败 ${record.notify.failedCount} 人`;
        if (record.notify.status === 'sent') {
          toast.success('重试完成', { description });
        } else {
          toast.warning('重试完成', { description });
        }
      },
      onError: (error: Error) => {
        toast.error('重试失败', {
          description: readErrorMessage(error, '请稍后重试'),
        });
      },
    });
  };

  return (
    <div>
      <header className="workbench-heading p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h1 className="workbench-title text-foreground">作业记录</h1>
          {records.length > 0 ? (
            <span className="tnum text-[12px] text-muted-foreground">
              {category === 'all'
                ? `共 ${records.length} 条`
                : `筛选后 ${visibleRecords.length} 条 / 共 ${records.length} 条`}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-[13px] text-muted-foreground">
          草稿可继续编辑；已发布作业可查看填报进度、名单与补发失败通知。
        </p>
      </header>

      <div className="mt-6 space-y-4">
        {!listQuery.isLoading && records.length > 0 ? (
          <AssignmentCategoryFilter
            id="records-category-filter"
            value={category}
            onChange={setCategory}
          />
        ) : null}

        {listQuery.isLoading ? (
          <RecordsSkeleton />
        ) : listQuery.isError ? (
          <div className="rise workbench-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-display text-[15px] text-foreground">
              作业记录读取失败
            </p>
            <p className="max-w-[360px] text-[13px] text-muted-foreground">
              {readErrorMessage(listQuery.error, '请检查网络后重试。')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void listQuery.refetch()}
            >
              重新加载
            </Button>
          </div>
        ) : records.length === 0 ? (
          <div className="rise workbench-panel flex flex-col items-center gap-3 border border-dashed border-border px-6 py-12 text-center">
            <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
              <FileClock className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-display text-[15px] text-foreground">
                还没有作业记录
              </p>
              <p className="mx-auto max-w-[360px] text-[13px] text-muted-foreground">
                发布第一份作业之后，草稿和已发布的记录都会按时间出现在这里。
              </p>
            </div>
            <Button asChild size="sm">
              <Link to="/">
                去发布作业
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        ) : visibleRecords.length === 0 ? (
          <div className="rise workbench-panel flex flex-col items-center gap-3 border border-dashed border-border px-6 py-12 text-center">
            <p className="font-display text-[15px] text-foreground">
              {categoryLabel}暂无记录
            </p>
            <p className="mx-auto max-w-[360px] text-[13px] text-muted-foreground">
              共 {records.length} 条草稿与已发布记录里没有这一类型，可以清除筛选查看全部。
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCategory('all')}
            >
              清除筛选
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleRecords.map((record: AssignmentRecordDto) => (
              <RecordCard
                key={record.id}
                record={record}
                trackNames={record.l3Ids.flatMap((l3Id: string) => {
                  const name = l3NameById.get(l3Id);
                  return name ? [name] : [];
                })}
                onOpenRoster={handleOpenRoster}
              />
            ))}
          </div>
        )}
      </div>

      <NotifiedRosterDialog
        record={rosterRecord}
        open={rosterOpen}
        onOpenChange={setRosterOpen}
        onRetry={handleRetryNotify}
        retrying={retryMutation.isPending}
      />
    </div>
  );
};

export default RecordsPage;
