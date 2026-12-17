import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';

interface ApiErrorBody {
  error?: {
    message?: string;
    fieldErrors?: Record<string, string[]>;
  };
}

const getErrorBody = (error: unknown): ApiErrorBody['error'] => {
  if (typeof error !== 'object' || error === null) return undefined;
  const response = (error as { response?: { data?: unknown } }).response;
  if (!response || typeof response.data !== 'object' || response.data === null) {
    return undefined;
  }
  const data = response.data as ApiErrorBody;
  return data.error;
};

/** 后端错误结构是 { error: { message, fieldErrors } }，取不到再用调用方兜底文案 */
export const readErrorMessage = (error: unknown, fallback: string): string => {
  const body = getErrorBody(error);
  const message = body?.message?.trim();
  if (message) return message;
  const fieldErrors = body?.fieldErrors;
  if (fieldErrors) {
    const first = Object.values(fieldErrors).flat()[0];
    if (first) return first;
  }
  return fallback;
};

interface ApiRequestConfig {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  data?: unknown;
  signal?: AbortSignal;
}

export const requestApi = async <T>(config: ApiRequestConfig): Promise<T> => {
  const response = await axiosForBackend({ timeout: 120_000, ...config });
  if (response.status === 403) {
    throw Object.assign(new Error('没有权限访问这份数据，请联系管理员'), { response });
  }
  return response.data as T;
};
