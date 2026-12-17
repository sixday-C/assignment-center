import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';

import { readErrorMessage } from '@client/src/api/http';
import AssignmentCategoryFilter from '@client/src/components/AssignmentCategoryFilter';
import { Button } from '@client/src/components/ui/button';
import { Label } from '@client/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import type { MyDeskCounts } from '@client/src/pages/MyDesk/lib/stats';
import {
  SUBMISSION_FILTERS,
  SUBMISSION_FILTER_LABELS,
  isSubmissionFilter,
  type AssignmentCategory,
  type MyAssignmentDto,
  type SubmissionFilter,
} from '@shared/api.interface';

import ToDoRow from './ToDoRow';

interface MyToDoSectionProps {
  items: MyAssignmentDto[];
  /** 当前筛选下的本人作业总数 */
  total: number;
  page: number;
  pageSize: number;
  category: AssignmentCategory | 'all';
  status: SubmissionFilter;
  /** 类型筛选下的应填/已提交/未提交统计 */
  counts: MyDeskCounts;
  onCategoryChange: (value: AssignmentCategory | 'all') => void;
  onStatusChange: (value: SubmissionFilter) => void;
  onPageChange: (page: number) => void;
  onClearFilters: () => void;
}

interface StateBlockProps {
  title: string;
  description: string;
  action?: ReactElement;
}

const StateBlock = ({ title, description, action }: StateBlockProps): ReactElement => (
  <div className="mt-4 rounded-md border border-dashed border-border px-4 py-8 text-center">
    <p className="font-display text-[14px] text-foreground">{title}</p>
    <p className="mx-auto mt-1 max-w-[360px] text-[12px] break-words text-muted-foreground">
      {description}
    </p>
    {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
  </div>
);

interface StatProps {
  label: string;
  value: number | string;
  tone?: string;
}

const Stat = ({ label, value, tone }: StatProps): ReactElement => (
  <div className="rounded-md border border-border bg-muted/40 px-3 py-2">
    <p className="text-[11px] text-muted-foreground">{label}</p>
    <p className={`tnum font-display text-[20px] leading-7 ${tone ?? 'text-foreground'}`}>
      {value}
    </p>
  </div>
);

const MyToDoSection = ({
  items,
  total,
  page,
  pageSize,
  category,
  status,
  counts,
  onCategoryChange,
  onStatusChange,
  onPageChange,
  onClearFilters,
}: MyToDoSectionProps): ReactElement => {
  const totalPages: number = Math.max(1, Math.ceil(total / pageSize));
  const filtered: boolean = category !== 'all' || status !== 'all';
  const statText = (value: number): number | string =>
    counts.isLoading || counts.isError ? '—' : value;

  const renderList = (): ReactElement => {
    if (items.length === 0 && total > 0) {
      return (
        <StateBlock
          title="这一页没有作业了"
          description="作业在你操作后发生了变化，回到第一页查看最新状态。"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onPageChange(1)}
            >
              回到第一页
            </Button>
          }
        />
      );
    }
    if (total === 0) {
      return filtered ? (
        <StateBlock
          title="当前筛选下没有作业"
          description="派给你的作业不在这个类型或填报状态里，可以清除筛选看全部。"
          action={
            <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
              清除筛选
            </Button>
          }
        />
      ) : (
        <StateBlock
          title="暂时没有派给你的作业"
          description="负责人发布作业后会出现在这里，也可以先去大厅看全部已发布作业。"
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/">去作业大厅</Link>
            </Button>
          }
        />
      );
    }
    return (
      <>
        <div className="mt-3 divide-y divide-border">
          {items.map((item: MyAssignmentDto) => (
            <ToDoRow key={item.assignment.id} item={item} />
          ))}
        </div>
        {totalPages > 1 ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              共 <span className="tnum text-foreground">{total}</span> 项
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                上一页
              </Button>
              <span className="tnum text-[12px] text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                下一页
              </Button>
            </div>
          </div>
        ) : null}
      </>
    );
  };

  return (
    <section className="workbench-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="workbench-card-title text-foreground">我的作业</h2>
        <span className="text-[12px] text-muted-foreground">
          已填报 <span className="tnum text-foreground">{statText(counts.submitted)}</span>
          {' / '}
          <span className="tnum text-foreground">{statText(counts.total)}</span> 项
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-4">
        <Stat label="应填" value={statText(counts.total)} />
        <Stat
          label="已填报"
          value={statText(counts.submitted)}
          tone="text-status-published"
        />
        <Stat label="待填报" value={statText(counts.pending)} />
      </div>

      {counts.isError && (
        <div className="mt-3 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-[13px] text-destructive">
            {readErrorMessage(counts.error, '统计读取失败，暂无法确定数量。')}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={counts.retry}>
            重试统计
          </Button>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <AssignmentCategoryFilter
          id="desk-category-filter"
          value={category}
          onChange={onCategoryChange}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Label htmlFor="desk-status-filter" className="text-[13px]">
            填报状态
          </Label>
          <Select
            value={status}
            onValueChange={(next: string) => {
              if (isSubmissionFilter(next)) onStatusChange(next);
            }}
          >
            <SelectTrigger id="desk-status-filter" className="w-[140px] bg-card text-[13px]">
              <SelectValue placeholder="全部状态" />
            </SelectTrigger>
            <SelectContent>
              {SUBMISSION_FILTERS.map((filter: SubmissionFilter) => (
                <SelectItem key={filter} value={filter}>
                  {SUBMISSION_FILTER_LABELS[filter]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {status !== 'all' ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClearFilters}>
            重置筛选
          </Button>
        ) : null}
      </div>

      {renderList()}
    </section>
  );
};

export default MyToDoSection;
