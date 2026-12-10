import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { HrShift, type HrShiftDocument } from './schemas/hr-shift.schema.js';

export type HrShiftData = Pick<
  HrShift,
  | 'name'
  | 'startTime'
  | 'endTime'
  | 'breakDurationMinutes'
  | 'workingDays'
  | 'gracePeriodMinutes'
  | 'isActive'
>;

@Injectable()
export class HrShiftRepository {
  constructor(
    @InjectModel(HrShift.name) private readonly model: Model<HrShift>,
  ) {}

  create(companyId: string, data: HrShiftData): Promise<HrShiftDocument> {
    return this.model.create({
      ...data,
      companyId: new Types.ObjectId(companyId),
    });
  }

  listByCompany(
    companyId: string,
    activeOnly = false,
  ): Promise<HrShiftDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        ...(activeOnly ? { isActive: true } : {}),
      })
      .sort({ name: 1 })
      .exec();
  }

  findByIdInCompany(
    shiftId: string,
    companyId: string,
  ): Promise<HrShiftDocument | null> {
    if (!Types.ObjectId.isValid(shiftId)) return Promise.resolve(null);
    return this.model
      .findOne({
        _id: new Types.ObjectId(shiftId),
        companyId: new Types.ObjectId(companyId),
      })
      .exec();
  }

  updateInCompany(
    shiftId: string,
    companyId: string,
    data: HrShiftData,
  ): Promise<HrShiftDocument | null> {
    if (!Types.ObjectId.isValid(shiftId)) return Promise.resolve(null);
    return this.model
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(shiftId),
          companyId: new Types.ObjectId(companyId),
        },
        { $set: data },
        { new: true, runValidators: true },
      )
      .exec();
  }
}
