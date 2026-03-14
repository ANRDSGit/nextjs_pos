'use client'

import { useState } from 'react'
import { PlusIcon, PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline'
import SupplierFormModal from './components/SupplierFormModal'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import { deleteSupplier } from '@/app/actions/suppliers'

function parseAddress(address: string | null): string {
  if (!address) return '-'
  return address
}

export default function SupplierClient({ suppliers }: { suppliers: any[] }) {
  // const [suppliers, setSuppliers] = useState(initialSuppliers) // REMOVED
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null)

  const handleEdit = (supplier: any) => {
    setSelectedSupplier(supplier)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (supplier: any) => {
    setSelectedSupplier(supplier)
    setIsDeleteOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (selectedSupplier) {
      await deleteSupplier(selectedSupplier.id)
      setIsDeleteOpen(false)
      setSelectedSupplier(null)
    }
  }

  const handleCreate = () => {
    setSelectedSupplier(null)
    setIsFormOpen(true)
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedSupplier(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Suppliers</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Manage vendor relationships</p>
        </div>
        <button
          onClick={handleCreate}
          className="inline-flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <PlusIcon className="w-5 h-5 mr-2" />
          New Supplier
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Contact</th>
                <th className="px-6 py-3">Address</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {suppliers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No suppliers found. Add one to get started.
                  </td>
                </tr>
              ) : (
                suppliers.map((supplier: any) => (
                  <tr key={supplier.id} className="bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-zinc-900 dark:text-white">
                      {supplier.name}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      <div className="flex flex-col">
                        <span>{supplier.email || '-'}</span>
                        <span className="text-xs text-zinc-400">{supplier.phone || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 max-w-xs truncate">
                      {parseAddress(supplier.address)}
                    </td>
                    <td className="px-6 py-4 text-right">
                       <button 
                          onClick={() => handleEdit(supplier)}
                          className="text-zinc-400 hover:text-primary transition-colors inline-block mr-2"
                          title="Edit"
                        >
                          <PencilSquareIcon className="w-5 h-5" />
                        </button>
                        <button 
                          onClick={() => handleDeleteClick(supplier)}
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

      <SupplierFormModal 
        isOpen={isFormOpen} 
        onClose={handleCloseForm} 
        supplier={selectedSupplier}
      />

      <DeleteConfirmationModal 
        isOpen={isDeleteOpen} 
        onClose={() => setIsDeleteOpen(false)} 
        onConfirm={handleDeleteConfirm}
        title="Delete Supplier"
        message={`Are you sure you want to delete ${selectedSupplier?.name}? This action cannot be undone.`}
      />
    </div>
  )
}
