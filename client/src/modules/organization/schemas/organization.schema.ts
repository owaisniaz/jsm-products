import { z } from 'zod'

export const groupSchema = z.object({
  name: z.string().trim().min(2).max(100),
})

export const companySchema = z.object({
  name: z.string().trim().min(2).max(100),
  companyCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{4,20}$/),
  timeZone: z.string().trim().min(1).max(100).default('UTC'),
})

export const managementSchema = z.object({
  management: z.enum(['group', 'independent']),
})

export type GroupValues = z.infer<typeof groupSchema>
export type CompanyValues = z.infer<typeof companySchema>
export type ManagementValues = z.infer<typeof managementSchema>
export type ManagementMode = ManagementValues['management']
