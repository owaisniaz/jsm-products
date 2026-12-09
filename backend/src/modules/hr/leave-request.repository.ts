import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model } from 'mongoose';
import {
  LeaveRequest,
  type LeaveRequestDocument,
} from './schemas/leave-request.schema.js';

export interface CreateLeaveRequestData {
  companyId: string;
  employeeId: string;
  leaveType: LeaveRequest['leaveType'];
  startDate: Date;
  endDate: Date;
  leaveDates: Date[];
  totalDays: number;
  reason: string;
}

@Injectable()
export class LeaveRequestRepository {
  constructor(
    @InjectModel(LeaveRequest.name)
    private readonly model: Model<LeaveRequest>,
  ) {}

  create(
    data: CreateLeaveRequestData,
    session?: ClientSession,
  ): Promise<LeaveRequestDocument> {
    const document = new this.model({
      ...data,
      companyId: new Types.ObjectId(data.companyId),
      employeeId: new Types.ObjectId(data.employeeId),
    });
    return document.save(session ? { session } : {});
  }

  findByIdInCompany(
    requestId: string,
    companyId: string,
    session?: ClientSession,
  ): Promise<LeaveRequestDocument | null> {
    return this.model
      .findOne({
        _id: new Types.ObjectId(requestId),
        companyId: new Types.ObjectId(companyId),
      })
      .session(session ?? null)
      .exec();
  }

  findOverlappingForEmployee(
    employeeId: string,
    companyId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<LeaveRequestDocument | null> {
    return this.model
      .findOne({
        employeeId: new Types.ObjectId(employeeId),
        companyId: new Types.ObjectId(companyId),
        status: { $in: ['PENDING', 'APPROVED'] },
        startDate: { $lte: endDate },
        endDate: { $gte: startDate },
      })
      .exec();
  }

  listForEmployee(
    employeeId: string,
    companyId: string,
  ): Promise<LeaveRequestDocument[]> {
    return this.model
      .find({
        employeeId: new Types.ObjectId(employeeId),
        companyId: new Types.ObjectId(companyId),
      })
      .sort({ createdAt: -1 })
      .exec();
  }

  listForCompany(
    companyId: string,
    status?: LeaveRequest['status'],
  ): Promise<LeaveRequestDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        ...(status ? { status } : {}),
      })
      .sort({ startDate: 1, createdAt: -1 })
      .exec();
  }

  markReviewed(
    requestId: string,
    companyId: string,
    reviewedBy: string,
    status: 'APPROVED' | 'REJECTED',
    paidDays: number,
    unpaidDays: number,
    session?: ClientSession,
  ): Promise<LeaveRequestDocument | null> {
    return this.model
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(requestId),
          companyId: new Types.ObjectId(companyId),
          status: 'PENDING',
        },
        {
          $set: {
            status,
            paidDays,
            unpaidDays,
            reservesDates: status === 'APPROVED',
            reviewedBy: new Types.ObjectId(reviewedBy),
            reviewedAt: new Date(),
          },
        },
        { new: true, runValidators: true, ...(session ? { session } : {}) },
      )
      .exec();
  }
}
