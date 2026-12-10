import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { isValidTimeZone } from '../../common/timezone.util.js';

export const CreateCompanySchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    companyCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{4,20}$/),
    groupId: z.string().trim().nullable().optional(),
    isActive: z.boolean().optional(),
    timeZone: z.string().trim().min(1).max(100).refine(isValidTimeZone, {
      message: 'A valid IANA timezone is required',
    }).optional(),
  })
  .strict();

export class CreateCompanyDto extends createZodDto(CreateCompanySchema) {}
