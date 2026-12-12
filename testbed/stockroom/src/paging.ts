import { config } from './config.ts';

export interface Paging {
  page: number;
  pageSize: number;
}

function toPositiveInt(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined;
  const n = Number.parseInt(value, 10);
  return n > 0 ? n : undefined;
}

export function readPaging(query: Record<string, unknown>): Paging {
  return {
    page: toPositiveInt(query.page) ?? 1,
    pageSize: toPositiveInt(query.pageSize) ?? config.defaultPageSize,
  };
}

export function pageWindow({ page, pageSize }: Paging): { limit: number; offset: number } {
  return { limit: pageSize, offset: page * pageSize };
}
