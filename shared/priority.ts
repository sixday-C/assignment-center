import type { AssignmentPriority } from './api.interface';

export function recommendedPriority(due: string | Date | null, now = Date.now()): AssignmentPriority {
  if (!due) return 'low';
  const remaining = new Date(due).getTime() - now;
  return remaining <= 48 * 3600000 ? 'high' : remaining <= 7 * 86400000 ? 'medium' : 'low';
}
