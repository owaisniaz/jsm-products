import { ForbiddenException } from '@nestjs/common'
import type { ExecutionContext } from '@nestjs/common'
import { SuperAdminGuard } from './super-admin.guard.js'

describe('SuperAdminGuard', () => {
  const guard = new SuperAdminGuard()
  const executionContext = (identityRole: string) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: { identityRole } }),
      }),
    }) as ExecutionContext

  it('allows Super Admins to create organizations', () => {
    expect(guard.canActivate(executionContext('SUPER_ADMIN'))).toBe(true)
  })

  it('rejects delegated Admins and Employees', () => {
    expect(() => guard.canActivate(executionContext('ADMIN'))).toThrow(
      ForbiddenException,
    )
    expect(() => guard.canActivate(executionContext('EMPLOYEE'))).toThrow(
      ForbiddenException,
    )
  })
})
