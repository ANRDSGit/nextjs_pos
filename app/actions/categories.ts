'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'

export interface GetCategoriesParams {
  page?: number
  limit?: number
  search?: string
}

export async function getCategories(params: GetCategoriesParams = {}) {
  const { page = 1, limit = 10, search = '' } = params
  const skip = (page - 1) * limit

  const where: any = search ? {
      name: { contains: search, mode: 'insensitive' }
  } : {}

  const [categories, total] = await Promise.all([
    prisma.product_categories.findMany({
      where,
      orderBy: {
        name: 'asc'
      },
      skip,
      take: limit
    }),
    prisma.product_categories.count({ where })
  ])
  
  return {
    success: true,
    categories: serializeData(categories),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  }
}

// Lightweight list for dropdowns/search (e.g. Offers targeting UI)
export async function getCategorySelectOptions(params: { limit?: number } = {}) {
  const { limit = 1000 } = params
  try {
    const categories = await prisma.product_categories.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        is_active: true,
      },
      orderBy: { name: 'asc' },
      take: limit,
    })
    return { success: true, categories: serializeData(categories) }
  } catch (error) {
    console.error('Error fetching category options:', error)
    return { success: false, error: 'Failed to fetch categories' }
  }
}

export async function createCategory(formData: FormData) {
  try {
    const name = formData.get('name') as string
    const description = formData.get('description') as string
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'
    
    // Slug generation
    const slug = name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '')

    const created = await prisma.product_categories.create({
      data: {
        name,
        slug,
        description,
        is_active,
        created_at: new Date(),
        updated_at: new Date()
      }
    })

    revalidatePath('/categories')
    revalidatePath('/products') // Since products depend on categories
    return { success: true, category: serializeData(created) }
  } catch (error) {
    console.error('Error creating category:', error)
    return { success: false, error: 'Failed to create category' }
  }
}

export async function updateCategory(id: number, formData: FormData) {
  try {
    const name = formData.get('name') as string
    const description = formData.get('description') as string
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'

    // Slug generation (optional updates, usually slugs stay consistent, but lets update if name changes? 
    // Ideally slugs shouldn't change often to preserve SEO but for internal POS it might be fine.
    // Let's regenerate slug if name changes for now.)
    const slug = name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '')

    await prisma.product_categories.update({
      where: { id },
      data: {
        name,
        slug,
        description,
        is_active,
        updated_at: new Date()
      }
    })

    revalidatePath('/categories')
    revalidatePath('/products')
    return { success: true }
  } catch (error) {
    console.error('Error updating category:', error)
    return { success: false, error: 'Failed to update category' }
  }
}

export async function deleteCategory(id: number) {
  try {
    await prisma.product_categories.delete({
      where: { id }
    })
    revalidatePath('/categories')
    revalidatePath('/products')
    return { success: true }
  } catch (error) {
    console.error('Error deleting category:', error)
    return { success: false, error: 'Failed to delete category' }
  }
}

export async function setCategoryActive(id: number, isActive: boolean) {
  try {
    await prisma.product_categories.update({
      where: { id: Number(id) },
      data: {
        is_active: !!isActive,
        updated_at: new Date(),
      },
    })

    revalidatePath('/categories')
    revalidatePath('/products')
    return { success: true }
  } catch (error) {
    console.error('Error updating category active status:', error)
    return { success: false, error: 'Failed to update category status' }
  }
}

export async function getCategoryStats() {
  try {
    const [totalCategories, activeCategories, categoriesWithProducts] = await Promise.all([
      prisma.product_categories.count(),
      prisma.product_categories.count({ where: { is_active: true } }),
      prisma.product_categories.count({
        where: {
          products: { some: {} },
        },
      }),
    ])
    return {
      success: true,
      stats: {
        totalCategories,
        activeCategories,
        inactiveCategories: totalCategories - activeCategories,
        categoriesWithProducts,
      },
    }
  } catch (error) {
    console.error('Error fetching category stats:', error)
    return { success: false, error: 'Failed to fetch category stats' }
  }
}
