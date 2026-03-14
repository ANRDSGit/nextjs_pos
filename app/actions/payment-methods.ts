'use server'

import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'
import { revalidatePath } from 'next/cache'

export type PaymentMethodData = {
  name: string
  slug: string
  rate: number
  is_active: boolean
  image?: string
}

export async function getPaymentMethods() {
  try {
    const rows = await prisma.$queryRawUnsafe<unknown[]>(
      `SELECT id, name, slug, rate, is_active, image, created_at, updated_at
       FROM tbl_payment_methods
       ORDER BY created_at DESC, id DESC`
    )
    return { success: true, data: serializeData(rows) }
  } catch (error) {
    console.error('Failed to fetch payment methods:', error)
    return { success: false, error: 'Failed to fetch payment methods' }
  }
}

export async function getActivePaymentMethods() {
  try {
    const rows = await prisma.$queryRawUnsafe<unknown[]>(
      `SELECT id, name, slug, rate, is_active, image, created_at, updated_at
       FROM tbl_payment_methods
       WHERE is_active = 1
       ORDER BY id ASC`
    )
    return serializeData(rows)
  } catch (error) {
    console.error('Failed to fetch active payment methods:', error)
    return []
  }
}

export async function createPaymentMethod(data: PaymentMethodData) {
  try {
    const method = await prisma.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(
        `INSERT INTO tbl_payment_methods
          (name, slug, rate, is_active, image, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)` ,
        String(data.name),
        String(data.slug),
        Number(data.rate) || 0,
        data.is_active ? 1 : 0,
        data.image ?? null,
        new Date(),
        new Date()
      )

      const rows = (await tx.$queryRawUnsafe(
        `SELECT id, name, slug, rate, is_active, image, created_at, updated_at
         FROM tbl_payment_methods
         WHERE id = LAST_INSERT_ID()
         LIMIT 1`
      )) as unknown[]
      return (rows as any[])?.[0] ?? null
    })

    revalidatePath('/settings/payment-methods')
    revalidatePath('/pos')
    return { success: true, data: serializeData(method) }
  } catch (error) {
    console.error('Failed to create payment method:', error)
    return { success: false, error: 'Failed to create payment method' }
  }
}

export async function updatePaymentMethod(id: number, data: Partial<PaymentMethodData>) {
  try {
    const paymentMethodId = Number(id)
    await prisma.$executeRawUnsafe(
      `UPDATE tbl_payment_methods
       SET
         name = COALESCE(?, name),
         slug = COALESCE(?, slug),
         rate = COALESCE(?, rate),
         is_active = COALESCE(?, is_active),
         image = COALESCE(?, image),
         updated_at = ?
       WHERE id = ?`,
      data.name ?? null,
      data.slug ?? null,
      data.rate != null ? Number(data.rate) : null,
      data.is_active != null ? (data.is_active ? 1 : 0) : null,
      data.image ?? null,
      new Date(),
      paymentMethodId
    )

    const rows = await prisma.$queryRawUnsafe<unknown[]>(
      `SELECT id, name, slug, rate, is_active, image, created_at, updated_at
       FROM tbl_payment_methods
       WHERE id = ?
       LIMIT 1`,
      paymentMethodId
    )
    const method = (rows as any[])?.[0] ?? null

    revalidatePath('/settings/payment-methods')
    revalidatePath('/pos')
    return { success: true, data: serializeData(method) }
  } catch (error) {
    console.error('Failed to update payment method:', error)
    return { success: false, error: 'Failed to update payment method' }
  }
}

export async function deletePaymentMethod(id: number) {
  try {
    await prisma.$executeRawUnsafe(`DELETE FROM tbl_payment_methods WHERE id = ?`, Number(id))
    revalidatePath('/settings/payment-methods')
    revalidatePath('/pos')
    return { success: true }
  } catch (error) {
    console.error('Failed to delete payment method:', error)
    return { success: false, error: 'Failed to delete payment method' }
  }
}

export async function togglePaymentMethodStatus(id: number) {
  try {
    const paymentMethodId = Number(id)
    const existingRows = await prisma.$queryRawUnsafe<unknown[]>(
      `SELECT id, is_active FROM tbl_payment_methods WHERE id = ? LIMIT 1`,
      paymentMethodId
    )
    const existing = (existingRows as any[])?.[0]
    if (!existing) throw new Error('Payment method not found')

    const nextIsActive = !Boolean(existing.is_active)
    await prisma.$executeRawUnsafe(
      `UPDATE tbl_payment_methods SET is_active = ?, updated_at = ? WHERE id = ?`,
      nextIsActive ? 1 : 0,
      new Date(),
      paymentMethodId
    )

    const updatedRows = await prisma.$queryRawUnsafe<unknown[]>(
      `SELECT id, name, slug, rate, is_active, image, created_at, updated_at
       FROM tbl_payment_methods
       WHERE id = ?
       LIMIT 1`,
      paymentMethodId
    )
    const updated = (updatedRows as any[])?.[0] ?? null

    revalidatePath('/settings/payment-methods')
    revalidatePath('/pos')
    return { success: true, data: serializeData(updated) }
  } catch (error) {
    console.error('Failed to toggle status:', error)
    return { success: false, error: 'Failed to toggle status' }
  }
}
