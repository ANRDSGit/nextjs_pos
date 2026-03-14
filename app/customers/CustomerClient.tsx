'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PlusIcon, PencilSquareIcon, TrashIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline'
import CustomerFormModal from '@/app/(dashboard)/customers/components/CustomerFormModal'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import { deleteCustomer, setCustomerActiveStatus } from '@/app/actions/customers'
import { toast } from 'sonner'

export default function CustomerClient({ customers }: { customers: any[] }) {
  const router = useRouter()
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const [togglingCustomerId, setTogglingCustomerId] = useState<number | null>(null)

  const handleEdit = (customer: any) => {
    setSelectedCustomer(customer)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (customer: any) => {
    setSelectedCustomer(customer)
    setIsDeleteOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (selectedCustomer) {
      await deleteCustomer(selectedCustomer.id)
      toast.success('Customer deleted successfully')
      setIsDeleteOpen(false)
      setSelectedCustomer(null)
      router.refresh()
    }
  }

  const handleToggleActive = async (customer: any) => {
    setTogglingCustomerId(customer.id)
    try {
      const res = await setCustomerActiveStatus(customer.id, !customer.is_active)
      if (!res.success) {
        toast.error(res.error || 'Failed to update customer status')
        return
      }
      toast.success(`Customer ${customer.is_active ? 'deactivated' : 'activated'} successfully`)
      router.refresh()
    } finally {
      setTogglingCustomerId(null)
    }
  }

  const handleCreate = () => {
    setSelectedCustomer(null)
    setIsFormOpen(true)
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedCustomer(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Customers</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Manage your customer base</p>
        </div>
        <button
          onClick={handleCreate}
          className="inline-flex items-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <PlusIcon className="w-5 h-5 mr-2" />
          New Customer
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Contact</th>
                <th className="px-6 py-3">Location</th>
                <th className="px-6 py-3">Credit</th>
                <th className="px-6 py-3 text-center">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No customers found. Create one to get started.
                  </td>
                </tr>
              ) : (
                customers.map((customer: any) => (
                  <tr key={customer.id} className="bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-zinc-900 dark:text-white">
                      {customer.name}
                      {customer.notes && (
                        <p className="text-xs text-zinc-400 mt-0.5 truncate max-w-xs">{customer.notes}</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      <div className="flex flex-col">
                        <span>{customer.email || '-'}</span>
                        <span className="text-xs text-zinc-400">{customer.phone || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      <div className="flex flex-col">
                        <span className="font-medium text-zinc-900 dark:text-white">
                          {customer.address || '-'}
                        </span>
                        <span className="text-xs text-zinc-400">
                          {customer.map_url ? (
                            <a href={customer.map_url} target="_blank" rel="noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:underline">Open map</a>
                          ) : (customer.latitude != null && customer.longitude != null) ? (
                            <span>{Number(customer.latitude).toFixed(5)}, {Number(customer.longitude).toFixed(5)}</span>
                          ) : (
                            <span>-</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      <div className="flex flex-col">
                        <span className="font-medium">Rs. {Number(customer.credit_balance ?? 0).toLocaleString()}</span>
                        <span className="text-xs text-zinc-400">
                          {customer.credit_enabled
                            ? (customer.credit_limit != null ? `Limit: Rs. ${Number(customer.credit_limit).toLocaleString()}` : 'Limit: none')
                            : 'Credit disabled'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        customer.is_active 
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {customer.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                       <button
                          onClick={() => handleToggleActive(customer)}
                          disabled={togglingCustomerId === customer.id}
                          className={
                            "text-zinc-400 transition-colors inline-flex items-center mr-3 disabled:opacity-50 " +
                            (customer.is_active ? 'hover:text-red-500' : 'hover:text-green-500')
                          }
                          title={customer.is_active ? 'Deactivate' : 'Activate'}
                        >
                          {customer.is_active ? (
                            <>
                              <XCircleIcon className="w-5 h-5" />
                              <span className="ml-1 text-xs">Deactivate</span>
                            </>
                          ) : (
                            <>
                              <CheckCircleIcon className="w-5 h-5" />
                              <span className="ml-1 text-xs">Activate</span>
                            </>
                          )}
                        </button>
                       <button 
                          onClick={() => handleEdit(customer)}
                          className="text-zinc-400 hover:text-primary transition-colors inline-block mr-2"
                          title="Edit"
                        >
                          <PencilSquareIcon className="w-5 h-5" />
                        </button>
                        <button 
                          onClick={() => handleDeleteClick(customer)}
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

      <CustomerFormModal 
        isOpen={isFormOpen} 
        onClose={handleCloseForm} 
        customer={selectedCustomer}
      />

      <DeleteConfirmationModal 
        isOpen={isDeleteOpen} 
        onClose={() => setIsDeleteOpen(false)} 
        onConfirm={handleDeleteConfirm}
        title="Delete Customer"
        message={`Are you sure you want to delete ${selectedCustomer?.name}? This action cannot be undone.`}
      />
    </div>
  )
}
