import { Skeleton } from '@client/src/components/ui/skeleton';

const AssignmentSkeleton = () => {
  return (
    <div className="pb-6">
      <div className="workbench-heading mb-5 px-4 py-4 sm:px-5">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="mt-2 h-3 w-56" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <div className="workbench-panel px-4 py-4 sm:px-5">
            <Skeleton className="h-4 w-24" />
            <div className="mt-4 space-y-3">
              <Skeleton className="h-9 w-full" />
              <div className="grid gap-3 sm:grid-cols-3">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
              <Skeleton className="h-9 w-full" />
            </div>
          </div>
          <div className="workbench-panel px-4 py-4 sm:px-5">
            <Skeleton className="h-4 w-32" />
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {Array.from({ length: 7 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-24" />
              ))}
            </div>
          </div>
        </div>
        <div className="workbench-panel overflow-hidden">
          <div className="workbench-zone-blue px-4 py-4 sm:px-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-9 w-20" />
          </div>
          <div className="px-4 py-3 sm:px-5">
            <Skeleton className="h-8 w-full" />
          </div>
          <div className="space-y-2 px-4 py-3 sm:px-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssignmentSkeleton;
