import type {
  AssignmentRecipientListResponse,
  CompletionOverviewDto,
  MarkFilledResponse,
  MyAssignmentListParams,
  MyAssignmentListResponse,
  SaveSubmissionRequest,
  SaveSubmissionResponse,
  SubmissionContextDto,
  SubmissionDetailResponse,
  SubmissionListParams,
  SubmissionListResponse,
} from '@shared/api.interface';
import { requestApi } from '../http';

const pageQuery = (params: SubmissionListParams): URLSearchParams => {
  const query: URLSearchParams = new URLSearchParams();
  query.set('page', String(params.page ?? 1));
  query.set('pageSize', String(params.pageSize ?? 20));
  return query;
};

export const fetchCompletionOverview = (signal?: AbortSignal): Promise<CompletionOverviewDto> =>
  requestApi<CompletionOverviewDto>({
    url: '/api/assignments/completion-overview', method: 'GET', signal,
  });

export const fetchMyAssignments = (
  params: MyAssignmentListParams, signal?: AbortSignal,
): Promise<MyAssignmentListResponse> => {
  const query: URLSearchParams = pageQuery(params);
  if (params.category) query.set('category', params.category);
  if (params.submissionStatus && params.submissionStatus !== 'all') {
    query.set('submissionStatus', params.submissionStatus);
  }
  return requestApi<MyAssignmentListResponse>({
    url: `/api/assignments/my?${query}`, method: 'GET', signal,
  });
};

export const fetchSubmissionContext = (id: string, signal?: AbortSignal): Promise<SubmissionContextDto> =>
  requestApi<SubmissionContextDto>({
    url: `/api/assignments/${id}/submission-context`, method: 'GET', signal,
  });

export const saveSubmission = (
  id: string, payload: SaveSubmissionRequest,
): Promise<SaveSubmissionResponse> =>
  requestApi<SaveSubmissionResponse>({
    url: `/api/assignments/${id}/submission`, method: 'PUT', data: payload,
  });

/** 本人确认已填报：无请求体，服务端幂等，不覆盖历史正文 */
export const markFilled = (id: string): Promise<MarkFilledResponse> =>
  requestApi<MarkFilledResponse>({
    url: `/api/assignments/${id}/filled`, method: 'POST',
  });

export const fetchSubmissions = (
  id: string, params: SubmissionListParams = {}, signal?: AbortSignal,
): Promise<SubmissionListResponse> =>
  requestApi<SubmissionListResponse>({
    url: `/api/assignments/${id}/submissions?${pageQuery(params)}`, method: 'GET', signal,
  });

export const fetchSubmission = (
  id: string, submissionId: string, signal?: AbortSignal,
): Promise<SubmissionDetailResponse> =>
  requestApi<SubmissionDetailResponse>({
    url: `/api/assignments/${id}/submissions/${submissionId}`, method: 'GET', signal,
  });

export const fetchRecipientStatuses = (
  id: string, params: SubmissionListParams = {}, signal?: AbortSignal,
): Promise<AssignmentRecipientListResponse> =>
  requestApi<AssignmentRecipientListResponse>({
    url: `/api/assignments/${id}/recipient-statuses?${pageQuery(params)}`, method: 'GET', signal,
  });
