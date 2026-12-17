import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';

import { readErrorMessage } from '@client/src/api/http';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Label } from '@client/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { formatDueAt } from '@client/src/pages/Assignment/lib/format';
import SubmissionListPanel from '@client/src/pages/submission/components/SubmissionListPanel';
import { useMyAssignments } from '@client/src/pages/submission/lib/queries';
import type {
  MyAssignmentDto,
  MyAssignmentListParams,
} from '@shared/api.interface';

const SELECTOR_PAGE_SIZE = 50;

const ColleagueSubmissions = (): ReactElement => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const params: MyAssignmentListParams = useMemo(
    () => ({ page: 1, pageSize: SELECTOR_PAGE_SIZE }),
    [],
  );
  const myQuery = useMyAssignments(params);
  const items: MyAssignmentDto[] = myQuery.data?.items ?? [];
  const selected: MyAssignmentDto | null =
    items.find((item: MyAssignmentDto) => item.assignment.id === selectedId) ??
    null;

  if (myQuery.isLoading) {
    return (
      <section className="workbench-panel p-4 sm:p-5">
        <h2 className="workbench-card-title text-foreground">同事已填报 · 只读参考</h2>
        <div className="mt-3 h-9 w-full rounded-md bg-muted" />
        <div className="mt-3 h-24 w-full rounded-md bg-muted" />
      </section>
    );
  }

  if (myQuery.isError) {
    return (
      <section className="workbench-panel space-y-3 p-4 sm:p-5">
        <h2 className="workbench-card-title">同事已填报 · 只读参考</h2>
        <p className="text-[13px] text-destructive" role="alert">
          {readErrorMessage(myQuery.error, '作业读取失败，请重试。')}
        </p>
        <Button type="button" variant="outline" size="sm"
          onClick={() => void myQuery.refetch()}>重试读取作业</Button>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="workbench-panel p-4 sm:p-5">
        <h2 className="workbench-card-title text-foreground">同事已填报 · 只读参考</h2>
        <div className="mt-3 rounded-md border border-dashed border-border px-4 py-6 text-center">
          <p className="text-[13px] break-words text-muted-foreground">
            你还没有被派作业，暂时没有可参考的同事提交。
          </p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link to="/">去作业大厅</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="workbench-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="workbench-card-title text-foreground">
                同事已填报 · 只读参考
              </h2>
              <Badge
                variant="outline"
                className="rounded-full border-border bg-muted text-muted-foreground"
              >
                只读
              </Badge>
            </div>
            <p className="mt-1 text-[12px] break-words text-muted-foreground">
              先选一份你本人也收到的作业，再查看同一作业里同事的填报记录。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="desk-colleague-assignment" className="text-[12px]">
              选择作业
            </Label>
            <Select value={selectedId ?? undefined} onValueChange={setSelectedId}>
              <SelectTrigger
                id="desk-colleague-assignment"
                className="w-[240px] max-w-full bg-card text-[13px]"
              >
                <SelectValue placeholder="选择一份本人作业" />
              </SelectTrigger>
              <SelectContent>
                {items.map((item: MyAssignmentDto) => (
                  <SelectItem key={item.assignment.id} value={item.assignment.id}>
                    {item.assignment.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {selected ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
            <span>
              第 <span className="tnum text-foreground">{selected.assignment.period}</span> 期
            </span>
            <span>·</span>
            <span>
              截止{' '}
              <span className="tnum text-foreground">
                {formatDueAt(selected.assignment.dueAt)}
              </span>
            </span>
            <span>·</span>
            {selected.submittedAt ? (
              <Badge
                variant="outline"
                className="rounded-full border-status-published/30 bg-status-published/10 text-status-published"
              >
                你已填报
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="rounded-full border-status-draft/30 bg-status-draft/10 text-status-draft"
              >
                你待填报
              </Badge>
            )}
            <Button asChild variant="ghost" size="sm" className="ml-auto">
              <Link to={`/assignments/${selected.assignment.id}/submit`}>
                去这份作业
              </Link>
            </Button>
          </div>
        ) : (
          <div className="mt-3 rounded-md border border-dashed border-border px-4 py-6 text-center">
            <p className="text-[13px] break-words text-muted-foreground">
              在上面选一份作业，就能看到同作业同事的填报记录。
            </p>
          </div>
        )}
      </section>

      {selected ? (
        <SubmissionListPanel
          key={selected.assignment.id}
          assignmentId={selected.assignment.id}
          canView
          title="同事填报记录"
          description="同一作业的成员之间只读查看；外链确认只记录本人已填报，不含外部表单内容。"
          emptyDescription="这份作业还没有同事确认已填报。"
          pageSize={5}
        />
      ) : null}
    </>
  );
};

export default ColleagueSubmissions;
