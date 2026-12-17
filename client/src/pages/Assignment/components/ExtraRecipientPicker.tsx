import { Plus, X } from 'lucide-react';

import { UserDisplay } from '@client/src/components/business-ui/user-display';
import { UserSelect } from '@client/src/components/business-ui/user-select';
import { Button } from '@client/src/components/ui/button';

import type { AssignmentExtraRecipientDto } from '@shared/api.interface';

import SectionCard from './SectionCard';

interface ExtraRecipientPickerProps {
  recipients: AssignmentExtraRecipientDto[];
  onChange: (userIds: string[]) => void;
  onRemove: (userId: string) => void;
  disabled?: boolean;
}

const ExtraRecipientPicker = ({
  recipients,
  onChange,
  onRemove,
  disabled = false,
}: ExtraRecipientPickerProps) => {
  const userIds = recipients.map(
    (recipient: AssignmentExtraRecipientDto) => recipient.userId,
  );

  return (
    <SectionCard
      index="03"
      title="通讯录添加成员"
      description="从通讯录选人，和赛道小组一样计入本次填报名单，同样收到通知"
      action={
        <UserSelect
          multiple
          triggerType="custom"
          value={userIds}
          onChange={(value: string[]) => onChange(value)}
          disabled={disabled}
          placeholder="添加填报名单成员"
          emptyText="没有匹配结果，换个关键词试试"
          renderTrigger={({ disabled: triggerDisabled }) => (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 text-[12px]"
              disabled={triggerDisabled}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              添加填报名单成员
            </Button>
          )}
        />
      }
    >
      {recipients.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-muted/40 px-4 py-4 text-center">
          <p className="text-[12px] font-medium">还没有从通讯录添加成员</p>
          <p className="mt-1 text-[12px] break-words text-muted-foreground">
            不添加也能正常发布，名单里只有赛道小组勾选的小二。
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {recipients.map(
            (recipient: AssignmentExtraRecipientDto, index: number) => (
              <span
                key={recipient.userId}
                className="flex items-center gap-1 rounded-full border border-border py-0.5 pr-1 pl-1.5"
              >
                {recipient.name ? (
                  <span className="text-[12px] text-foreground">
                    {recipient.name}
                  </span>
                ) : (
                  <UserDisplay value={[recipient.userId]} size="small" />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-5 rounded-full text-muted-foreground"
                  aria-label={`移除第 ${index + 1} 位通讯录成员`}
                  disabled={disabled}
                  onClick={() => onRemove(recipient.userId)}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </Button>
              </span>
            ),
          )}
        </div>
      )}
    </SectionCard>
  );
};

export default ExtraRecipientPicker;
