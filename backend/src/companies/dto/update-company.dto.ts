import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { isValidTimeZone } from '../../common/timezone.util.js';

export const UpdateCompanySchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    groupId: z.string().trim().nullable(),
    isActive: z.boolean(),
    timeZone: z.string().trim().min(1).max(100).refine(isValidTimeZone, {
      message: 'A valid IANA timezone is required',
    }),
  })
  .partial()
  .strict();

export class UpdateCompanyDto extends createZodDto(UpdateCompanySchema) {}
