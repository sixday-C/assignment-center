import type { ReactElement } from 'react';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

import { readErrorMessage } from '@client/src/api/http';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import type {
  AssignmentCompletionDto,
  MarkFilledResponse,
  SubmissionDto,
} from '@shared/api.interface';

import { useMarkFilled } from '../lib/queries';
import { formatSubmissionTime } from '../lib/submission';

interface SubmissionFormProps {
  assignmentId: string;
  /** 发布人提供的填报链接；空串表示暂未提供 */
  formLink: string;
  /** 服务端返回的本人填报记录，null 表示还没确认过 */
  mySubmission: SubmissionDto | null;
  /** 确认成功后回显本人记录与最新统计 */
  onSaved: (item: SubmissionDto, completion: AssignmentCompletionDto) => void;
}

const SubmissionForm = ({
  assignmentId,
  formLink,
  mySubmission,
  onSaved,
}: SubmissionFormProps): ReactElement => {
  const markMutation = useMarkFilled(assignmentId);
  const submitted: boolean = mySubmission !== null;

  const handleMarkFilled = (): void => {
    if (submitted || markMutation.isPending) return;
    markMutation.mutate(undefined, {
      onSuccess: (response: MarkFilledResponse) => {
        onSaved(response.item, response.completion);
        toast.success('已填报', {
          description: '本人状态已更新，作业台和大厅统计同步刷新。',
        });
      },
      onError: (error: Error) => {
        toast.error('确认失败', {
          description: readErrorMessage(error, '请稍后重试。'),
        });
      },
    });
  };

  return (
    <section className="workbench-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="workbench-card-title text-foreground">填报确认</h2>
        <Badge
          variant="outline"
          className={
            submitted
              ? 'rounded-full border-status-published/30 bg-status-published/10 text-status-published'
              : 'rounded-full border-status-draft/30 bg-status-draft/10 text-status-draft'
          }
        >
          {submitted ? '已填报' : '待填报'}
        </Badge>
      </div>
      <p className="mt-1 text-[12px] break-words text-muted-foreground">
        填报在填报链接里完成；填完回到这里点「已填报」，本人状态与统计立即更新。
      </p>

      <div className="mt-3 rounded-md border border-primary/30 bg-accent/60 px-3 py-3">
        <p className="text-[12px] font-medium text-foreground">
          第一步 · 打开填报链接
        </p>
        {formLink ? (
          <UniversalLink
            to={formLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex max-w-full items-center gap-1.5 text-[13px] font-medium break-all text-primary hover:underline"
          >
            打开填报链接
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </UniversalLink>
        ) : (
          <p className="mt-1.5 text-[13px] break-words text-destructive">
            发布人还没有提供填报链接，请联系发布人补充。如果你已在别处拿到链接并完成填写，可以直接在下方确认已填报。
          </p>
        )}
        <p className="mt-1 text-[11px] break-words text-muted-foreground">
          打开链接不算已填报；系统不会自动核验外部表单结果。
        </p>
      </div>

      <div className="mt-3 rounded-md border border-border px-3 py-3">
        <p className="text-[12px] font-medium text-foreground">
          第二步 · 回到这里确认
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={submitted || markMutation.isPending}
            onClick={handleMarkFilled}
          >
            {markMutation.isPending ? '保存中…' : '已填报'}
          </Button>
          {submitted && mySubmission ? (
            <span className="text-[12px] text-muted-foreground">
              已填报于{' '}
              <span className="tnum text-foreground">
                {formatSubmissionTime(mySubmission.submittedAt)}
              </span>
            </span>
          ) : (
            <span className="text-[12px] break-words text-muted-foreground">
              在填报链接完成填写后，点按钮记录本人已填报
            </span>
          )}
          {submitted && mySubmission?.late ? (
            <Badge
              variant="outline"
              className="rounded-full border-destructive/40 bg-destructive/5 text-[10px] text-destructive"
            >
              逾期确认
            </Badge>
          ) : null}
        </div>
      </div>

      {mySubmission?.kind === 'content' ? (
        <div className="mt-3 rounded-md border border-border bg-muted/40 px-3 py-2.5">
          <p className="text-[12px] font-medium text-foreground">
            历史正文 · 只读
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-6 text-foreground">
            {mySubmission.content}
          </p>
          <p className="mt-1 text-[11px] break-words text-muted-foreground">
            历史正文来自旧流程，保留只读，不能修改，也不影响已填报状态。
          </p>
        </div>
      ) : null}
    </section>
  );
};

export default SubmissionForm;
