import type { ReactElement } from 'react';

import { Skeleton } from '@client/src/components/ui/skeleton';

const ROW_PLACEHOLDERS = 3;

const DeskSkeleton = (): ReactElement => {
  return (
    <div className="space-y-4">
      <section className="workbench-panel p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3.5 w-20" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-4">
          <Skeleton className="h-14 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
        </div>
        <Skeleton className="mt-3 h-8 w-full rounded-sm" />
        <div className="mt-3 space-y-2">
          {Array.from({ length: ROW_PLACEHOLDERS }).map(
            (_item: unknown, index: number) => (
              <div
                key={index}
                className="flex flex-col gap-2 rounded-sm border-t border-border px-2 py-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-28 rounded-full" />
                </div>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-8 w-24" />
              </div>
            ),
          )}
        </div>
        <Skeleton className="mt-2 h-3.5 w-56" />
      </section>

      <section className="workbench-panel p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-12 rounded-full" />
        </div>
        <div className="mt-3 rounded-md border border-dashed border-border px-4 py-6">
          <Skeleton className="mx-auto h-4 w-64 max-w-full" />
        </div>
      </section>

      <section className="workbench-panel p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-7 w-24" />
        </div>
      </section>
    </div>
  );
};

export default DeskSkeleton;
