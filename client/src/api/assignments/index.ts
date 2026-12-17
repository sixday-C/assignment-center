import type {
  AssignmentDetailResponse,
  AssignmentListResponse,
  AssignmentRecordDto,
  CurrentUserDto,
  NotifyChannelStatusDto,
  RosterEntryDto,
  RosterResponse,
  SaveAssignmentRequest,
  SelfTestNotifyRequest,
  SelfTestNotifyResponse,
  VerifyRosterRequest,
  VerifyRosterResponse,
} from '@shared/api.interface';

import { requestApi } from '../http';

export const postSelfTestNotify = async (
  payload: SelfTestNotifyRequest,
): Promise<SelfTestNotifyResponse> => {
  return requestApi<SelfTestNotifyResponse>({
    url: '/api/notify/self-test',
    method: 'POST',
    data: payload,
  });
};

export const postVerifyRoster = async (
  payload: VerifyRosterRequest,
): Promise<VerifyRosterResponse> => {
  return requestApi<VerifyRosterResponse>({
    url: '/api/notify/verify',
    method: 'POST',
    data: payload,
  });
};

export const fetchMe = async (): Promise<CurrentUserDto> => {
  return requestApi<CurrentUserDto>({
    url: '/api/me',
    method: 'GET',
  });
};

export const fetchRoster = async (): Promise<RosterEntryDto[]> => {
  const data = await requestApi<RosterResponse>({
    url: '/api/roster',
    method: 'GET',
  });
  return data.entries;
};

export const fetchAssignments = async (): Promise<AssignmentRecordDto[]> => {
  const rows=new Map<string,AssignmentRecordDto>();
  for(let page=1;;page++){
    const data=await requestApi<AssignmentListResponse>({url:`/api/assignments?page=${page}`,method:'GET'});
    for(const item of data.items)rows.set(item.id,item);
    if(!data.more)return [...rows.values()];
  }
};

export const fetchAssignment = async (
  id: string,
): Promise<AssignmentRecordDto> => {
  const data = await requestApi<AssignmentDetailResponse>({
    url: `/api/assignments/${id}`,
    method: 'GET',
  });
  return data.item;
};

export const createAssignment = async (
  payload: SaveAssignmentRequest,
): Promise<AssignmentRecordDto> => {
  const data = await requestApi<AssignmentDetailResponse>({
    url: '/api/assignments',
    method: 'POST',
    data: payload,
  });
  return data.item;
};

export const updateAssignment = async (
  id: string,
  payload: SaveAssignmentRequest,
): Promise<AssignmentRecordDto> => {
  const data = await requestApi<AssignmentDetailResponse>({
    url: `/api/assignments/${id}`,
    method: 'PUT',
    data: payload,
  });
  return data.item;
};

export const retryNotify = async (
  id: string,
): Promise<AssignmentRecordDto> => {
  const data = await requestApi<AssignmentDetailResponse>({
    url: `/api/assignments/${id}/notify`,
    method: 'POST',
    data: {},
  });
  return data.item;
};

export const fetchNotifyChannel = async (): Promise<NotifyChannelStatusDto> => {
  return requestApi<NotifyChannelStatusDto>({
    url: '/api/notify/channel',
    method: 'GET',
  });
};
