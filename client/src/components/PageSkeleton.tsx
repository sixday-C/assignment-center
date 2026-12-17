import { Skeleton } from '@client/src/components/ui/skeleton';

const PageSkeleton = () => {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-5">
        <div className="rounded-lg border border-border bg-card p-5">
          <Skeleton className="h-4 w-24" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <Skeleton className="h-4 w-32" />
          <div className="mt-5 flex flex-wrap gap-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-24" />
            ))}
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-4 h-9 w-28" />
        <div className="mt-5 space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
};

export default PageSkeleton;
