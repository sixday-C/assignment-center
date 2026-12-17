import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '@client/src/api/submissions';
import type {
  MarkFilledResponse, MyAssignmentListParams, SaveSubmissionRequest,
  SaveSubmissionResponse, SubmissionListParams,
} from '@shared/api.interface';

export const COMPLETION_QUERY_KEY = ['completion-overview'] as const;
export const MY_ASSIGNMENTS_QUERY_KEY = ['my-assignments'] as const;
export const SUBMISSION_QUERY_KEY = ['submissions'] as const;
export const RECIPIENT_QUERY_KEY = ['recipient-statuses'] as const;

export const useCompletionOverview = () => useQuery({
  queryKey: COMPLETION_QUERY_KEY,
  queryFn: ({ signal }: { signal: AbortSignal }) => api.fetchCompletionOverview(signal),
  refetchInterval: 30_000, refetchOnWindowFocus: true,
});

export const useMyAssignments = (params: MyAssignmentListParams) => useQuery({
  queryKey: [...MY_ASSIGNMENTS_QUERY_KEY, params],
  queryFn: ({ signal }: { signal: AbortSignal }) => api.fetchMyAssignments(params, signal),
  refetchInterval: 30_000, refetchOnWindowFocus: true,
});

export const useSubmissionContext = (id: string) => useQuery({
  queryKey: [...SUBMISSION_QUERY_KEY, id, 'context'],
  queryFn: ({ signal }: { signal: AbortSignal }) => api.fetchSubmissionContext(id, signal),
  enabled: Boolean(id),
  refetchInterval: 30_000, refetchOnWindowFocus: true,
});

export const useSubmissionList = (
  id: string, params: SubmissionListParams = {}, enabled: boolean = true,
) => useQuery({
  queryKey: [...SUBMISSION_QUERY_KEY, id, 'list', params],
  queryFn: ({ signal }: { signal: AbortSignal }) => api.fetchSubmissions(id, params, signal),
  enabled: Boolean(id) && enabled,
  refetchInterval: 30_000, refetchOnWindowFocus: true,
});

export const useSubmissionDetail = (id: string, submissionId: string | null) => useQuery({
  queryKey: [...SUBMISSION_QUERY_KEY, id, 'detail', submissionId],
  queryFn: ({ signal }: { signal: AbortSignal }) => api.fetchSubmission(id, submissionId ?? '', signal),
  enabled: Boolean(id && submissionId),
});

export const useRecipientStatuses = (id: string, params: SubmissionListParams = {}) => useQuery({
  queryKey: [...RECIPIENT_QUERY_KEY, id, params],
  queryFn: ({ signal }: { signal: AbortSignal }) => api.fetchRecipientStatuses(id, params, signal),
  enabled: Boolean(id),
  refetchInterval: 30_000, refetchOnWindowFocus: true,
});

export const useMarkFilled = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation<MarkFilledResponse, Error, void>({
    mutationFn: () => api.markFilled(id),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['assignments'] }),
        queryClient.invalidateQueries({ queryKey: MY_ASSIGNMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: COMPLETION_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: SUBMISSION_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: RECIPIENT_QUERY_KEY }),
      ]);
    },
  });
};

export const useSaveSubmission = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation<SaveSubmissionResponse, Error, SaveSubmissionRequest>({
    mutationFn: (payload: SaveSubmissionRequest) => api.saveSubmission(id, payload),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['assignments'] }),
        queryClient.invalidateQueries({ queryKey: MY_ASSIGNMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: COMPLETION_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: SUBMISSION_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: RECIPIENT_QUERY_KEY }),
      ]);
    },
  });
};
