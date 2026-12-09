import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

export type CompanyHrPolicyDocument = HydratedDocument<CompanyHrPolicy>;

@Schema({ _id: false })
export class LeaveQuotas {
  @Prop({ type: Number, default: 14, min: 0 })
  annual: number;

  @Prop({ type: Number, default: 10, min: 0 })
  casual: number;

  @Prop({ type: Number, default: 8, min: 0 })
  sick: number;
}

export const LeaveQuotasSchema = SchemaFactory.createForClass(LeaveQuotas);

@Schema({ _id: false })
export class HrScheduleOverride {
  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: Date, required: true })
  startDate: Date;

  @Prop({ type: Date, required: true })
  endDate: Date;

  @Prop({ type: Number, required: true, min: 1, max: 24 })
  standardShiftHours: number;

  @Prop({ type: Number, required: true, min: 0 })
  overtimeMultiplier: number;
}

export const HrScheduleOverrideSchema =
  SchemaFactory.createForClass(HrScheduleOverride);

@Schema({ _id: false })
export class PublicHoliday {
  @Prop({ type: Date, required: true })
  date: Date;

  @Prop({ type: String, required: true, trim: true })
  name: string;
}

export const PublicHolidaySchema = SchemaFactory.createForClass(PublicHoliday);

@Schema({ collection: 'company_hr_policies', timestamps: true })
export class CompanyHrPolicy {
  @Prop({
    type: Types.ObjectId,
    ref: 'Company',
    required: true,
    unique: true,
    index: true,
  })
  companyId: Types.ObjectId;

  @Prop({ type: Number, default: 26, min: 1, max: 31 })
  workingDaysPerMonth: number;

  @Prop({ type: Number, default: 8, min: 1, max: 24 })
  standardShiftHours: number;

  @Prop({ type: Number, default: 90, min: 0, max: 365 })
  defaultProbationDays: number;

  @Prop({ type: Boolean, default: true })
  allowCasualLeaveInProbation: boolean;

  @Prop({ type: Boolean, default: true })
  allowSickLeaveInProbation: boolean;

  @Prop({ type: LeaveQuotasSchema, default: () => ({}) })
  defaultQuotas: LeaveQuotas;

  @Prop({ type: Number, default: 1.5, min: 0 })
  defaultOvertimeMultiplier: number;

  @Prop({ type: Boolean, default: false })
  allowNegativeLeaveBalance: boolean;

  @Prop({ type: Boolean, default: false })
  applySandwichRule: boolean;

  @Prop({ type: Number, default: 15, min: 0 })
  graceLateMinutes: number;

  @Prop({ type: [Number], default: [5, 6] })
  weeklyOffDays: number[];

  @Prop({ type: [HrScheduleOverrideSchema], default: [] })
  scheduleOverrides: HrScheduleOverride[];

  @Prop({ type: [PublicHolidaySchema], default: [] })
  publicHolidays: PublicHoliday[];
}

export const CompanyHrPolicySchema =
  SchemaFactory.createForClass(CompanyHrPolicy);
CompanyHrPolicySchema.index({ companyId: 1 }, { unique: true });
