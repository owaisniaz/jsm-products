import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

export type PayslipDocument = HydratedDocument<Payslip>;

@Schema({ collection: 'payslips', timestamps: true })
export class Payslip {
  @Prop({ type: Types.ObjectId, ref: 'Company', required: true, index: true })
  companyId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Employee', required: true, index: true })
  employeeId: Types.ObjectId;

  @Prop({ type: String, required: true })
  employeeCode: string;

  @Prop({ type: String, required: true })
  employeeName: string;

  @Prop({ type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ })
  month: string;

  @Prop({ type: Date, required: true })
  periodStart: Date;

  @Prop({ type: Date, required: true })
  periodEnd: Date;

  @Prop({ type: Number, required: true, min: 0 })
  calendarDays: number;

  @Prop({ type: Number, required: true, min: 0 })
  basePay: number;

  @Prop({ type: Number, required: true, min: 0 })
  overtimeHours: number;

  @Prop({ type: Number, required: true, min: 0 })
  overtimePay: number;

  @Prop({ type: Number, required: true, min: 0 })
  unpaidAbsenceDays: number;

  @Prop({ type: Number, required: true, min: 0 })
  unpaidLeaveDays: number;

  @Prop({ type: Number, required: true, min: 0 })
  deductions: number;

  @Prop({ type: Number, required: true, min: 0 })
  grossPay: number;

  @Prop({ type: Number, required: true, min: 0 })
  netPay: number;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  generatedBy: Types.ObjectId;

  @Prop({ type: Date, required: true, default: Date.now })
  generatedAt: Date;
}

export const PayslipSchema = SchemaFactory.createForClass(Payslip);
PayslipSchema.index({ companyId: 1, employeeId: 1, month: 1 }, { unique: true });
