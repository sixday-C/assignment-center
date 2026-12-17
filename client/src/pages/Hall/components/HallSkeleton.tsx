import type { ReactElement } from 'react';

import { Skeleton } from '@client/src/components/ui/skeleton';

const CardSkeleton = (): ReactElement => {
  return (
    <div className="workbench-panel space-y-2 p-4">
      <Skeleton className="h-4 w-24 rounded-sm" />
      <Skeleton className="h-4 w-3/5" />
      <Skeleton className="h-3 w-40" />
    </div>
  );
};

/** 列表区骨架；指标卡有独立查询与骨架，不在此重复 */
const HallSkeleton = (): ReactElement => {
  return (
    <div className="space-y-6">
      <div className="workbench-panel px-4 py-3">
        <Skeleton className="h-4 w-28" />
      </div>

      <div className="workbench-zone-blue space-y-4 p-4 sm:p-5">
        <Skeleton className="h-5 w-28" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>

      {[0, 1, 2].map((index: number) => (
        <div key={index} className="workbench-zone space-y-3 p-4 sm:p-5">
          <Skeleton className="h-5 w-24" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </div>
      ))}
    </div>
  );
};

export default HallSkeleton;
