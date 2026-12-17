import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';

import { readErrorMessage } from '@client/src/api/http';
import { Button } from '@client/src/components/ui/button';
import { useAssignmentList } from '@client/src/pages/Assignment/lib/queries';
import RecordCard from '../Records/components/RecordCard';
import NotifiedRosterDialog from '../Records/components/NotifiedRosterDialog';
import type {AssignmentRecordDto} from '@shared/api.interface';
import { useMe } from '@client/src/pages/Assignment/lib/queries';
import { useMyAssignments } from '@client/src/pages/submission/lib/queries';
import type {
  AssignmentCategory,
  MyAssignmentDto,
  MyAssignmentListParams,
  SubmissionFilter,
} from '@shared/api.interface';

import ColleagueSubmissions from './components/ColleagueSubmissions';
import DeskSkeleton from './components/DeskSkeleton';
import FillingGuide from './components/FillingGuide';
import MyToDoSection from './components/MyToDoSection';
import { useMyDeskCounts } from './lib/stats';
import type { MyDeskCounts } from './lib/stats';

const DESK_PAGE_SIZE = 10;

const MyDeskPage = (): ReactElement => {
  const profile = useMe();
  const [view,setView]=useState<'received'|'published'>('received');
  const [opened,setOpened]=useState<AssignmentRecordDto|null>(null);
  const assignments=useAssignmentList();
  const [category, setCategory] = useState<AssignmentCategory | 'all'>('all');
  const [status, setStatus] = useState<SubmissionFilter>('pending');
  const [page, setPage] = useState<number>(1);

  const counts: MyDeskCounts = useMyDeskCounts(category);

  const params: MyAssignmentListParams = useMemo(
    () => ({
      page,
      pageSize: DESK_PAGE_SIZE,
      category: category === 'all' ? undefined : category,
      submissionStatus: status,
    }),
    [page, category, status],
  );

  const listQuery = useMyAssignments(params);
  const items: MyAssignmentDto[] = listQuery.data?.items ?? [];
  const total: number = listQuery.data?.total ?? 0;

  const handleCategoryChange = (value: AssignmentCategory | 'all'): void => {
    setCategory(value);
    setPage(1);
  };

  const handleStatusChange = (value: SubmissionFilter): void => {
    setStatus(value);
    setPage(1);
  };

  const handleClearFilters = (): void => {
    setCategory('all');
    setStatus('all');
    setPage(1);
  };

  const handlePageChange = (next: number): void => {
    setPage(next < 1 ? 1 : next);
  };

  const identityName: string =
    profile.data?.name ?? (profile.isLoading ? '正在识别身份…' : '当前账号');

  return (
    <div>
      <header className="workbench-heading flex flex-wrap items-start justify-between gap-3 p-5 sm:p-6">
        <div className="min-w-0">
          <h1 className="workbench-title text-foreground">我的作业台</h1>
          <p className="mt-1 text-[13px] break-words text-muted-foreground">
            外部填写后，记得回到作业详情确认。
          </p>
        </div>
        <div className="min-w-0 max-w-full text-left sm:text-right" aria-label="本人身份">
          <p className="text-[13px] leading-5 font-medium break-words text-foreground">
            {identityName}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">填报名单成员</p>
        </div>
      </header>

      <div className="mt-5 flex gap-2"><Button variant={view==='received'?'default':'ghost'} onClick={()=>setView('received')}>我收到的</Button><Button variant={view==='published'?'default':'ghost'} onClick={()=>setView('published')}>我发布的</Button></div>
      {view==='published'?<div className="mt-4 space-y-3">{assignments.isLoading?<p>加载中…</p>:assignments.isError?<Button onClick={()=>void assignments.refetch()}>读取失败，重试</Button>:assignments.data?.filter(r=>r.createdByUserId===profile.data?.userId).map(r=><RecordCard key={r.id} record={r} trackNames={[]} onOpenRoster={setOpened}/>)}</div>:listQuery.isLoading ? (
        <div className="mt-6">
          <DeskSkeleton />
        </div>
      ) : listQuery.isError ? (
        <div className="rise workbench-panel mt-6 flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="font-display text-[15px] text-foreground">作业台数据读取失败</p>
          <p className="max-w-[360px] text-[13px] break-words text-muted-foreground">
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
        <div className="mt-6 space-y-4">
          <MyToDoSection
            items={items}
            total={total}
            page={page}
            pageSize={DESK_PAGE_SIZE}
            category={category}
            status={status}
            counts={counts}
            onCategoryChange={handleCategoryChange}
            onStatusChange={handleStatusChange}
            onPageChange={handlePageChange}
            onClearFilters={handleClearFilters}
          />
          <ColleagueSubmissions />
          <FillingGuide />
        </div>
      )}
      <NotifiedRosterDialog record={opened} open={Boolean(opened)} onOpenChange={open=>{if(!open)setOpened(null)}}/>
    </div>
  );
};

export default MyDeskPage;
