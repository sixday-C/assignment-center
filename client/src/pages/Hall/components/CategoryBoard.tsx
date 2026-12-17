import type { ReactElement } from 'react';

import { Button } from '@client/src/components/ui/button';
import { Label } from '@client/src/components/ui/label';
import { Switch } from '@client/src/components/ui/switch';
import type { CategoryBucket } from '@client/src/pages/Hall/lib/hallData';
import {
  ASSIGNMENT_CATEGORY_LABELS,
  type AssignmentCategory,
  type AssignmentRecordDto,
} from '@shared/api.interface';

import CategoryBlock from './CategoryBlock';

interface CategoryBoardProps {
  buckets: CategoryBucket[];
  filter: AssignmentCategory | 'all';
  onlyPending: boolean;
  onOnlyPendingChange: (value: boolean) => void;
  onClearFilter: () => void;
  onOpenRoster: (record: AssignmentRecordDto) => void;
}

const CategoryBoard = ({
  buckets,
  filter,
  onlyPending,
  onOnlyPendingChange,
  onClearFilter,
  onOpenRoster,
}: CategoryBoardProps): ReactElement => {
  const visibleBuckets: CategoryBucket[] =
    filter === 'all'
      ? buckets
      : buckets.filter((bucket: CategoryBucket) => bucket.category === filter);

  return (
    <section className="rise space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="workbench-card-title">按类型看全部作业</h2>
          <p className="mt-1 text-[12px] break-words text-muted-foreground">
            完成率按本人确认「已填报」统计；点「去填报」打开填报链接，填完回来点已填报。
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Switch
            id="hall-only-rostered"
            checked={onlyPending}
            onCheckedChange={onOnlyPendingChange}
            aria-label="只看待填报"
          />
          <Label htmlFor="hall-only-rostered" className="text-[12px]">
            只看待填报
          </Label>
        </div>
      </div>

      {visibleBuckets.length === 0 ? (
        <div className="workbench-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="font-display text-[16px] text-foreground">
            {filter === 'all'
              ? '暂无已发布的作业'
              : `暂无${ASSIGNMENT_CATEGORY_LABELS[filter]}作业`}
          </p>
          <p className="max-w-[360px] text-[14px] break-words text-muted-foreground">
            {onlyPending
              ? '当前只看待填报的作业，这类作业里没有待填报人员。'
              : '这类作业还没有已发布的记录，换个类型或回到全部类型查看。'}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onClearFilter}>
            清除类型筛选
          </Button>
        </div>
      ) : (
        visibleBuckets.map((bucket: CategoryBucket) => (
          <CategoryBlock
            key={bucket.category}
            bucket={bucket}
            onOpenRoster={onOpenRoster}
          />
        ))
      )}
    </section>
  );
};

export default CategoryBoard;
