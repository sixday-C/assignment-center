import type { ReactElement } from 'react';

import { Badge } from '@client/src/components/ui/badge';
import {
  ASSIGNMENT_CATEGORY_LABELS,
  type AssignmentCategory,
} from '@shared/api.interface';

interface AssignmentCategoryBadgeProps {
  category: AssignmentCategory;
}

const AssignmentCategoryBadge = ({
  category,
}: AssignmentCategoryBadgeProps): ReactElement => (
  <Badge
    variant="outline"
    className="assignment-category-badge text-[11px] font-normal"
    data-assignment-category={category}
  >
    {ASSIGNMENT_CATEGORY_LABELS[category]}
  </Badge>
);

export default AssignmentCategoryBadge;
