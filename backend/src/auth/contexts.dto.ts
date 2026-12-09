import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const ContextSwitchSchema = z
  .object({
    type: z.enum(['group', 'company']),
    groupId: objectId.nullable().optional(),
    companyId: objectId.optional(),
  })
  .strict();

export class ContextSwitchDto extends createZodDto(ContextSwitchSchema) {}
