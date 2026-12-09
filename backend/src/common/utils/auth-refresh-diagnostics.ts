import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';

type RefreshDiagnosticRequest = Request & {
  authRefreshTraceId?: string;
};

const logger = new Logger('AuthRefresh');

export function createAuthRefreshTraceId(): string {
  return randomUUID();
}

export function getAuthRefreshTraceId(request: Request): string | undefined {
  return (request as RefreshDiagnosticRequest).authRefreshTraceId;
}

export function setAuthRefreshTraceId(
  request: Request,
  traceId: string,
): void {
  (request as RefreshDiagnosticRequest).authRefreshTraceId = traceId;
}

export function logAuthRefresh(
  traceId: string,
  message: string,
  startedAt?: number,
): void {
  const elapsed =
    startedAt === undefined ? '' : ` +${Date.now() - startedAt}ms`;
  logger.log(
    `[AUTH-REFRESH][${traceId}] ${new Date().toISOString()}${elapsed} ${message}`,
  );
}
