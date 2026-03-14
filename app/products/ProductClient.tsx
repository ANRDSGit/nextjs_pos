'use client'

import { useState } from 'react'
import Link from 'next/link'
import { PlusIcon, PencilSquareIcon, TrashIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import ProductFormModal from './components/ProductFormModal'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import { deleteProduct } from '@/app/actions/products'

export default function ProductClient({ products, categories }: { products: any[], categories: any[] }) {
  // const [products, setProducts] = useState(initialProducts) // REMOVED: Caused stale data
  const [isFormOpen, setIsFormOpen] = useState(false)

  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  
  // Basic client-side search/filter if needed, for now just using props
  // But ideally, the parent page handles data fetching. 
  // However, for immediate UI updates after server actions without full page reload feels, 
  // we rely on router refresh or revalidatePath (which the server actions do).
  // Next.js server actions revalidatePath refreshes server components.
  // So we might not need local state for products if the page refreshes.
  // But purely relying on props update.
  
  const handleEdit = (product: any) => {
    setSelectedProduct(product)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (product: any) => {
    setSelectedProduct(product)
    setIsDeleteOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (selectedProduct) {
      await deleteProduct(selectedProduct.id)
      setIsDeleteOpen(false)
      setSelectedProduct(null)
      // The server action calls revalidatePath, so the page should update.
    }
  }

  const handleCreate = () => {
    setSelectedProduct(null)
    setIsFormOpen(true)
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedProduct(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Products</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Manage your product inventory</p>
        </div>
        <button
          onClick={handleCreate}
          className="inline-flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <PlusIcon className="w-5 h-5 mr-2" />
          New Product
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
              <tr>
                <th className="px-6 py-3">Product Name</th>
                <th className="px-6 py-3">SKU</th>
                <th className="px-6 py-3">Category</th>
                <th className="px-6 py-3 text-right">Price</th>
                <th className="px-6 py-3 text-center">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No products found. Create one to get started.
                  </td>
                </tr>
              ) : (
                products.map((product: any) => (
                  <tr key={product.id} className="bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-zinc-900 dark:text-white">
                      {product.name}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      {product.sku || '-'}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      {product.product_categories?.name || 'Uncategorized'}
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-zinc-900 dark:text-white">
                      Rs. {product.price?.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        product.is_active 
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {product.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                       <button 
                          onClick={() => handleEdit(product)}
                          className="text-zinc-400 hover:text-primary transition-colors inline-block mr-2"
                          title="Edit"
                        >
                          <PencilSquareIcon className="w-5 h-5" />
                        </button>
                        <button 
                          onClick={() => handleDeleteClick(product)}
                          className="text-zinc-400 hover:text-red-500 transition-colors inline-block"
                          title="Delete"
                        >
                          <TrashIcon className="w-5 h-5" />
                        </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProductFormModal 
        isOpen={isFormOpen} 
        onClose={handleCloseForm} 
        product={selectedProduct} 
        categories={categories}
      />

      <DeleteConfirmationModal 
        isOpen={isDeleteOpen} 
        onClose={() => setIsDeleteOpen(false)} 
        onConfirm={handleDeleteConfirm}
        title="Delete Product"
        message={`Are you sure you want to delete ${selectedProduct?.name}? This action cannot be undone.`}
      />
    </div>
  )
}
