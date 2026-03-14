'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'
import { z } from 'zod'

export interface GetOffersParams {
  page?: number
  limit?: number
  search?: string
}

export async function getOffers(params: GetOffersParams = {}) {
  const { page = 1, limit = 10, search = '' } = params
  const skip = (page - 1) * limit

  const where: any = search ? {
      title: { contains: search, mode: 'insensitive' }
  } : {}

  const [offers, total] = await Promise.all([
    prisma.offers.findMany({
      where,
      include: {
        offer_product: {
          include: {
            products: true
          }
        },
        offer_product_category: {
          include: {
            product_categories: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      },
      skip,
      take: limit
    }),
    prisma.offers.count({ where })
  ])

  return {
    success: true,
    offers: serializeData(offers),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  }
}

export async function createOffer(formData: FormData) {
  try {
    const title = String(formData.get('title') ?? '')
    const description = (formData.get('description') as string | null) ?? null
    const start_date_raw = String(formData.get('start_date') ?? '')
    const expiration_date_raw = (formData.get('expiration_date') as string | null) ?? null
    const offer_type_raw = String(formData.get('offer_type') ?? 'percentage')
    const bulk_offer_raw = (formData.get('bulk_offer') as string | null) ?? null
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'

    const productsJson = (formData.get('products_json') as string | null) ?? ''
    const categoriesJson = (formData.get('categories_json') as string | null) ?? ''

    const OfferTypeSchema = z.enum(['percentage', 'fixed'])
    const MoneySchema = z.coerce.number().finite().min(0)
    const PercentSchema = z.coerce.number().finite().min(0).max(100)
    const OfferItemSchema = z.object({
      id: z.coerce.number().int().positive(),
      offer_amount: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
    })

    const start_date = new Date(start_date_raw)
    if (Number.isNaN(start_date.getTime())) {
      return { success: false, error: 'Invalid start date' }
    }
    const expiration_date = expiration_date_raw ? new Date(expiration_date_raw) : null
    if (expiration_date && Number.isNaN(expiration_date.getTime())) {
      return { success: false, error: 'Invalid end date' }
    }
    if (expiration_date && expiration_date < start_date) {
      return { success: false, error: 'End date must be after start date' }
    }

    const offer_type = OfferTypeSchema.safeParse(offer_type_raw)
    if (!offer_type.success) {
      return { success: false, error: 'Invalid offer type' }
    }

    const bulk_offer_value = bulk_offer_raw == null || bulk_offer_raw === '' ? null : Number(bulk_offer_raw)
    if (bulk_offer_value != null && (!Number.isFinite(bulk_offer_value) || bulk_offer_value < 0)) {
      return { success: false, error: 'Invalid default discount' }
    }
    if (offer_type.data === 'percentage' && bulk_offer_value != null && bulk_offer_value > 100) {
      return { success: false, error: 'Percentage discount cannot exceed 100' }
    }

    let products: any[] = []
    let categories: any[] = []
    try {
      products = productsJson ? JSON.parse(productsJson) : []
    } catch {
      products = []
    }
    try {
      categories = categoriesJson ? JSON.parse(categoriesJson) : []
    } catch {
      categories = []
    }

    const productsParsed = z.array(OfferItemSchema).safeParse(products)
    const categoriesParsed = z.array(OfferItemSchema).safeParse(categories)
    if (!productsParsed.success || !categoriesParsed.success) {
      return { success: false, error: 'Invalid selected items data' }
    }

    const parseOverride = (raw: unknown) => {
      if (raw == null) return null
      if (typeof raw === 'string' && raw.trim() === '') return null
      const schema = offer_type.data === 'percentage' ? PercentSchema : MoneySchema
      const parsed = schema.safeParse(raw)
      return parsed.success ? parsed.data : null
    }

    const bulk_offer = bulk_offer_value

    // Transaction to ensure atomicity
    await prisma.$transaction(async (tx) => {
      // 1. Create Offer
      const offer = await tx.offers.create({
        data: {
          title,
          description: description || null,
          start_date,
          expiration_date,
          offer_type: offer_type.data,
          bulk_offer,
          is_active,
          created_at: new Date(),
          updated_at: new Date()
        }
      })

      // 2. Create Product Relations
      if (products.length > 0) {
        await tx.offer_product.createMany({
          data: productsParsed.data.map((p) => ({
            offer_id: offer.id,
            product_id: p.id,
            offer_amount: parseOverride(p.offer_amount),
            created_at: new Date(),
            updated_at: new Date()
          }))
        })
      }

      // 3. Create Category Relations
      if (categories.length > 0) {
        await tx.offer_product_category.createMany({
          data: categoriesParsed.data.map((c) => ({
            offer_id: offer.id,
            product_category_id: c.id,
            offer_amount: parseOverride(c.offer_amount),
            created_at: new Date(),
            updated_at: new Date()
          }))
        })
      }
    })

    revalidatePath('/offers')
    return { success: true }
  } catch (error) {
    console.error('Error creating offer:', error)
    return { success: false, error: 'Failed to create offer' }
  }
}

export async function updateOffer(id: number, formData: FormData) {
  try {
    const title = String(formData.get('title') ?? '')
    const description = (formData.get('description') as string | null) ?? null
    const start_date_raw = String(formData.get('start_date') ?? '')
    const expiration_date_raw = (formData.get('expiration_date') as string | null) ?? null
    const offer_type_raw = String(formData.get('offer_type') ?? 'percentage')
    const bulk_offer_raw = (formData.get('bulk_offer') as string | null) ?? null
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'

    const productsJson = (formData.get('products_json') as string | null) ?? ''
    const categoriesJson = (formData.get('categories_json') as string | null) ?? ''

    const OfferTypeSchema = z.enum(['percentage', 'fixed'])
    const MoneySchema = z.coerce.number().finite().min(0)
    const PercentSchema = z.coerce.number().finite().min(0).max(100)
    const OfferItemSchema = z.object({
      id: z.coerce.number().int().positive(),
      offer_amount: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
    })

    const start_date = new Date(start_date_raw)
    if (Number.isNaN(start_date.getTime())) {
      return { success: false, error: 'Invalid start date' }
    }
    const expiration_date = expiration_date_raw ? new Date(expiration_date_raw) : null
    if (expiration_date && Number.isNaN(expiration_date.getTime())) {
      return { success: false, error: 'Invalid end date' }
    }
    if (expiration_date && expiration_date < start_date) {
      return { success: false, error: 'End date must be after start date' }
    }

    const offer_type = OfferTypeSchema.safeParse(offer_type_raw)
    if (!offer_type.success) {
      return { success: false, error: 'Invalid offer type' }
    }

    const bulk_offer_value = bulk_offer_raw == null || bulk_offer_raw === '' ? null : Number(bulk_offer_raw)
    if (bulk_offer_value != null && (!Number.isFinite(bulk_offer_value) || bulk_offer_value < 0)) {
      return { success: false, error: 'Invalid default discount' }
    }
    if (offer_type.data === 'percentage' && bulk_offer_value != null && bulk_offer_value > 100) {
      return { success: false, error: 'Percentage discount cannot exceed 100' }
    }

    let products: any[] = []
    let categories: any[] = []
    try {
      products = productsJson ? JSON.parse(productsJson) : []
    } catch {
      products = []
    }
    try {
      categories = categoriesJson ? JSON.parse(categoriesJson) : []
    } catch {
      categories = []
    }

    const productsParsed = z.array(OfferItemSchema).safeParse(products)
    const categoriesParsed = z.array(OfferItemSchema).safeParse(categories)
    if (!productsParsed.success || !categoriesParsed.success) {
      return { success: false, error: 'Invalid selected items data' }
    }

    const parseOverride = (raw: unknown) => {
      if (raw == null) return null
      if (typeof raw === 'string' && raw.trim() === '') return null
      const schema = offer_type.data === 'percentage' ? PercentSchema : MoneySchema
      const parsed = schema.safeParse(raw)
      return parsed.success ? parsed.data : null
    }

    const bulk_offer = bulk_offer_value

    await prisma.$transaction(async (tx) => {
      // 1. Update Offer
      await tx.offers.update({
        where: { id },
        data: {
          title,
          description: description || null,
          start_date,
          expiration_date,
          offer_type: offer_type.data,
          bulk_offer,
          is_active,
          updated_at: new Date()
        }
      })

      // 2. Sync Products (Delete all and recreate)
      await tx.offer_product.deleteMany({ where: { offer_id: id } })
      if (products.length > 0) {
        await tx.offer_product.createMany({
          data: productsParsed.data.map((p) => ({
            offer_id: id,
            product_id: p.id,
            offer_amount: parseOverride(p.offer_amount),
            created_at: new Date(),
            updated_at: new Date()
          }))
        })
      }

      // 3. Sync Categories (Delete all and recreate)
      await tx.offer_product_category.deleteMany({ where: { offer_id: id } })
      if (categories.length > 0) {
        await tx.offer_product_category.createMany({
          data: categoriesParsed.data.map((c) => ({
            offer_id: id,
            product_category_id: c.id,
            offer_amount: parseOverride(c.offer_amount),
            created_at: new Date(),
            updated_at: new Date()
          }))
        })
      }
    })

    revalidatePath('/offers')
    return { success: true }
  } catch (error) {
    console.error('Error updating offer:', error)
    return { success: false, error: 'Failed to update offer' }
  }
}

export async function deleteOffer(id: number) {
  try {
    await prisma.offers.delete({
      where: { id }
    })
    revalidatePath('/offers')
    return { success: true }
  } catch (error) {
    console.error('Error deleting offer:', error)
    return { success: false, error: 'Failed to delete offer' }
  }
}

export async function setOfferActive(id: number, isActive: boolean) {
  try {
    await prisma.offers.update({
      where: { id: Number(id) },
      data: {
        is_active: !!isActive,
        updated_at: new Date(),
      },
    })

    revalidatePath('/offers')
    revalidatePath('/pos')
    return { success: true }
  } catch (error) {
    console.error('Error updating offer active status:', error)
    return { success: false, error: 'Failed to update offer status' }
  }
}
