import { IdentityContextService } from './identity-context.service.js'

describe('IdentityContextService', () => {
  const iamFacade = {
    getMembershipRolePermissions: vi.fn(),
  }
  const organizationFacade = {
    hasOwnedActiveCompany: vi.fn(),
    hasOwnedActiveGroup: vi.fn(),
    hasOwnedActiveOrganization: vi.fn(),
    isOwnerOfCompanyScope: vi.fn(),
    findOwnedActiveCompany: vi.fn(),
    findOwnedActiveGroup: vi.fn(),
    findActiveCompany: vi.fn(),
  }
  const hrService = {
    getDesignation: vi.fn(),
  }
  const service = new IdentityContextService(
    iamFacade as never,
    organizationFacade as never,
    hrService as never,
  )

  beforeEach(() => {
    iamFacade.getMembershipRolePermissions.mockReset().mockResolvedValue({
      accountType: 'STAFF',
      permissions: [],
    })
    organizationFacade.hasOwnedActiveCompany.mockReset().mockResolvedValue(false)
    organizationFacade.hasOwnedActiveGroup.mockReset().mockResolvedValue(false)
    organizationFacade.hasOwnedActiveOrganization.mockReset().mockResolvedValue(false)
    organizationFacade.isOwnerOfCompanyScope.mockReset().mockResolvedValue(false)
    organizationFacade.findOwnedActiveCompany.mockReset().mockResolvedValue({
      id: 'company-id',
      name: 'Acme',
      groupId: null,
    })
    organizationFacade.findOwnedActiveGroup.mockReset().mockResolvedValue(null)
    organizationFacade.findActiveCompany.mockReset().mockResolvedValue({
      id: 'company-id',
      name: 'Acme',
      groupId: null,
    })
    hrService.getDesignation.mockReset().mockResolvedValue(null)
  })

  it('resolves a new founder without memberships as an unconfigured Super Admin', async () => {
    await expect(service.resolve({ id: 'user-id', memberships: [] } as never)).resolves.toMatchObject({
      identityRole: 'SUPER_ADMIN',
      activeCompanyId: null,
      hasCompletedCompanySetup: false,
      permissions: ['*'],
    })
  })

  it('recognizes an owner membership without a company as Super Admin but not configured', async () => {
    await expect(
      service.resolve({
        id: 'user-id',
        memberships: [{ accountType: 'OWNER', companyId: null, roles: [] }],
      } as never),
    ).resolves.toMatchObject({
      identityRole: 'SUPER_ADMIN',
      hasCompletedCompanySetup: false,
    })
  })

  it('keeps a founder with only a group in company setup', async () => {
    organizationFacade.hasOwnedActiveGroup.mockResolvedValue(true)

    await expect(
      service.resolve({ id: 'user-id', memberships: [] } as never),
    ).resolves.toMatchObject({
      identityRole: 'SUPER_ADMIN',
      hasCompletedCompanySetup: false,
    })
    expect(organizationFacade.hasOwnedActiveCompany).toHaveBeenCalledWith('user-id')
  })

  it('resolves a role-bearing company membership as Admin', async () => {
    iamFacade.getMembershipRolePermissions.mockResolvedValue({
      accountType: 'STAFF',
      permissions: ['employee:read'],
    })
    await expect(
      service.resolve(
        {
          id: 'user-id',
          memberships: [{
            accountType: 'STAFF',
            companyId: 'company-id',
            roles: ['role-id'],
          }],
        } as never,
        'company-id',
      ),
    ).resolves.toMatchObject({
      identityRole: 'ADMIN',
      activeCompanyId: 'company-id',
      hasCompletedCompanySetup: true,
      permissions: ['employee:read'],
    })
  })

  it('resolves a Manager designation as Admin without assigned roles', async () => {
    hrService.getDesignation.mockResolvedValue('MANAGER')
    await expect(
      service.resolve(
        {
          id: 'user-id',
          memberships: [{
            accountType: 'STAFF',
            companyId: 'company-id',
            roles: [],
          }],
        } as never,
        'company-id',
      ),
    ).resolves.toMatchObject({
      identityRole: 'ADMIN',
      activeCompanyId: 'company-id',
      hasCompletedCompanySetup: true,
    })
  })

  it('resolves a standard company membership as Employee', async () => {
    await expect(
      service.resolve(
        {
          id: 'user-id',
          memberships: [{
            accountType: 'STAFF',
            companyId: 'company-id',
            roles: [],
          }],
        } as never,
        'company-id',
      ),
    ).resolves.toMatchObject({
      identityRole: 'EMPLOYEE',
      activeCompanyId: 'company-id',
      hasCompletedCompanySetup: true,
      permissions: [],
    })
  })

  it('grants owner access to a created company without changing other memberships', async () => {
    organizationFacade.isOwnerOfCompanyScope.mockResolvedValue(true)

    await expect(
      service.resolve(
        {
          id: 'user-id',
          memberships: [{
            accountType: 'STAFF',
            companyId: 'other-company-id',
            roles: [],
          }],
        } as never,
        'company-id',
      ),
    ).resolves.toMatchObject({
      identityRole: 'SUPER_ADMIN',
      activeCompanyId: 'company-id',
      permissions: ['*'],
      accountType: 'OWNER',
    })
  })

  it('keeps an owner assigned to another company at the active staff scope', async () => {
    organizationFacade.hasOwnedActiveOrganization.mockResolvedValue(true)
    iamFacade.getMembershipRolePermissions.mockResolvedValue({
      accountType: 'STAFF',
      permissions: ['attendance:read'],
    })

    await expect(
      service.resolve(
        {
          id: 'user-id',
          memberships: [{
            accountType: 'STAFF',
            companyId: 'company-id',
            roles: ['role-id'],
          }],
        } as never,
        'company-id',
      ),
    ).resolves.toMatchObject({
      identityRole: 'ADMIN',
      activeCompanyId: 'company-id',
      permissions: ['attendance:read'],
      accountType: 'STAFF',
    })
    expect(organizationFacade.isOwnerOfCompanyScope).toHaveBeenCalledWith(
      'user-id',
      'company-id',
    )
  })

  it('grants full access to a group owner within the selected group scope', async () => {
    organizationFacade.findOwnedActiveGroup.mockResolvedValue({
      id: 'group-id',
      name: 'Group',
    })

    await expect(
      service.resolve(
        {
          id: 'user-id',
          memberships: [{
            accountType: 'STAFF',
            companyId: 'other-company-id',
            roles: [],
          }],
        } as never,
        null,
        'group-id',
      ),
    ).resolves.toMatchObject({
      identityRole: 'SUPER_ADMIN',
      activeGroupId: 'group-id',
      permissions: ['*'],
      accountType: 'OWNER',
    })
  })
})
