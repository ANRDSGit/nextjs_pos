'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'

export interface GetCustomersParams {
  page?: number
  limit?: number
  search?: string
}

export async function getCustomers(params: GetCustomersParams = {}) {
  const { page = 1, limit = 10, search = '' } = params
  const skip = (page - 1) * limit

  const where: any = search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } }
      ]
  } : {}

  const [customers, total] = await Promise.all([
    prisma.customers.findMany({
      where,
      orderBy: {
        created_at: 'desc'
      },
      skip,
      take: limit
    }),
    prisma.customers.count({ where })
  ])

  return {
      success: true,
      customers: serializeData(customers),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
  }
}

export async function getCustomerSelectOptions(params: { limit?: number; activeOnly?: boolean } = {}) {
  const { limit = 5000, activeOnly = true } = params
  try {
    const customers = await prisma.customers.findMany({
      where: activeOnly ? { is_active: true } : undefined,
      select: { id: true, name: true, phone: true, is_active: true },
      orderBy: { name: 'asc' },
      take: Math.min(Math.max(Number(limit) || 5000, 1), 10000),
    })
    return { success: true as const, customers: serializeData(customers) }
  } catch (error: any) {
    console.error('getCustomerSelectOptions error:', error)
    return { success: false as const, error: error?.message || 'Failed to fetch customers' }
  }
}

export async function createCustomer(formData: FormData) {
  try {
    const name = formData.get('name') as string
    const email = formData.get('email') as string
    const phone = formData.get('phone') as string
    const address = formData.get('address') as string
    const notes = formData.get('notes') as string
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'

    const credit_enabled = formData.get('credit_enabled') === 'on' || formData.get('credit_enabled') === 'true'
    const creditLimitRaw = formData.get('credit_limit') as string
    const credit_limit = creditLimitRaw && creditLimitRaw.trim().length > 0 ? Number(creditLimitRaw) : null

    const latitudeRaw = formData.get('latitude') as string
    const longitudeRaw = formData.get('longitude') as string
    const latitude = latitudeRaw && latitudeRaw.trim().length > 0 ? Number(latitudeRaw) : null
    const longitude = longitudeRaw && longitudeRaw.trim().length > 0 ? Number(longitudeRaw) : null

    const place_id = formData.get('place_id') as string
    const map_url = formData.get('map_url') as string

    const customer = await prisma.customers.create({
      data: {
        name,
        email: email || null,
        phone: phone || null,
        address: address || null,
        notes: notes || null,

        credit_enabled,
        credit_limit: credit_enabled ? credit_limit : null,

        latitude,
        longitude,
        place_id: place_id || null,
        map_url: map_url || null,

        is_active,
        created_at: new Date(),
        updated_at: new Date()
      }
    })

    revalidatePath('/customers')
    return { success: true, data: serializeData(customer) }
  } catch (error: any) {
    console.error('Error creating customer:', error)
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0]
      return { success: false, error: `A customer with this ${field} already exists` }
    }
    return { success: false, error: 'Failed to create customer' }
  }
}

export async function updateCustomer(id: number, formData: FormData) {
  try {
    const name = formData.get('name') as string
    const email = formData.get('email') as string
    const phone = formData.get('phone') as string
    const address = formData.get('address') as string
    const notes = formData.get('notes') as string
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'

    const credit_enabled = formData.get('credit_enabled') === 'on' || formData.get('credit_enabled') === 'true'
    const creditLimitRaw = formData.get('credit_limit') as string
    const credit_limit = creditLimitRaw && creditLimitRaw.trim().length > 0 ? Number(creditLimitRaw) : null

    const latitudeRaw = formData.get('latitude') as string
    const longitudeRaw = formData.get('longitude') as string
    const latitude = latitudeRaw && latitudeRaw.trim().length > 0 ? Number(latitudeRaw) : null
    const longitude = longitudeRaw && longitudeRaw.trim().length > 0 ? Number(longitudeRaw) : null

    const place_id = formData.get('place_id') as string
    const map_url = formData.get('map_url') as string

    const customer = await prisma.customers.update({
      where: { id },
      data: {
        name,
        email: email || null,
        phone: phone || null,
        address: address || null,
        notes: notes || null,

        credit_enabled,
        credit_limit: credit_enabled ? credit_limit : null,

        latitude,
        longitude,
        place_id: place_id || null,
        map_url: map_url || null,

        is_active,
        updated_at: new Date()
      }
    })

    revalidatePath('/customers')
    return { success: true, data: serializeData(customer) }
  } catch (error: any) {
    console.error('Error updating customer:', error)
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0]
      return { success: false, error: `A customer with this ${field} already exists` }
    }
    return { success: false, error: 'Failed to update customer' }
  }
}

export async function deleteCustomer(id: number) {
  try {
    await prisma.customers.delete({
      where: { id }
    })
    revalidatePath('/customers')
    return { success: true }
  } catch (error) {
    console.error('Error deleting customer:', error)
    return { success: false, error: 'Failed to delete customer' }
  }
}

export async function setCustomerActiveStatus(id: number, is_active: boolean) {
  try {
    const customer = await prisma.customers.update({
      where: { id },
      data: {
        is_active,
        updated_at: new Date(),
      },
    })

    revalidatePath('/customers')
    return { success: true, data: serializeData(customer) }
  } catch (error) {
    console.error('Error updating customer active status:', error)
    return { success: false, error: 'Failed to update customer status' }
  }
}
