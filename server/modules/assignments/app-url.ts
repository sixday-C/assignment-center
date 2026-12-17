const DEFAULT_BASE_PATH = '/';

/**
 * 平台应用前缀：与前端 BrowserRouter 的 basename 同源（CLIENT_BASE_PATH），
 * 保证通知里的站内填写链接在预览与线上都带正确前缀。
 */
export const normalizeBasePath = (value: string | undefined): string => {
  const raw = (value ?? '').trim();
  if (!raw) return DEFAULT_BASE_PATH;
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
};

const trimTrailingSlashes = (value: string): string =>
  value.replace(/\/+$/u, '');

/** 站内填写页链接：请求来源 + 平台应用前缀 + /assignments/:id/submit */
export const buildSubmissionUrl = (
  origin: string,
  assignmentId: string,
): string => {
  const base = trimTrailingSlashes(origin.trim());
  const basePath = normalizeBasePath(process.env.CLIENT_BASE_PATH);
  return `${base}${basePath}assignments/${assignmentId}/submit`;
};
