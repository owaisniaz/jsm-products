import { Types } from 'mongoose';
import { OrganizationFacadeService } from './organization.facade.js';

describe('OrganizationFacadeService company scope ownership', () => {
  const companyModel = {
    findOne: vi.fn(),
  };
  const groupModel = {
    findOne: vi.fn(),
  };
  const service = new OrganizationFacadeService(
    companyModel as never,
    groupModel as never,
  );
  const companyId = new Types.ObjectId().toString();
  const groupId = new Types.ObjectId();
  const ownerId = new Types.ObjectId().toString();

  beforeEach(() => {
    companyModel.findOne.mockReset();
    groupModel.findOne.mockReset();
  });

  it('recognizes the company creator as its owner', async () => {
    companyModel.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        ownerUserId: new Types.ObjectId(ownerId),
        groupId: null,
      }),
    });

    await expect(
      service.isOwnerOfCompanyScope(ownerId, companyId),
    ).resolves.toBe(true);
    expect(groupModel.findOne).not.toHaveBeenCalled();
  });

  it('recognizes a group owner in a company within that group', async () => {
    companyModel.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        ownerUserId: new Types.ObjectId(),
        groupId,
      }),
    });
    groupModel.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ ownerUserId: new Types.ObjectId(ownerId) }),
    });

    await expect(
      service.isOwnerOfCompanyScope(ownerId, companyId),
    ).resolves.toBe(true);
    expect(groupModel.findOne).toHaveBeenCalledWith({
      _id: groupId,
      ownerUserId: new Types.ObjectId(ownerId),
      deletedAt: null,
      isActive: true,
    });
  });

  it('does not grant access to a company owned by another tenant', async () => {
    companyModel.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        ownerUserId: new Types.ObjectId(),
        groupId: null,
      }),
    });

    await expect(
      service.isOwnerOfCompanyScope(ownerId, companyId),
    ).resolves.toBe(false);
  });
});
