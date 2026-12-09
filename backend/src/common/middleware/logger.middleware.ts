// src/common/middleware/logger.middleware.ts
import { Injectable, Logger } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { sanitizeRequestUrl } from '../utils/sanitize-request-url.js';
import {
  createAuthRefreshTraceId,
  logAuthRefresh,
  setAuthRefreshTraceId,
} from '../utils/auth-refresh-diagnostics.js';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger(LoggerMiddleware.name);

  use(req: Request, res: Response, next: NextFunction) {
    const isRefreshRequest =
      req.method === 'POST' && req.path.endsWith('/auth/refresh');
    const startedAt = Date.now();
    if (isRefreshRequest) {
      const traceId = createAuthRefreshTraceId();
      setAuthRefreshTraceId(req, traceId);
      logAuthRefresh(traceId, '01 - Request received', startedAt);
      res.once('finish', () => {
        logAuthRefresh(
          traceId,
          `29 - Response sent (HTTP ${res.statusCode})`,
          startedAt,
        );
      });
      res.once('close', () => {
        if (!res.writableFinished) {
          logAuthRefresh(
            traceId,
            'Response connection closed before finish',
            startedAt,
          );
        }
      });
    }

    this.logger.log(
      `tttt [${new Date().toISOString()}] ${req.method} ${sanitizeRequestUrl(req.originalUrl)}`,
    );

    next();
  }
}