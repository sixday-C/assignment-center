import { useState } from 'react';
import type { ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';

import { readErrorMessage } from '@client/src/api/http';
import AssignmentCategoryBadge from '@client/src/components/AssignmentCategoryBadge';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';
import {
  PRIORITY_BADGE_CLASS,
  formatDueAt,
} from '@client/src/pages/Assignment/lib/format';
import {
  ASSIGNMENT_PRIORITY_CODES,
  type AssignmentCompletionDto,
  type AssignmentRecordDto,
  type SubmissionContextDto,
  type SubmissionDto,
} from '@shared/api.interface';

import AssignmentInfoPanel from './components/AssignmentInfoPanel';
import SubmissionForm from './components/SubmissionForm';
import SubmissionListPanel from './components/SubmissionListPanel';
import SubmissionSkeleton from './components/SubmissionSkeleton';
import { useSubmissionContext } from './lib/queries';
import { isDueOverdue } from './lib/submission';

interface SavedEntry {
  assignmentId: string;
  item: SubmissionDto;
  completion: AssignmentCompletionDto;
}

const SubmissionPage = (): ReactElement => {
  const params = useParams<{ id: string }>();
  const assignmentId: string = params.id ?? '';

  const contextQuery = useSubmissionContext(assignmentId);
  const [savedEntry, setSavedEntry] = useState<SavedEntry | null>(null);

  const context: SubmissionContextDto | null = contextQuery.data ?? null;
  const serverSubmission: SubmissionDto | null = context?.mySubmission ?? null;
  const localEntry: SavedEntry | null =
    savedEntry?.assignmentId === assignmentId ? savedEntry : null;
  const localSubmission: SubmissionDto | null = localEntry?.item ?? null;
  const mySubmission: SubmissionDto | null =
    localSubmission && (!serverSubmission ||
      Date.parse(localSubmission.modifiedAt) > Date.parse(serverSubmission.modifiedAt))
      ? localSubmission
      : serverSubmission;

  const handleSaved = (
    item: SubmissionDto,
    completion: AssignmentCompletionDto,
  ): void => {
    setSavedEntry({ assignmentId, item, completion });
  };

  const renderBackLink = (): ReactElement => (
    <Button asChild variant="outline" size="sm">
      <Link to="/my">返回我的作业台</Link>
    </Button>
  );

  const renderError = (): ReactElement => (
    <div className="space-y-4">
      {renderBackLink()}
      <div className="workbench-panel rise flex flex-col items-center gap-3 px-6 py-12 text-center">
        <p className="font-display text-[16px] text-foreground">作业读取失败</p>
        <p className="max-w-[360px] text-[13px] break-words text-muted-foreground">
          {assignmentId
            ? readErrorMessage(contextQuery.error, '请检查网络后重试。')
            : '链接缺少作业编号，请从我的作业台进入。'}
        </p>
        {assignmentId ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void contextQuery.refetch()}
          >
            重试
          </Button>
        ) : null}
      </div>
    </div>
  );

  if (!assignmentId) return renderError();

  if (contextQuery.isLoading) {
    return (
      <div className="space-y-4">
        {renderBackLink()}
        <SubmissionSkeleton />
      </div>
    );
  }

  if (contextQuery.isError || !context) return renderError();

  const assignment: AssignmentRecordDto = context.assignment;
  const completion: AssignmentCompletionDto =
    localEntry && !serverSubmission ? localEntry.completion : assignment.completion;
  const assignmentView: AssignmentRecordDto = { ...assignment, completion };
  const dueOverdue: boolean = isDueOverdue(assignment.dueAt);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {renderBackLink()}
        <Link
          to="/"
          className="text-[12px] text-muted-foreground hover:text-primary"
        >
          去作业大厅
        </Link>
      </div>

      <header className="workbench-heading rise p-5 sm:p-6">
        <h1 className="workbench-title break-words">{assignment.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn(
              'rounded-full',
              PRIORITY_BADGE_CLASS[assignment.priority],
            )}
          >
            <span className="tnum">
              {ASSIGNMENT_PRIORITY_CODES[assignment.priority]}
            </span>
          </Badge>
          <AssignmentCategoryBadge category={assignment.category} />
          <span className="text-[12px] text-muted-foreground">
            第&nbsp;
            <span className="tnum text-foreground">{assignment.period}</span>
            &nbsp;期
          </span>
          <span className="text-[12px] text-muted-foreground">·</span>
          <span className="text-[12px] text-muted-foreground">
            截止&nbsp;
            <span
              className={cn(
                'tnum',
                dueOverdue ? 'font-medium text-destructive' : 'text-foreground',
              )}
            >
              {formatDueAt(assignment.dueAt)}
            </span>
          </span>
          {!context.canSubmit?null:mySubmission ? (
            <Badge
              variant="outline"
              className="rounded-full border-status-published/30 bg-status-published/10 text-status-published"
            >
              已填报
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="rounded-full border-status-draft/30 bg-status-draft/10 text-status-draft"
            >
              待填报
            </Badge>
          )}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          {context.canSubmit ? (
            <SubmissionForm
              key={assignmentId}
              assignmentId={assignmentId}
              formLink={assignment.formLink}
              mySubmission={mySubmission}
              onSaved={handleSaved}
            />
          ) : (
            <section className="workbench-panel p-4 sm:p-5">
              <h2 className="workbench-card-title text-foreground">
                {assignment.ended?'作业已结束':'不在本次填报名单'}
              </h2>
              <p className="mt-2 text-[13px] break-words text-muted-foreground">
                {assignment.ended?'作业已结束。如需补填，请联系发布人重新开启。':'你不在本次填报名单中，名单有误请联系发布人。'}
              </p>
            </section>
          )}
        </div>

        <div className="min-w-0 lg:col-span-1">
          <AssignmentInfoPanel
            assignment={assignmentView}
            mySubmission={mySubmission}
            recipientName={context.recipientName}
            canSubmit={context.canSubmit}
          />
        </div>
      </div>

      <SubmissionListPanel
        assignmentId={assignmentId}
        canView={context.canViewSubmissions}
        title="填报记录"
        description="仅展示站内记录，不包含外部表单结果。"
        emptyDescription="这份作业还没有人确认已填报。"
        pageSize={5}
      />
    </div>
  );
};

export default SubmissionPage;
