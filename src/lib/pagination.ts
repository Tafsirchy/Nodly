export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export function parsePaginationQuery(
  searchParams: URLSearchParams,
  defaultPageSize = 20,
  maxPageSize = 100
): {
  requested: boolean;
  page: number;
  pageSize: number;
  skip: number;
} {
  const hasPage = searchParams.has("page");
  const hasPageSize = searchParams.has("pageSize") || searchParams.has("limit");
  const rawPage = Number(searchParams.get("page") || 1);
  const rawSize = Number(
    searchParams.get("pageSize") || searchParams.get("limit") || defaultPageSize
  );

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawSize) && rawSize >= 1
      ? Math.min(maxPageSize, Math.floor(rawSize))
      : defaultPageSize;

  return {
    requested: hasPage || hasPageSize,
    page,
    pageSize,
    skip: (page - 1) * pageSize,
  };
}

export function buildPaginationMeta(
  total: number,
  page: number,
  pageSize: number
): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    page: safePage,
    pageSize,
    total,
    totalPages,
    hasNext: safePage < totalPages,
    hasPrev: safePage > 1,
  };
}

export function paginateSlice<T>(
  items: T[],
  page: number,
  pageSize: number
): { items: T[]; meta: PaginationMeta } {
  const meta = buildPaginationMeta(items.length, page, pageSize);
  const start = (meta.page - 1) * meta.pageSize;
  return {
    items: items.slice(start, start + meta.pageSize),
    meta,
  };
}
