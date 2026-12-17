import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { toast } from 'sonner';

import { readErrorMessage } from '@client/src/api/http';
import AssignmentCategoryFilter from '@client/src/components/AssignmentCategoryFilter';
import { Button } from '@client/src/components/ui/button';
import {
  useAssignmentList,
  useMe,
  useRetryNotify,
} from '@client/src/pages/Assignment/lib/queries';
import NotifiedRosterDialog from '@client/src/pages/Records/components/NotifiedRosterDialog';
import {
  NOTIFY_STATUS_LABELS,
  type AssignmentCategory,
  type AssignmentRecordDto,
} from '@shared/api.interface';

import CategoryBoard from './components/CategoryBoard';
import HallSkeleton from './components/HallSkeleton';
import HallStats from './components/HallStats';
import MyPublishedSection from './components/MyPublishedSection';
import {
  buildCategoryBuckets,
  filterByCategory,
  myPublishedRecords,
  type CategoryBucket,
} from './lib/hallData';

const HallPage = (): ReactElement => {
  const listQuery = useAssignmentList();
  const retryMutation = useRetryNotify();
  const profile = useMe();
  const identityPending: boolean = profile.isLoading;
  const viewerId: string | null = profile.data?.userId
    ? profile.data.userId
    : null;

  const [categoryFilter, setCategoryFilter] = useState<
    AssignmentCategory | 'all'
  >('all');
  const [onlyPending, setOnlyPending] = useState<boolean>(false);
  const [rosterRecord, setRosterRecord] = useState<AssignmentRecordDto | null>(
    null,
  );
  const [rosterOpen, setRosterOpen] = useState<boolean>(false);

  const records: AssignmentRecordDto[] = useMemo(
    () => listQuery.data ?? [],
    [listQuery.data],
  );
  const myRecords: AssignmentRecordDto[] = useMemo(
    () =>
      filterByCategory(
        myPublishedRecords(records, viewerId),
        categoryFilter,
      ),
    [records, viewerId, categoryFilter],
  );
  const buckets: CategoryBucket[] = useMemo(
    () => buildCategoryBuckets(records, onlyPending),
    [records, onlyPending],
  );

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
    <div className="space-y-6">
      <header className="workbench-heading rise p-5 sm:p-6">
        <h1 className="workbench-title">中台作业大厅</h1>
        <p className="mt-1 text-[14px] break-words text-muted-foreground">
          全部已发布作业按类型分区，点「看明细」查看名单与发送结果。
        </p>
      </header>

      <HallStats />

      {listQuery.isLoading ? (
        <HallSkeleton />
      ) : listQuery.isError ? (
        <div className="workbench-panel rise flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="font-display text-[16px] text-foreground">
            作业读取失败
          </p>
          <p className="max-w-[360px] text-[14px] break-words text-muted-foreground">
            {readErrorMessage(listQuery.error, '请检查网络后重试。')}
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
      ) : (
        <>
          <div className="workbench-panel rise flex flex-wrap items-center gap-3 px-4 py-3">
            <AssignmentCategoryFilter
              id="hall-category-filter"
              value={categoryFilter}
              onChange={setCategoryFilter}
            />
          </div>

          <MyPublishedSection
            records={myRecords}
            identifying={identityPending}
            categoryFilter={categoryFilter}
            onClearFilter={() => setCategoryFilter('all')}
            onOpenRoster={handleOpenRoster}
          />

          <CategoryBoard
            buckets={buckets}
            filter={categoryFilter}
            onlyPending={onlyPending}
            onOnlyPendingChange={setOnlyPending}
            onClearFilter={() => setCategoryFilter('all')}
            onOpenRoster={handleOpenRoster}
          />
        </>
      )}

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

export default HallPage;
