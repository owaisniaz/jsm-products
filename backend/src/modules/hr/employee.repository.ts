import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model, PipelineStage } from 'mongoose';
import { Employee, type EmployeeDocument } from './schemas/employee.schema.js';
import type { EmployeeListQuerySchema } from './hr.schemas.js';

type EmployeeListQuery = typeof EmployeeListQuerySchema._output;

export interface EmployeeListRow {
  id: string;
  userId: string;
  email: string | null;
  employeeCode: string;
  fullName: string;
  department: string | null;
  nic: string;
  phoneNumber: string;
  dateOfBirth: Date;
  pictureUrl: string;
  designation: string;
  reportingManagerId: string | null;
  reportingManagerName: string | null;
  shift: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    breakDurationMinutes: number;
    workingDays: number[];
    gracePeriodMinutes: number;
    isActive: boolean;
  } | null;
  employmentType: Employee['employmentType'];
  joiningDate: Date;
  probationEndDate: Date | null;
  compensation: Employee['compensation'];
  policyOverrides: Employee['policyOverrides'];
  leaveBalances: Employee['leaveBalances'];
  leaves?: Employee['leaves'];
  legacyLeavesReviewedAt: Date | null;
  isActive: boolean;
}

export interface EmployeeOption {
  id: string;
  fullName: string;
  employeeCode: string;
}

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
  department?: string | null;
  shiftId?: Types.ObjectId | null;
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
  department?: string | null;
  shiftId?: Types.ObjectId | null;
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

  listOptionsByCompany(companyId: string): Promise<EmployeeOption[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        isActive: true,
      })
      .select({ _id: 1, fullName: 1, employeeCode: 1 })
      .sort({ fullName: 1 })
      .lean()
      .exec()
      .then((employees) =>
        employees.map((employee) => ({
          id: employee._id.toString(),
          fullName: employee.fullName,
          employeeCode: employee.employeeCode,
        })),
      );
  }

  async listByCompanyPage(
    companyId: string,
    query: EmployeeListQuery,
  ): Promise<{ data: EmployeeListRow[]; totalRecords: number }> {
    const filters = query.filters;
    const statuses = filters.status
      ? Array.isArray(filters.status)
        ? filters.status
        : [filters.status]
      : ['active'];
    const statusMatch =
      statuses.includes('all') ||
      (statuses.includes('active') && statuses.includes('inactive'))
        ? {}
        : statuses.includes('inactive')
          ? { isActive: false }
          : { isActive: true };
    const employmentTypes = filters.employmentType
      ? Array.isArray(filters.employmentType)
        ? filters.employmentType
        : [filters.employmentType]
      : [];
    const shiftIds = filters.shiftId
      ? Array.isArray(filters.shiftId)
        ? filters.shiftId
        : [filters.shiftId]
      : [];
    const match: Record<string, unknown> = {
      companyId: new Types.ObjectId(companyId),
      ...statusMatch,
      ...(employmentTypes.length
        ? {
            employmentType:
              employmentTypes.length === 1
                ? employmentTypes[0]
                : { $in: employmentTypes },
          }
        : {}),
      ...(shiftIds.length
        ? {
            shiftId:
              shiftIds.length === 1
                ? new Types.ObjectId(shiftIds[0])
                : { $in: shiftIds.map((id) => new Types.ObjectId(id)) },
          }
        : {}),
      ...(filters.department
        ? { department: new RegExp(this.escapeRegex(filters.department), 'i') }
        : {}),
    };
    const pipeline: PipelineStage[] = [{ $match: match }];

    pipeline.push(
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
    );

    if (query.search) {
      const search = new RegExp(this.escapeRegex(query.search), 'i');
      pipeline.push({
        $match: {
          $or: [
            { fullName: search },
            { employeeCode: search },
            { nic: search },
            { phoneNumber: search },
            { department: search },
            { designation: search },
            { 'user.email': search },
          ],
        },
      });
    }

    const sortField =
      query.sortBy === 'email' ? 'user.email' : query.sortBy;
    const direction = query.sortOrder === 'asc' ? 1 : -1;
    pipeline.push({
      $facet: {
        data: [
          { $sort: { [sortField]: direction, _id: 1 } },
          { $skip: (query.page - 1) * query.limit },
          { $limit: query.limit },
          {
            $lookup: {
              from: 'employees',
              localField: 'reportingManagerId',
              foreignField: '_id',
              as: 'manager',
            },
          },
          {
            $unwind: {
              path: '$manager',
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $lookup: {
              from: 'hr_shifts',
              localField: 'shiftId',
              foreignField: '_id',
              as: 'shift',
            },
          },
          { $unwind: { path: '$shift', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              id: { $toString: '$_id' },
              userId: { $toString: '$userId' },
              email: { $ifNull: ['$user.email', null] },
              employeeCode: 1,
              fullName: 1,
              department: { $ifNull: ['$department', null] },
              nic: 1,
              phoneNumber: 1,
              dateOfBirth: 1,
              pictureUrl: 1,
              designation: 1,
              reportingManagerId: {
                $cond: [
                  { $ifNull: ['$manager._id', false] },
                  { $toString: '$manager._id' },
                  null,
                ],
              },
              reportingManagerName: { $ifNull: ['$manager.fullName', null] },
              shift: {
                $cond: [
                  { $ifNull: ['$shift._id', false] },
                  {
                    id: { $toString: '$shift._id' },
                    name: '$shift.name',
                    startTime: '$shift.startTime',
                    endTime: '$shift.endTime',
                    breakDurationMinutes: '$shift.breakDurationMinutes',
                    workingDays: '$shift.workingDays',
                    gracePeriodMinutes: '$shift.gracePeriodMinutes',
                    isActive: '$shift.isActive',
                  },
                  null,
                ],
              },
              employmentType: 1,
              joiningDate: 1,
              probationEndDate: 1,
              compensation: 1,
              policyOverrides: 1,
              leaveBalances: 1,
              leaves: 1,
              legacyLeavesReviewedAt: 1,
              isActive: 1,
            },
          },
        ],
        meta: [{ $count: 'totalRecords' }],
      },
    });

    const [result] = await this.model
      .aggregate<{
        data: EmployeeListRow[];
        meta: { totalRecords: number }[];
      }>(pipeline)
      .exec();
    return {
      data: result?.data ?? [],
      totalRecords: result?.meta[0]?.totalRecords ?? 0,
    };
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
    session?: ClientSession,
  ): Promise<EmployeeDocument | null> {
    return this.model
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(employeeId),
          companyId: new Types.ObjectId(companyId),
          isActive: true,
        },
        { $set: { isActive: false } },
        {
          new: true,
          runValidators: true,
          ...(session ? { session } : {}),
        },
      )
      .exec();
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
