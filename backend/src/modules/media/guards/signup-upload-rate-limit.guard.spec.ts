import { HttpException, type ExecutionContext } from '@nestjs/common';
import { SignupUploadRateLimitGuard } from './signup-upload-rate-limit.guard.js';

describe('SignupUploadRateLimitGuard', () => {
  it('limits each address to five signup upload requests per minute', () => {
    const guard = new SignupUploadRateLimitGuard();
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ ip: '192.0.2.10' }),
      }),
    } as ExecutionContext;

    for (let requestNumber = 0; requestNumber < 5; requestNumber += 1) {
      expect(guard.canActivate(context)).toBe(true);
    }

    try {
      guard.canActivate(context);
      throw new Error('Expected the rate limit to reject the sixth request');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
    }
  });
});
