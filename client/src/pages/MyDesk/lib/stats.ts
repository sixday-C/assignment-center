import { useMemo } from 'react';

import { useMyAssignments } from '@client/src/pages/submission/lib/queries';
import type {
  AssignmentCategory,
  MyAssignmentListParams,
} from '@shared/api.interface';

export interface MyDeskCounts {
  /** 按当前作业类型筛选后的本人应填作业总数 */
  total: number;
  submitted: number;
  pending: number;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  retry: () => void;
}

const buildCountParams = (
  category: AssignmentCategory | undefined,
  submissionStatus: 'pending' | 'submitted',
): MyAssignmentListParams => ({
  page: 1,
  pageSize: 1,
  category,
  submissionStatus,
});

/** 本人作业的提交统计：只取分页头部的 total，不拉全量列表 */
export const useMyDeskCounts = (
  category: AssignmentCategory | 'all',
): MyDeskCounts => {
  const categoryFilter: AssignmentCategory | undefined =
    category === 'all' ? undefined : category;

  const pendingParams: MyAssignmentListParams = useMemo(
    () => buildCountParams(categoryFilter, 'pending'),
    [categoryFilter],
  );
  const submittedParams: MyAssignmentListParams = useMemo(
    () => buildCountParams(categoryFilter, 'submitted'),
    [categoryFilter],
  );

  const pendingQuery = useMyAssignments(pendingParams);
  const submittedQuery = useMyAssignments(submittedParams);

  const pending: number = pendingQuery.data?.total ?? 0;
  const submitted: number = submittedQuery.data?.total ?? 0;

  return {
    total: pending + submitted,
    submitted,
    pending,
    isLoading: pendingQuery.isLoading || submittedQuery.isLoading,
    isError: pendingQuery.isError || submittedQuery.isError,
    error: pendingQuery.error ?? submittedQuery.error,
    retry: () => {
      void pendingQuery.refetch();
      void submittedQuery.refetch();
    },
  };
};
