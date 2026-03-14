import { z } from 'zod'

export const DocumentTemplateTypeSchema = z.enum([
  'invoice',
  'quotation',
  'receipt',
  'purchase_order',
  'supplier_return',
  'proforma_invoice',
])
export type DocumentTemplateType = z.infer<typeof DocumentTemplateTypeSchema>

export const documentTemplateTypeValues: readonly DocumentTemplateType[] = [
  'invoice',
  'quotation',
  'receipt',
  'proforma_invoice',
] as const
