import type { SubmissionListParams } from '@shared/api.interface';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export interface Paging {
  page: number;
  pageSize: number;
  offset: number;
}

/** 分页默认 page=1 / pageSize=20，pageSize 上限 50，索引从 1 开始 */
export const normalizePaging = (params: SubmissionListParams): Paging => {
  const rawPage = Number(params.page ?? 1);
  const rawPageSize = Number(params.pageSize ?? DEFAULT_PAGE_SIZE);
  const page =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.trunc(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(Math.trunc(rawPageSize), MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;
  return { page, pageSize, offset: (page - 1) * pageSize };
};
