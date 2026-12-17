import { useMemo, type ReactElement } from 'react';

import { Button } from '@client/src/components/ui/button';
import { Label } from '@client/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import {
  ASSIGNMENT_CATEGORIES,
  ASSIGNMENT_CATEGORY_LABELS,
  isAssignmentCategory,
  type AssignmentCategory,
} from '@shared/api.interface';

interface AssignmentCategoryFilterProps {
  id: string;
  value: AssignmentCategory | 'all';
  onChange: (value: AssignmentCategory | 'all') => void;
}

const AssignmentCategoryFilter = ({
  id,
  value,
  onChange,
}: AssignmentCategoryFilterProps): ReactElement => {
  const options: ReactElement[] = useMemo(
    () => ASSIGNMENT_CATEGORIES.map((category: AssignmentCategory) => (
      <SelectItem key={category} value={category}>
        {ASSIGNMENT_CATEGORY_LABELS[category]}
      </SelectItem>
    )),
    [],
  );

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Label htmlFor={id} className="text-[13px]">作业类型</Label>
      <Select
        value={value}
        onValueChange={(next: string) => {
          if (next === 'all' || isAssignmentCategory(next)) onChange(next);
        }}
      >
        <SelectTrigger id={id} className="w-[180px] bg-card text-[13px]">
          <SelectValue placeholder="全部类型" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">全部类型</SelectItem>
          {options}
        </SelectContent>
      </Select>
      {value !== 'all' && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange('all')}>
          清除筛选
        </Button>
      )}
    </div>
  );
};

export default AssignmentCategoryFilter;
