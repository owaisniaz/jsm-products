import type { PaginationMeta } from '@/shared/lib/pagination/pagination.types'

export const DEFAULT_PAGE_SIZE = 10
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

export function createPaginationMeta(
  page: number,
  limit: number,
  totalRecords: number,
): PaginationMeta {
  const totalPages = Math.ceil(totalRecords / limit)
  return {
    page,
    limit,
    totalRecords,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  }
}
