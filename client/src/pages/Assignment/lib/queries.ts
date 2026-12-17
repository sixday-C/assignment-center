import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { assignments } from '@client/src/api';
import type {
  AssignmentRecordDto,
  CurrentUserDto,
  NotifyChannelStatusDto,
  RosterEntryDto,
  SaveAssignmentRequest,
  SelfTestNotifyRequest,
  SelfTestNotifyResponse,
  VerifyRosterRequest,
  VerifyRosterResponse,
} from '@shared/api.interface';

export const ROSTER_QUERY_KEY = ['roster'] as const;
export const ASSIGNMENTS_QUERY_KEY = ['assignments'] as const;
export const ME_QUERY_KEY = ['me'] as const;

export const useMe = () =>
  useQuery<CurrentUserDto>({
    queryKey: ME_QUERY_KEY,
    queryFn: assignments.fetchMe,
    staleTime: 5 * 60_000,
  });

export const useRoster = () =>
  useQuery<RosterEntryDto[]>({
    queryKey: ROSTER_QUERY_KEY,
    queryFn: assignments.fetchRoster,
    staleTime: 60_000,
  });

export const useAssignmentList = () =>
  useQuery<AssignmentRecordDto[]>({
    queryKey: ASSIGNMENTS_QUERY_KEY,
    queryFn: assignments.fetchAssignments,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

export const useAssignmentDetail = (id: string | null) =>
  useQuery<AssignmentRecordDto>({
    queryKey: ['assignments', id],
    queryFn: () => assignments.fetchAssignment(id ?? ''),
    enabled: Boolean(id),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

export const NOTIFY_CHANNEL_QUERY_KEY = ['notify-channel'] as const;

export const useNotifyChannel = () =>
  useQuery<NotifyChannelStatusDto>({
    queryKey: NOTIFY_CHANNEL_QUERY_KEY,
    queryFn: assignments.fetchNotifyChannel,
    staleTime: 30_000,
    retry: false,
  });

export const useSelfTestNotify = () =>
  useMutation<SelfTestNotifyResponse, Error, SelfTestNotifyRequest>({
    mutationFn: (payload: SelfTestNotifyRequest) =>
      assignments.postSelfTestNotify(payload),
    retry: false,
  });

export const useVerifyRoster = () =>
  useMutation<VerifyRosterResponse, Error, VerifyRosterRequest>({
    mutationFn: (payload: VerifyRosterRequest) =>
      assignments.postVerifyRoster(payload),
    retry: false,
  });

export const useRetryNotify = () => {
  const queryClient = useQueryClient();

  return useMutation<AssignmentRecordDto, Error, string>({
    mutationFn: (id: string) => assignments.retryNotify(id),
    retry: false,
    onSuccess: (record: AssignmentRecordDto) => {
      queryClient.setQueryData(['assignments', record.id], record);
      void queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_QUERY_KEY });
    },
  });
};

interface SaveVariables {
  id: string | null;
  payload: SaveAssignmentRequest;
}

export const useSaveAssignment = () => {
  const queryClient = useQueryClient();

  return useMutation<AssignmentRecordDto, Error, SaveVariables>({
    mutationFn: ({ id, payload }: SaveVariables) =>
      id
        ? assignments.updateAssignment(id, payload)
        : assignments.createAssignment(payload),
    retry: false,
    onSuccess: (record: AssignmentRecordDto) => {
      queryClient.setQueryData(['assignments', record.id], record);
      void queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_QUERY_KEY });
    },
  });
};
