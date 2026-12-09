import {
  HttpException,
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 5;
const MAX_TRACKED_ADDRESSES = 10_000;

@Injectable()
export class SignupUploadRateLimitGuard implements CanActivate {
  private readonly windows = new Map<string, { startedAt: number; count: number }>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const address = request.ip ?? request.socket.remoteAddress;
    if (!address) {
      throw new HttpException(
        'Unable to apply signup upload rate limit',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const now = Date.now();
    const current = this.windows.get(address);
    if (!current || now - current.startedAt >= WINDOW_MS) {
      this.pruneExpiredWindows(now);
      if (!current && this.windows.size >= MAX_TRACKED_ADDRESSES) {
        throw new HttpException(
          'Signup upload rate limit is busy',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      this.windows.set(address, { startedAt: now, count: 1 });
      return true;
    }

    if (current.count >= MAX_REQUESTS_PER_WINDOW) {
      throw new HttpException(
        'Too many signup image upload requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    current.count += 1;
    return true;
  }

  private pruneExpiredWindows(now: number): void {
    for (const [address, window] of this.windows) {
      if (now - window.startedAt >= WINDOW_MS) this.windows.delete(address);
    }
  }
}
