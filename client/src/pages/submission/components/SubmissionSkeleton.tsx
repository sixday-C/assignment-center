import type { ReactElement } from 'react';

import { Skeleton } from '@client/src/components/ui/skeleton';

const ROW_PLACEHOLDERS = 5;

const SubmissionSkeleton = (): ReactElement => (
  <div className="space-y-4">
    <section className="workbench-heading p-5 sm:p-6">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-3 h-7 w-2/3 max-w-[420px]" />
      <div className="mt-3 flex flex-wrap gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-36 rounded-full" />
      </div>
    </section>

    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <section className="workbench-panel p-4 sm:p-5">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-3 h-40 w-full rounded-md" />
          <Skeleton className="mt-3 h-9 w-28 rounded-md" />
        </section>
        <section className="workbench-panel p-4 sm:p-5">
          <Skeleton className="h-5 w-40" />
          <div className="mt-3 space-y-2">
            {Array.from({ length: ROW_PLACEHOLDERS }).map(
              (_item: unknown, index: number) => (
                <div
                  key={index}
                  className="flex items-center gap-3 border-t border-border py-2"
                >
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="ml-auto h-8 w-16 rounded-md" />
                </div>
              ),
            )}
          </div>
        </section>
      </div>
      <section className="workbench-panel p-4 sm:p-5">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-4/5" />
        <Skeleton className="mt-4 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-3/5" />
        <Skeleton className="mt-4 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-2/3" />
      </section>
    </div>
  </div>
);

export default SubmissionSkeleton;
