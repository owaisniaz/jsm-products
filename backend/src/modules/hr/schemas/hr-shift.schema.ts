import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

export type HrShiftDocument = HydratedDocument<HrShift>;

@Schema({ collection: 'hr_shifts', timestamps: true })
export class HrShift {
  @Prop({ type: Types.ObjectId, ref: 'Company', required: true, index: true })
  companyId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true })
  startTime: string;

  @Prop({ type: String, required: true })
  endTime: string;

  @Prop({ type: Number, required: true, min: 0, max: 1439 })
  breakDurationMinutes: number;

  @Prop({ type: [Number], required: true })
  workingDays: number[];

  @Prop({ type: Number, required: true, min: 0, max: 1440 })
  gracePeriodMinutes: number;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;
}

export const HrShiftSchema = SchemaFactory.createForClass(HrShift);
HrShiftSchema.index({ companyId: 1, name: 1 }, { unique: true });
HrShiftSchema.index({ companyId: 1, isActive: 1, name: 1 });
