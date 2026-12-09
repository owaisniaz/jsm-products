import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model } from 'mongoose';
import {
  CompanyHrPolicy,
  type CompanyHrPolicyDocument,
} from './schemas/company-hr-policy.schema.js';

@Injectable()
export class CompanyHrPolicyRepository {
  constructor(
    @InjectModel(CompanyHrPolicy.name)
    private readonly model: Model<CompanyHrPolicy>,
  ) {}

  findByCompany(companyId: string): Promise<CompanyHrPolicyDocument | null> {
    return this.model
      .findOne({ companyId: new Types.ObjectId(companyId) })
      .exec();
  }

  async upsert(
    companyId: string,
    values: Partial<CompanyHrPolicy>,
    session?: ClientSession,
  ): Promise<CompanyHrPolicyDocument> {
    const policy = await this.model
      .findOneAndUpdate(
        { companyId: new Types.ObjectId(companyId) },
        { $set: values, $setOnInsert: { companyId: new Types.ObjectId(companyId) } },
        {
          upsert: true,
          new: true,
          runValidators: true,
          setDefaultsOnInsert: true,
          ...(session ? { session } : {}),
        },
      )
      .exec();
    if (!policy) {
      throw new InternalServerErrorException('Unable to save company HR policy');
    }
    return policy;
  }
}
