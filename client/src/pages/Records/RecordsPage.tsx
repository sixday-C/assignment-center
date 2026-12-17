import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileClock } from 'lucide-react';


import { readErrorMessage } from '@client/src/api/http';
import AssignmentCategoryFilter from '@client/src/components/AssignmentCategoryFilter';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import {
  useAssignmentList,

  useRoster,
} from '@client/src/pages/Assignment/lib/queries';
import { buildRosterIndex } from '@client/src/pages/Assignment/lib/rosterIndex';
import {
  ASSIGNMENT_CATEGORY_LABELS,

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


  const roster = useMemo(
    () => buildRosterIndex(rosterQuery.data ?? []),
    [rosterQuery.data],
  );
  const l3NameById = useMemo(
    () => new Map(roster.l3s.map((track) => [track.id, track.name])),
    [roster],
  );

  const records: AssignmentRecordDto[] = listQuery.data ?? [];

  const [keyword,setKeyword]=useState('');
  const [tab,setTab]=useState('all');
  const [category, setCategory] = useState<AssignmentCategory | 'all'>('all');

  /** 草稿与已发布一起按作业类型筛选，全部条数口径保持不变 */
  const visibleRecords = useMemo<AssignmentRecordDto[]>(
    ()=>records.filter(r=>(category==='all'||r.category===category)&&(tab==='all'||r.status===tab)&&(r.title+' '+r.period).toLowerCase().includes(keyword.trim().toLowerCase())),
    [records,category,tab,keyword]);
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
          查看全部草稿和已发布作业，发布人可编辑或催报。
        </p>
      </header>

      <div className="mt-6 space-y-4">
        {!listQuery.isLoading && records.length > 0 ? (
          <div className="workbench-panel space-y-2 p-3">
           <div className="flex flex-wrap gap-2 border-b pb-2">
            {['全部记录','草稿','已发布'].map((label,i)=>{const v=['all','draft','published'][i];return <Button key={v} size="sm" variant={tab===v?'default':'ghost'} onClick={()=>setTab(v)}>{label}</Button>})}
            <input type="search" className="h-8 w-full rounded-md border px-3 text-[13px] sm:ml-auto sm:w-64" placeholder="搜索作业名称或期次" value={keyword} onChange={e=>setKeyword(e.target.value)}/>
           </div>
          <AssignmentCategoryFilter
            id="records-category-filter"
            value={category}
            onChange={setCategory}
          /></div>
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
              <Link to="/publish">
                去发布作业
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        ) : visibleRecords.length === 0 ? (
          <div className="rise workbench-panel flex flex-col items-center gap-3 border border-dashed border-border px-6 py-12 text-center">
            <p className="font-display text-[15px] text-foreground">
              {categoryLabel}暂无匹配记录
            </p>
            <p className="mx-auto max-w-[360px] text-[13px] text-muted-foreground">
              共 {records.length} 条草稿与已发布记录里没有匹配，可以清除筛选查看全部。
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {setCategory('all');setTab('all');setKeyword('')}}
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

      />
    </div>
  );
};

export default RecordsPage;
