export type PaginationSortOrder = 'asc' | 'desc'

export interface PaginationParams {
  page: number
  limit: number
  search?: string
  sortBy?: string
  sortOrder?: PaginationSortOrder
  filters?: Record<string, unknown>
}

export interface PaginationMeta {
  page: number
  limit: number
  totalRecords: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
}
