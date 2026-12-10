import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

export type EmployeeDocument = HydratedDocument<Employee>;

@Schema({ _id: false })
export class EmployeeCompensation {
  @Prop({ type: Number, default: 0 })
  monthlySalary: number;

  @Prop({ type: Number, default: 0 })
  dailyWageRate: number;

  @Prop({ type: Boolean, default: false })
  overtimeEnabled: boolean;

  @Prop({
    type: String,
    enum: ['FIXED_HOURLY', 'MULTIPLIER'],
    default: 'MULTIPLIER',
  })
  overtimeRateType: 'FIXED_HOURLY' | 'MULTIPLIER';

  @Prop({ type: Number, default: null, min: 0 })
  overtimeRateValue: number | null;
}

export const EmployeeCompensationSchema =
  SchemaFactory.createForClass(EmployeeCompensation);

@Schema({ _id: false })
export class EmployeeLeaveOverrides {
  @Prop({ type: Number, default: null, min: 1, max: 31 })
  workingDaysPerMonth: number | null;

  @Prop({ type: Number, default: null, min: 0 })
  annual: number | null;

  @Prop({ type: Number, default: null, min: 0 })
  casual: number | null;

  @Prop({ type: Number, default: null, min: 0 })
  sick: number | null;
}

export const EmployeeLeaveOverridesSchema =
  SchemaFactory.createForClass(EmployeeLeaveOverrides);

@Schema({ _id: false })
export class EmployeeLeaveBalances {
  @Prop({ type: Number, default: 0 })
  annual: number;

  @Prop({ type: Number, default: 0 })
  casual: number;

  @Prop({ type: Number, default: 0 })
  sick: number;

  @Prop({ type: Number, default: 0 })
  unpaidTaken: number;
}

export const EmployeeLeaveBalancesSchema =
  SchemaFactory.createForClass(EmployeeLeaveBalances);

@Schema({ _id: false })
export class LegacyEmployeeLeaves {
  @Prop({ type: Number })
  annual?: number;

  @Prop({ type: Number })
  paid?: number;

  @Prop({ type: Number })
  bonus?: number;
}

export const LegacyEmployeeLeavesSchema =
  SchemaFactory.createForClass(LegacyEmployeeLeaves);

@Schema({ collection: 'employees', timestamps: true })
export class Employee {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Company', required: true, index: true })
  companyId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  employeeCode: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ type: String, default: null, trim: true, maxlength: 100 })
  department: string | null;

  @Prop({ required: true, trim: true })
  nic: string;

  @Prop({ required: true, trim: true })
  phoneNumber: string;

  @Prop({ type: Date, required: true })
  dateOfBirth: Date;

  @Prop({ type: String, default: '' })
  pictureUrl: string;

  @Prop({ type: Types.ObjectId, ref: 'MediaAsset', default: null })
  pictureAssetId: Types.ObjectId | null;

  @Prop({ type: String, default: 'EMPLOYEE', trim: true })
  designation: string;

  @Prop({ type: Types.ObjectId, ref: 'Employee', default: null, index: true })
  reportingManagerId: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'HrShift', default: null, index: true })
  shiftId: Types.ObjectId | null;

  @Prop({
    type: String,
    enum: ['PROBATION', 'PERMANENT', 'DAILY_WAGE'],
    default: 'PROBATION',
  })
  employmentType: 'PROBATION' | 'PERMANENT' | 'DAILY_WAGE';

  @Prop({ type: Date, required: true })
  joiningDate: Date;

  @Prop({ type: Date, default: null })
  probationEndDate: Date | null;

  @Prop({ type: Date, default: null })
  probationCompletedAt: Date | null;

  @Prop({ type: EmployeeCompensationSchema, default: () => ({}) })
  compensation: EmployeeCompensation;

  @Prop({ type: EmployeeLeaveOverridesSchema, default: () => ({}) })
  policyOverrides: EmployeeLeaveOverrides;

  @Prop({ type: EmployeeLeaveBalancesSchema, default: () => ({}) })
  leaveBalances: EmployeeLeaveBalances;

  @Prop({ type: LegacyEmployeeLeavesSchema, default: undefined })
  leaves?: LegacyEmployeeLeaves;

  @Prop({ type: Date, default: null })
  legacyLeavesReviewedAt: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  legacyLeavesReviewedBy: Types.ObjectId | null;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;
}

export const EmployeeSchema = SchemaFactory.createForClass(Employee);
EmployeeSchema.index({ companyId: 1, userId: 1 }, { unique: true });
EmployeeSchema.index({ companyId: 1, employeeCode: 1 }, { unique: true });
EmployeeSchema.index({ companyId: 1, nic: 1 }, { unique: true });
EmployeeSchema.index({ companyId: 1, isActive: 1, fullName: 1 });
EmployeeSchema.index({ companyId: 1, isActive: 1, department: 1 });
