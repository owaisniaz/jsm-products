import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

export type AttendanceLogDocument = HydratedDocument<AttendanceLog>;

@Schema({ collection: 'attendance_logs', timestamps: true })
export class AttendanceLog {
  @Prop({ type: Types.ObjectId, ref: 'Company', required: true, index: true })
  companyId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Employee', required: true, index: true })
  employeeId: Types.ObjectId;

  @Prop({ type: Date, required: true })
  date: Date;

  @Prop({ type: String, default: null })
  arrivingTime: string | null;

  @Prop({ type: Date, default: null })
  arrivingAt: Date | null;

  @Prop({ type: String, default: null })
  leftTime: string | null;

  @Prop({ type: Date, default: null })
  leftAt: Date | null;

  @Prop({
    type: String,
    enum: ['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'ON_LEAVE', 'HOLIDAY'],
    default: 'PRESENT',
  })
  status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE' | 'ON_LEAVE' | 'HOLIDAY';

  @Prop({
    type: String,
    enum: ['ANNUAL', 'CASUAL', 'SICK', 'UNPAID', null],
    default: null,
  })
  leaveType: 'ANNUAL' | 'CASUAL' | 'SICK' | 'UNPAID' | null;

  @Prop({ type: Number, default: 0, min: 0 })
  overtimeHours: number;

  @Prop({ type: Date, default: null })
  overtimeApprovedAt: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  overtimeApprovedBy: Types.ObjectId | null;

  @Prop({ type: String, default: '', trim: true })
  remarks: string;
}

export const AttendanceLogSchema = SchemaFactory.createForClass(AttendanceLog);
AttendanceLogSchema.index(
  { companyId: 1, employeeId: 1, date: -1 },
  { unique: true },
);
