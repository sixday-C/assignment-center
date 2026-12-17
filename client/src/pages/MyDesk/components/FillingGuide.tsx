import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';

const GUIDE_ITEMS: string[] = [
  '在作业详情点「打开填报链接」，在新页面完成这次填报。',
  '填写完成后回到作业中心，在作业详情点「已填报」，本人状态与各处统计立即更新。',
  '打开填报链接不算已填报；系统不会自动核验外部表单结果，需要本人点按钮确认。',
  '已填报后按钮不可重复点击，首次确认时间保留；不需要再次确认。',
  '截止时间前确认；逾期仍可确认，只是首次确认会被标为逾期。',
  '同一作业的成员可以只读查看彼此的填报记录，不能修改他人记录。',
  '被派作业但在填报名单里找不到自己时，联系这份作业的发布人补充名单。',
];

const FillingGuide = (): ReactElement => {
  const [expanded, setExpanded] = useState<boolean>(false);
  const contentId: string = useId();

  return (
    <section className="workbench-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="workbench-card-title text-foreground">填写说明</h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded((prev: boolean) => !prev)}
        >
          {expanded ? '收起说明' : '展开说明'}
          <ChevronDown
            className={cn(
              'size-3.5 transition-transform duration-200',
              expanded ? 'rotate-180' : 'rotate-0',
            )}
            aria-hidden="true"
          />
        </Button>
      </div>

      <div id={contentId} hidden={!expanded} className="mt-3">
        <ol className="space-y-3">
          {GUIDE_ITEMS.map((item: string, index: number) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="tnum mt-px w-4 shrink-0 text-[12px] text-muted-foreground">
                {index + 1}.
              </span>
              <span className="min-w-0 text-[13px] leading-5 break-words text-muted-foreground">
                {item}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default FillingGuide;
