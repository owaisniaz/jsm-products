import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model } from 'mongoose';
import { AttendanceLog, type AttendanceLogDocument } from './schemas/attendance-log.schema.js';

export interface AttendanceData {
  companyId: string;
  employeeId: string;
  date: Date;
  arrivingTime?: string | null;
  arrivingAt?: Date | null;
  leftTime?: string | null;
  leftAt?: Date | null;
  status: AttendanceLog['status'];
  leaveType?: AttendanceLog['leaveType'];
  overtimeHours?: number;
  overtimeApprovedAt?: Date | null;
  overtimeApprovedBy?: string | null;
  remarks?: string;
}

@Injectable()
export class AttendanceRepository {
  constructor(
    @InjectModel(AttendanceLog.name) private readonly model: Model<AttendanceLog>,
  ) {}

  recent(
    companyId: string,
    employeeId: string,
    limit = 30,
  ): Promise<AttendanceLogDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        employeeId: new Types.ObjectId(employeeId),
      })
      .sort({ date: -1 })
      .limit(limit)
      .exec();
  }

  listForCompany(
    companyId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<AttendanceLogDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        date: { $gte: startDate, $lte: endDate },
      })
      .sort({ date: 1, employeeId: 1 })
      .exec();
  }

  listForEmployeesOnDates(
    companyId: string,
    employeeIds: string[],
    dateKeys: string[],
  ): Promise<AttendanceLogDocument[]> {
    if (employeeIds.length === 0 || dateKeys.length === 0) {
      return Promise.resolve([]);
    }
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        employeeId: {
          $in: employeeIds.map((id) => new Types.ObjectId(id)),
        },
        date: {
          $in: dateKeys.map((dateKey) =>
            new Date(`${dateKey}T00:00:00.000Z`),
          ),
        },
      })
      .exec();
  }

  listForEmployee(
    companyId: string,
    employeeId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<AttendanceLogDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        employeeId: new Types.ObjectId(employeeId),
        date: { $gte: startDate, $lte: endDate },
      })
      .sort({ date: 1 })
      .exec();
  }

  findExistingForEmployeeDates(
    companyId: string,
    employeeId: string,
    dates: Date[],
    session?: ClientSession,
  ): Promise<AttendanceLogDocument[]> {
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        employeeId: new Types.ObjectId(employeeId),
        date: { $in: dates },
      })
      .session(session ?? null)
      .exec();
  }

  findExistingForEntries(
    companyId: string,
    entries: Pick<AttendanceData, 'employeeId' | 'date'>[],
    session?: ClientSession,
  ): Promise<AttendanceLogDocument[]> {
    if (entries.length === 0) return Promise.resolve([]);
    return this.model
      .find({
        companyId: new Types.ObjectId(companyId),
        $or: entries.map((entry) => ({
          employeeId: new Types.ObjectId(entry.employeeId),
          date: entry.date,
        })),
      })
      .session(session ?? null)
      .exec();
  }

  async createMany(
    entries: AttendanceData[],
    session?: ClientSession,
  ): Promise<AttendanceLogDocument[]> {
    if (entries.length === 0) return [];
    return this.model.insertMany(
      entries.map((entry) => ({
        companyId: new Types.ObjectId(entry.companyId),
        employeeId: new Types.ObjectId(entry.employeeId),
        date: entry.date,
        arrivingTime: entry.arrivingTime ?? null,
        arrivingAt: entry.arrivingAt ?? null,
        leftTime: entry.leftTime ?? null,
        leftAt: entry.leftAt ?? null,
        status: entry.status,
        leaveType: entry.leaveType ?? null,
        overtimeHours: entry.overtimeHours ?? 0,
        overtimeApprovedAt: entry.overtimeApprovedAt ?? null,
        overtimeApprovedBy: entry.overtimeApprovedBy
          ? new Types.ObjectId(entry.overtimeApprovedBy)
          : null,
        remarks: entry.remarks ?? '',
      })),
      session ? { session } : {},
    );
  }

  async saveDaily(
    entry: AttendanceData,
    session?: ClientSession,
  ): Promise<void> {
    const companyId = new Types.ObjectId(entry.companyId);
    const employeeId = new Types.ObjectId(entry.employeeId);
    await this.model
      .updateOne(
        { companyId, employeeId, date: entry.date },
        {
          $set: {
            arrivingTime: entry.arrivingTime ?? null,
            arrivingAt: entry.arrivingAt ?? null,
            leftTime: entry.leftTime ?? null,
            leftAt: entry.leftAt ?? null,
            status: entry.status,
            leaveType: entry.leaveType ?? null,
            overtimeHours: entry.overtimeHours ?? 0,
            overtimeApprovedAt: entry.overtimeApprovedAt ?? null,
            overtimeApprovedBy: entry.overtimeApprovedBy
              ? new Types.ObjectId(entry.overtimeApprovedBy)
              : null,
            remarks: entry.remarks ?? '',
          },
          $setOnInsert: { companyId, employeeId, date: entry.date },
        },
        { upsert: true, runValidators: true, ...(session ? { session } : {}) },
      )
      .exec();
  }
}
