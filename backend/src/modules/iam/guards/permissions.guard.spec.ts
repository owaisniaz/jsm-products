import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../../auth/access-token.guard.js';
import type { IamFacadeService } from '../iam.facade.js';
import { PermissionsGuard } from './permissions.guard.js';

describe('PermissionsGuard', () => {
  const reflector = {
    get: vi.fn(),
  };
  const iamFacade = {
    getMembershipRolePermissions: vi.fn(),
  };
  const request = {
    user: {
      sub: 'user-id',
      activeCompanyId: 'company-id',
    },
  } as AuthenticatedRequest;
  const context = {
    getHandler: vi.fn(),
    switchToHttp: () => ({ getRequest: () => request }),
  };
  const guard = new PermissionsGuard(
    reflector as never,
    iamFacade as unknown as IamFacadeService,
  );

  beforeEach(() => {
    reflector.get.mockReset().mockReturnValue(['new-module:delete']);
    iamFacade.getMembershipRolePermissions.mockReset().mockResolvedValue({
      accountType: 'STAFF',
      permissions: [],
    });
  });

  it('allows an owner to use newly added permissions without assignment', async () => {
    iamFacade.getMembershipRolePermissions.mockResolvedValue({
      accountType: 'OWNER',
      permissions: ['*'],
    });

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    expect(iamFacade.getMembershipRolePermissions).toHaveBeenCalledWith(
      'user-id',
      'company-id',
    );
  });

  it('continues to reject staff without the required permission', async () => {
    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
