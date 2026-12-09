import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model } from 'mongoose';
import { Employee, type EmployeeDocument } from './schemas/employee.schema.js';

export interface CreateEmployeeData {
  userId: Types.ObjectId;
  companyId: Types.ObjectId;
  employeeCode: string;
  fullName: string;
  nic: string;
  phoneNumber: string;
  dateOfBirth: Date;
  pictureAssetId?: Types.ObjectId | null;
  designation?: string;
  reportingManagerId?: Types.ObjectId | null;
  employmentType: 'PROBATION' | 'PERMANENT' | 'DAILY_WAGE';
  joiningDate: Date;
  probationEndDate: Date | null;
  compensation: {
    monthlySalary: number;
    dailyWageRate: number;
    overtimeEnabled: boolean;
    overtimeRateType: 'FIXED_HOURLY' | 'MULTIPLIER';
    overtimeRateValue: number | null;
  };
  policyOverrides: {
    workingDaysPerMonth: number | null;
    annual: number | null;
    casual: number | null;
    sick: number | null;
  };
  leaveBalances: {
    annual: number;
    casual: number;
    sick: number;
    unpaidTaken: number;
  };
}

export interface EmployeeUpdateData {
  employeeCode?: string;
  fullName?: string;
  nic?: string;
  phoneNumber?: string;
  dateOfBirth?: Date;
  pictureAssetId?: Types.ObjectId | null;
  designation?: string;
  reportingManagerId?: Types.ObjectId | null;
  employmentType?: 'PROBATION' | 'PERMANENT' | 'DAILY_WAGE';
  joiningDate?: Date;
  probationEndDate?: Date | null;
  compensation?: CreateEmployeeData['compensation'];
  policyOverrides?: CreateEmployeeData['policyOverrides'];
  leaveBalances?: CreateEmployeeData['leaveBalances'];
}

@Injectable()
export class EmployeeRepository {
  constructor(
    @InjectModel(Employee.name) private readonly model: Model<Employee>,
  ) {}

  async create(
    data: CreateEmployeeData,
    session?: ClientSession,
  ): Promise<EmployeeDocument> {
    const [employee] = await this.model.create(
      [data],
      session ? { session } : {},
    );
    return employee;
  }

  findByUserAndCompany(
    userId: string,
    companyId: string,
  ): Promise<EmployeeDocument | null> {
    return this.model.findOne({
      userId: new Types.ObjectId(userId),
      companyId: new Types.ObjectId(companyId),
      isActive: true,
    }).exec();
  }

  findByIdInCompany(
    employeeId: string,
    companyId: string,
  ): Promise<EmployeeDocument | null> {
    return this.model.findOne({
      _id: new Types.ObjectId(employeeId),
      companyId: new Types.ObjectId(companyId),
      isActive: true,
    }).exec();
  }

  listByCompany(companyId: string): Promise<EmployeeDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        isActive: true,
      })
      .sort({ fullName: 1 })
      .exec();
  }

  listByIdsInCompany(
    companyId: string,
    employeeIds: string[],
  ): Promise<EmployeeDocument[]> {
    return this.model
      .find({
        _id: { $in: employeeIds.map((id) => new Types.ObjectId(id)) },
        companyId: new Types.ObjectId(companyId),
        isActive: true,
      })
      .exec();
  }

  updateInCompany(
    employeeId: string,
    companyId: string,
    data: EmployeeUpdateData,
    session?: ClientSession,
  ): Promise<EmployeeDocument | null> {
    return this.model
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(employeeId),
          companyId: new Types.ObjectId(companyId),
          isActive: true,
        },
        { $set: data },
        { new: true, runValidators: true, ...(session ? { session } : {}) },
      )
      .exec();
  }

  findExpiredProbation(
    companyId: string,
    today: Date,
  ): Promise<EmployeeDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        isActive: true,
        employmentType: 'PROBATION',
        probationEndDate: { $lte: today },
      })
      .exec();
  }

  confirmProbation(
    employeeId: string,
    companyId: string,
    annualQuota: number,
    casualQuota: number | null,
    sickQuota: number | null,
    completedAt: Date,
    session?: ClientSession,
  ): Promise<EmployeeDocument | null> {
    const update: Record<string, unknown> = {
      employmentType: 'PERMANENT',
      probationCompletedAt: completedAt,
      'leaveBalances.annual': annualQuota,
    };
    if (casualQuota !== null) update['leaveBalances.casual'] = casualQuota;
    if (sickQuota !== null) update['leaveBalances.sick'] = sickQuota;
    return this.model
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(employeeId),
          companyId: new Types.ObjectId(companyId),
          isActive: true,
          employmentType: 'PROBATION',
        },
        { $set: update },
        { new: true, runValidators: true, ...(session ? { session } : {}) },
      )
      .exec();
  }

  async changeLeaveBalance(
    employeeId: string,
    companyId: string,
    field: 'annual' | 'casual' | 'sick' | 'unpaidTaken',
    amount: number,
    allowNegative: boolean,
    session?: ClientSession,
  ): Promise<boolean> {
    const filter: Record<string, unknown> = {
      _id: new Types.ObjectId(employeeId),
      companyId: new Types.ObjectId(companyId),
      isActive: true,
    };
    if (amount < 0 && !allowNegative) {
      filter[`leaveBalances.${field}`] = { $gte: Math.abs(amount) };
    }
    const result = await this.model
      .updateOne(
        filter,
        { $inc: { [`leaveBalances.${field}`]: amount } },
        session ? { session } : {},
      )
      .exec();
    return result.modifiedCount === 1;
  }

  reviewLegacyLeaveBalances(
    employeeId: string,
    companyId: string,
    reviewedBy: string,
    balances: Pick<CreateEmployeeData['leaveBalances'], 'annual' | 'casual' | 'sick'>,
  ): Promise<EmployeeDocument | null> {
    return this.model
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(employeeId),
          companyId: new Types.ObjectId(companyId),
          isActive: true,
          leaves: { $exists: true },
          legacyLeavesReviewedAt: null,
        },
        {
          $set: {
            'leaveBalances.annual': balances.annual,
            'leaveBalances.casual': balances.casual,
            'leaveBalances.sick': balances.sick,
            legacyLeavesReviewedAt: new Date(),
            legacyLeavesReviewedBy: new Types.ObjectId(reviewedBy),
          },
        },
        { new: true, runValidators: true },
      )
      .exec();
  }

  promote(
    employeeId: string,
    companyId: string,
    designation: string,
    reportingManagerId: string | null,
  ): Promise<EmployeeDocument | null> {
    return this.model.findOneAndUpdate(
      {
        _id: new Types.ObjectId(employeeId),
        companyId: new Types.ObjectId(companyId),
      },
      {
        $set: {
          designation,
          reportingManagerId: reportingManagerId
            ? new Types.ObjectId(reportingManagerId)
            : null,
        },
      },
      { new: true, runValidators: true },
    ).exec();
  }

  deactivateInCompany(
    employeeId: string,
    companyId: string,
  ): Promise<EmployeeDocument | null> {
    return this.model
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(employeeId),
          companyId: new Types.ObjectId(companyId),
          isActive: true,
        },
        { $set: { isActive: false } },
        { new: true, runValidators: true },
      )
      .exec();
  }
}
