import {recommendedPriority} from '@shared/priority';
import {composeDueAt} from '../lib/assignment';
import { useState } from 'react';
import dayjs from 'dayjs';
import { CalendarIcon } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';

import { Button } from '@client/src/components/ui/button';
import { Calendar } from '@client/src/components/ui/calendar';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@client/src/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { cn } from '@client/src/lib/utils';

import {
  ASSIGNMENT_CATEGORIES,
  ASSIGNMENT_CATEGORY_LABELS,
  ASSIGNMENT_PRIORITIES,
  isAssignmentCategory,
  type AssignmentCategory,
} from '@shared/api.interface';

import type { AssignmentFormValues } from '../lib/assignment';
import { PRIORITY_LABELS, TIME_OPTIONS } from '../lib/format';
import SectionCard from './SectionCard';

interface BasicInfoCardProps {
  form: UseFormReturn<AssignmentFormValues>;
  priorityManual:boolean; setPriorityManual:(value:boolean)=>void;
}

const RequiredMark = () => (
  <span aria-hidden="true" className="text-destructive">
    *
  </span>
);

const BasicInfoCard = ({ form,priorityManual,setPriorityManual }: BasicInfoCardProps) => {
  const [dateOpen, setDateOpen] = useState(false);
  const dueDate=form.watch("dueDate"),dueTime=form.watch("dueTime");
  const recommendation=recommendedPriority(composeDueAt(dueDate,dueTime));

  return (
    <SectionCard
      index="01"
      title="作业信息"
      description="草稿可暂时留空，发布前请补全必填项。"
    >
      <div className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                作业名 <RequiredMark />
              </FormLabel>
              <FormControl>
                <Input
                  placeholder="如：Q4 新品卖点提炼作业"
                  maxLength={40}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="period"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  期次 <RequiredMark />
                </FormLabel>
                <FormControl>
                  <Input placeholder="如：2026-W51" maxLength={20} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  作业类型 <RequiredMark />
                </FormLabel>
                <Select
                  value={field.value}
                  onValueChange={(value: string) => {
                    if (isAssignmentCategory(value)) field.onChange(value);
                  }}
                >
                  <FormControl>
                    <SelectTrigger
                      onBlur={field.onBlur}
                      ref={field.ref}
                      className="w-full"
                    >
                      <SelectValue placeholder="选择作业类型">
                        {ASSIGNMENT_CATEGORY_LABELS[field.value]}
                      </SelectValue>
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ASSIGNMENT_CATEGORIES.map(
                      (category: AssignmentCategory) => (
                        <SelectItem key={category} value={category}>
                          {ASSIGNMENT_CATEGORY_LABELS[category]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  优先级 <RequiredMark />
                </FormLabel>
                <Select value={priorityManual ? field.value : recommendation} onValueChange={(value)=>{field.onChange(value);setPriorityManual(true)}}>
                  <FormControl>
                    <SelectTrigger
                      onBlur={field.onBlur}
                      ref={field.ref}
                      className="w-full"
                    >
                      <SelectValue placeholder="选择优先级" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                      {ASSIGNMENT_PRIORITIES.map((priority) => (
                      <SelectItem key={priority} value={priority}>
                        {{high:"P0 · 两天内",medium:"P1 · 一周内",low:"P2 · 一周后"}[priority]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{priorityManual?<button type="button" onClick={()=>setPriorityManual(false)}>已手动设置 · 恢复自动推荐</button>:"按截止时间自动推荐"}</p>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="dueDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  截止日期 <RequiredMark />
                </FormLabel>
                <Popover open={dateOpen} onOpenChange={setDateOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          'w-full justify-start gap-2 font-normal',
                          !field.value && 'text-muted-foreground',
                        )}
                      >
                        <CalendarIcon
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        {field.value
                          ? dayjs(field.value).format('YYYY-MM-DD')
                          : '选择日期'}
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value ?? undefined}
                      onSelect={(date) => {
                        field.onChange(date ?? null);
                        setDateOpen(false);
                      }}
                      disabled={{ before: new Date() }}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="dueTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  截止时间（北京） <RequiredMark />
                </FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger
                      onBlur={field.onBlur}
                      ref={field.ref}
                      className="w-full"
                    >
                      <SelectValue placeholder="选择时间" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="max-h-64">
                    {TIME_OPTIONS.map((time) => (
                      <SelectItem key={time} value={time}>
                        <span className="tnum">{time}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="formLink"
          render={({ field }) => (
            <FormItem>
              <FormLabel>填报链接 <RequiredMark /></FormLabel>
              <FormControl>
                <Input
                  placeholder="https://"
                  inputMode="url"
                  maxLength={2048}
                  {...field}
                />
              </FormControl>
              <p className="text-[11px] break-words text-muted-foreground">
                填写完成后，成员需回到作业中心确认。
              </p>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </SectionCard>
  );
};

export default BasicInfoCard;
