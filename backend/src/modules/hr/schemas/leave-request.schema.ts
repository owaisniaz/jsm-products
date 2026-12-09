import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

export type LeaveRequestDocument = HydratedDocument<LeaveRequest>;

@Schema({ collection: 'leave_requests', timestamps: true })
export class LeaveRequest {
  @Prop({ type: Types.ObjectId, ref: 'Company', required: true, index: true })
  companyId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Employee', required: true, index: true })
  employeeId: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    enum: ['ANNUAL', 'CASUAL', 'SICK', 'UNPAID'],
  })
  leaveType: 'ANNUAL' | 'CASUAL' | 'SICK' | 'UNPAID';

  @Prop({ type: Date, required: true })
  startDate: Date;

  @Prop({ type: Date, required: true })
  endDate: Date;

  @Prop({ type: [Date], required: true })
  leaveDates: Date[];

  @Prop({ type: Number, required: true, min: 0.5 })
  totalDays: number;

  @Prop({ type: Number, default: 0, min: 0 })
  paidDays: number;

  @Prop({ type: Number, default: 0, min: 0 })
  unpaidDays: number;

  @Prop({ type: String, required: true, trim: true, maxlength: 1000 })
  reason: string;

  @Prop({
    type: String,
    required: true,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING',
    index: true,
  })
  status: 'PENDING' | 'APPROVED' | 'REJECTED';

  @Prop({ type: Boolean, default: true })
  reservesDates: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  reviewedBy: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  reviewedAt: Date | null;
}

export const LeaveRequestSchema = SchemaFactory.createForClass(LeaveRequest);
LeaveRequestSchema.index({ companyId: 1, employeeId: 1, startDate: -1 });
LeaveRequestSchema.index({ companyId: 1, status: 1, startDate: 1 });
LeaveRequestSchema.index(
  { companyId: 1, employeeId: 1, leaveDates: 1 },
  {
    unique: true,
    partialFilterExpression: { reservesDates: true },
  },
);
