import {CalendarClock,Layers3,ChartPie,UsersRound} from 'lucide-react';
import type { ReactElement } from 'react';

import { readErrorMessage } from '@client/src/api/http';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useCompletionOverview } from '@client/src/pages/submission/lib/queries';
import type { CompletionOverviewDto } from '@shared/api.interface';

import StatCard from './StatCard';

const StatCardSkeleton = (): ReactElement => {
  return (
    <div className="workbench-panel p-4 sm:p-5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-3 h-7 w-16" />
      <Skeleton className="mt-3 h-3 w-40" />
    </div>
  );
};

/** 全局完成统计独立查询：列表失败或加载中都不影响指标展示 */
const HallStats = (): ReactElement => {
  const overviewQuery = useCompletionOverview();
  const overview: CompletionOverviewDto | null = overviewQuery.data ?? null;

  if (overviewQuery.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCardSkeleton />
        <StatCardSkeleton />
      </div>
    );
  }

  if (overviewQuery.isError || !overview) {
    return (
      <div className="workbench-panel rise flex flex-col items-center gap-3 px-6 py-8 text-center">
        <p className="font-display text-[15px] text-foreground">
          完成统计读取失败
        </p>
        <p className="max-w-[360px] text-[13px] break-words text-muted-foreground">
          {readErrorMessage(overviewQuery.error, '请检查网络后重试。')}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void overviewQuery.refetch()}
        >
          重试
        </Button>
      </div>
    );
  }

  const rateText: string =
    overview.rate === null ? '—' : `${overview.rate}%`;
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
   <StatCard label="已发布作业" value={String(overview.publishedCount)} hint="全部作业类型" icon={Layers3} tone="bg-accent text-primary"/>
   <StatCard label="今日截止" value={String(overview.dueTodayCount)} hint="按北京时间统计" icon={CalendarClock} tone="bg-status-mid/10 text-status-mid"/>
   <StatCard label="待填报人次" value={String(overview.pendingCount)} hint={`应填 ${overview.expectedCount} 人次`} icon={UsersRound} tone="bg-priority-p0/10 text-priority-p0"/>
   <StatCard label="整体完成率" value={rateText} hint={`已确认 ${overview.submittedCount} 人次`} icon={ChartPie} tone="bg-status-published/10 text-status-published"/>
  </div>
};
export default HallStats;
