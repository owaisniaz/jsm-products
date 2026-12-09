import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { Company, type CompanyEntity } from '../../companies/company.schema.js';
import { Group, type GroupEntity } from '../../groups/group.schema.js';

@Injectable()
export class OrganizationFacadeService {
  constructor(
    @InjectModel(Company.name) private readonly companyModel: Model<Company>,
    @InjectModel(Group.name) private readonly groupModel: Model<Group>,
  ) {}

  findCompanyByCode(companyCode: string): Promise<CompanyEntity | null> {
    return this.companyModel.findOne({
      companyCode: companyCode.trim().toUpperCase(),
      isActive: true,
      deletedAt: null,
    }).exec();
  }

  findCompanyForTenant(companyId: string): Promise<CompanyEntity | null> {
    if (!Types.ObjectId.isValid(companyId)) return Promise.resolve(null);
    return this.companyModel.findById(companyId).exec();
  }

  findGroup(groupId: string): Promise<GroupEntity | null> {
    if (!Types.ObjectId.isValid(groupId)) return Promise.resolve(null);
    return this.groupModel.findOne({
      _id: new Types.ObjectId(groupId),
      deletedAt: null,
      isActive: true,
    }).exec();
  }

  findActiveCompany(companyId: string): Promise<CompanyEntity | null> {
    if (!Types.ObjectId.isValid(companyId)) return Promise.resolve(null);
    return this.companyModel.findOne({
      _id: new Types.ObjectId(companyId),
      deletedAt: null,
      isActive: true,
    }).exec();
  }

  async isOwnerOfCompanyScope(
    ownerUserId: string,
    companyId: string,
  ): Promise<boolean> {
    const company = await this.findActiveCompany(companyId);
    if (!company) return false;
    if (company.ownerUserId.toString() === ownerUserId) return true;
    if (!company.groupId) return false;
    return Boolean(
      await this.findOwnedActiveGroup(ownerUserId, company.groupId.toString()),
    );
  }

  findOwnedActiveGroup(
    ownerUserId: string,
    groupId: string,
  ): Promise<GroupEntity | null> {
    if (!Types.ObjectId.isValid(ownerUserId) || !Types.ObjectId.isValid(groupId)) {
      return Promise.resolve(null);
    }
    return this.groupModel.findOne({
      _id: new Types.ObjectId(groupId),
      ownerUserId: new Types.ObjectId(ownerUserId),
      deletedAt: null,
      isActive: true,
    }).exec();
  }

  findOwnedActiveCompany(
    ownerUserId: string,
    companyId: string,
  ): Promise<CompanyEntity | null> {
    if (!Types.ObjectId.isValid(ownerUserId) || !Types.ObjectId.isValid(companyId)) {
      return Promise.resolve(null);
    }
    return this.companyModel.findOne({
      _id: new Types.ObjectId(companyId),
      ownerUserId: new Types.ObjectId(ownerUserId),
      deletedAt: null,
      isActive: true,
    }).exec();
  }

  listOwnedActiveGroups(ownerUserId: string): Promise<GroupEntity[]> {
    if (!Types.ObjectId.isValid(ownerUserId)) return Promise.resolve([]);
    return this.groupModel.find({
      ownerUserId: new Types.ObjectId(ownerUserId),
      deletedAt: null,
      isActive: true,
    }).sort({ name: 1 }).exec();
  }

  listOwnedActiveCompanies(ownerUserId: string): Promise<CompanyEntity[]> {
    if (!Types.ObjectId.isValid(ownerUserId)) return Promise.resolve([]);
    return this.companyModel.find({
      ownerUserId: new Types.ObjectId(ownerUserId),
      deletedAt: null,
      isActive: true,
    }).sort({ name: 1 }).exec();
  }

  async hasOwnedActiveCompany(ownerUserId: string): Promise<boolean> {
    if (!Types.ObjectId.isValid(ownerUserId)) return false;
    return (
      (await this.companyModel
        .exists({
          ownerUserId: new Types.ObjectId(ownerUserId),
          isActive: true,
          deletedAt: null,
        })
        .exec()) !== null
    );
  }

  async hasOwnedActiveGroup(ownerUserId: string): Promise<boolean> {
    if (!Types.ObjectId.isValid(ownerUserId)) return false;
    return (
      (await this.groupModel
        .exists({
          ownerUserId: new Types.ObjectId(ownerUserId),
          isActive: true,
          deletedAt: null,
        })
        .exec()) !== null
    );
  }

  async hasOwnedActiveOrganization(ownerUserId: string): Promise<boolean> {
    const [hasCompany, hasGroup] = await Promise.all([
      this.hasOwnedActiveCompany(ownerUserId),
      this.hasOwnedActiveGroup(ownerUserId),
    ]);
    return hasCompany || hasGroup;
  }
}
