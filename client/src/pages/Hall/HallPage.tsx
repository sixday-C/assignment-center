import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';


import { readErrorMessage } from '@client/src/api/http';
import AssignmentCategoryFilter from '@client/src/components/AssignmentCategoryFilter';
import { Button } from '@client/src/components/ui/button';
import {
  useAssignmentList,
  useMe,

} from '@client/src/pages/Assignment/lib/queries';
import NotifiedRosterDialog from '@client/src/pages/Records/components/NotifiedRosterDialog';
import {

  type AssignmentCategory,
  type AssignmentRecordDto,
} from '@shared/api.interface';

import CategoryBoard from './components/CategoryBoard';
import HallSkeleton from './components/HallSkeleton';
import HallStats from './components/HallStats';

import {
  buildCategoryBuckets,
  filterByCategory,
  myPublishedRecords,
  type CategoryBucket,
} from './lib/hallData';

const HallPage = (): ReactElement => {
  const listQuery = useAssignmentList();

  const profile = useMe();
  const identityPending: boolean = profile.isLoading;
  const viewerId: string | null = profile.data?.userId
    ? profile.data.userId
    : null;

  const [categoryFilter, setCategoryFilter] = useState<
    AssignmentCategory | 'all'
  >('all');
  const [keyword,setKeyword]=useState('');
  const [priority,setPriority]=useState('all');
  const [ended,setEnded]=useState(false);
  const [onlyPending, setOnlyPending] = useState<boolean>(false);
  const [rosterRecord, setRosterRecord] = useState<AssignmentRecordDto | null>(
    null,
  );
  const [rosterOpen, setRosterOpen] = useState<boolean>(false);

  const records: AssignmentRecordDto[] = useMemo(
    () => (listQuery.data??[]).filter(r=>(r.title+' '+r.period).toLowerCase().includes(keyword.trim().toLowerCase())),
    [listQuery.data,keyword],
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
    () => buildCategoryBuckets(records.filter(r=>r.ended===ended && (priority==='all'||r.priority===priority)), onlyPending),
    [records, onlyPending,ended,priority],
  );

  const handleOpenRoster = (record: AssignmentRecordDto) => {
    setRosterRecord(record);
    setRosterOpen(true);
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
       <h1 className="workbench-title">作业大厅</h1>
       <label className="flex h-9 w-full items-center gap-2 rounded-lg border bg-card px-3 text-muted-foreground shadow-xs focus-within:border-primary sm:w-72">
        <Search className="size-4"/><input type="search" className="min-w-0 flex-1 text-[13px] text-foreground outline-none" placeholder="搜索作业名称或期次" value={keyword} onChange={e=>setKeyword(e.target.value)}/>
       </label>
      </header>
      <HallStats />
      <div className="workbench-panel flex flex-wrap gap-2 p-3">{[["all","全部优先级"],["high","P0"],["medium","P1"],["low","P2"]].map(([key,label])=><Button key={key} size="sm" variant={priority===key?"default":"ghost"} onClick={()=>setPriority(key)}>{label}</Button>)}<span className="ml-auto"/><Button size="sm" variant={!ended?"default":"ghost"} onClick={()=>setEnded(false)}>进行中</Button><Button size="sm" variant={ended?"default":"ghost"} onClick={()=>setEnded(true)}>已结束</Button></div>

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
          <div className="workbench-panel rise flex flex-wrap items-center gap-3 px-2 py-2">
            <AssignmentCategoryFilter
              id="hall-category-filter"
              value={categoryFilter}
              onChange={setCategoryFilter}
            />
          </div>

          {keyword.trim()&&!records.length?<div className="workbench-panel p-8 text-center">没有找到相关作业 <Button variant="ghost" onClick={()=>setKeyword('')}>清除搜索</Button></div>:<>
          {/* 所有作业按类型和优先级展示。 */}
          <CategoryBoard
            buckets={buckets}
            filter={categoryFilter}
            onlyPending={onlyPending}
            onOnlyPendingChange={setOnlyPending}
            onClearFilter={() => setCategoryFilter('all')}
            onOpenRoster={handleOpenRoster}
          />
          </>}
        </>
      )}

      <NotifiedRosterDialog
        record={rosterRecord}
        open={rosterOpen}
        onOpenChange={setRosterOpen}

      />
    </div>
  );
};

export default HallPage;
