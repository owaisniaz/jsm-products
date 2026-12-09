import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model } from 'mongoose';
import { Payslip, type PayslipDocument } from './schemas/payslip.schema.js';

export type CreatePayslipData = Omit<
  Payslip,
  'companyId' | 'employeeId' | 'generatedBy'
> & {
  companyId: string;
  employeeId: string;
  generatedBy: string;
};

@Injectable()
export class PayslipRepository {
  constructor(
    @InjectModel(Payslip.name)
    private readonly model: Model<Payslip>,
  ) {}

  listForCompany(companyId: string, month: string): Promise<PayslipDocument[]> {
    return this.model
      .find({ companyId: new Types.ObjectId(companyId), month })
      .sort({ employeeId: 1 })
      .exec();
  }

  listForEmployee(
    employeeId: string,
    companyId: string,
  ): Promise<PayslipDocument[]> {
    return this.model
      .find({
        employeeId: new Types.ObjectId(employeeId),
        companyId: new Types.ObjectId(companyId),
      })
      .sort({ month: -1 })
      .exec();
  }

  findForEmployeeMonth(
    employeeId: string,
    companyId: string,
    month: string,
  ): Promise<PayslipDocument | null> {
    return this.model
      .findOne({
        employeeId: new Types.ObjectId(employeeId),
        companyId: new Types.ObjectId(companyId),
        month,
      })
      .exec();
  }

  async createMany(
    data: CreatePayslipData[],
    session?: ClientSession,
  ): Promise<PayslipDocument[]> {
    if (data.length === 0) return [];
    return this.model.insertMany(
      data.map((item) => ({
        ...item,
        companyId: new Types.ObjectId(item.companyId),
        employeeId: new Types.ObjectId(item.employeeId),
        generatedBy: new Types.ObjectId(item.generatedBy),
      })),
      session ? { session } : {},
    );
  }
}
