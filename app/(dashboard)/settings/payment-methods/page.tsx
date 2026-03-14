'use client'

import { useState, useEffect } from 'react'
import { getPaymentMethods, createPaymentMethod, updatePaymentMethod, deletePaymentMethod, togglePaymentMethodStatus } from '@/app/actions/payment-methods'
import PaymentMethodModal from './components/PaymentMethodModal'
import { toast } from 'sonner'
import { CreditCard, Plus, Pencil, Trash2, Loader2 } from 'lucide-react'

function TableSkeleton() {
  return (
    <div className="animate-pulse">
      {[1, 2, 3, 4].map(i => (
        <div key={i} className="flex items-center gap-6 px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/50">
          <div className="h-4 w-32 bg-zinc-200 dark:bg-zinc-800 rounded" />
          <div className="h-4 w-24 bg-zinc-200 dark:bg-zinc-800 rounded" />
          <div className="h-4 w-16 bg-zinc-200 dark:bg-zinc-800 rounded" />
          <div className="h-6 w-16 bg-zinc-200 dark:bg-zinc-800 rounded-full ml-auto" />
          <div className="flex gap-2">
            <div className="h-8 w-8 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
            <div className="h-8 w-8 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function PaymentMethodsPage() {
  const [methods, setMethods] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingMethod, setEditingMethod] = useState<any>(null)

  const loadMethods = async () => {
    setLoading(true)
    const result = await getPaymentMethods()
    if (result.success) {
      setMethods(result.data as any[])
    }
    setLoading(false)
  }

  useEffect(() => {
    loadMethods()
  }, [])

  const handleCreate = async (data: any) => {
    const result = await createPaymentMethod(data)
    if (result.success) {
      toast.success('Payment method created')
      loadMethods()
    } else {
      toast.error('Failed to create payment method')
    }
  }

  const handleUpdate = async (data: any) => {
    if (!editingMethod) return
    const result = await updatePaymentMethod(editingMethod.id, data)
    if (result.success) {
      toast.success('Payment method updated')
      loadMethods()
    } else {
        toast.error('Failed to update payment method')
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this payment method?')) return
    const result = await deletePaymentMethod(id)
    if (result.success) {
      toast.success('Payment method deleted')
      loadMethods()
    } else {
        toast.error('Failed to delete payment method')
    }
  }

  const handleToggleStatus = async (id: number) => {
    const result = await togglePaymentMethodStatus(id)
    if (result.success) {
      toast.success('Status updated')
      loadMethods()
    } else {
        toast.error('Failed to update status')
    }
  }

  const openCreateModal = () => {
    setEditingMethod(null)
    setIsModalOpen(true)
  }

  const openEditModal = (method: any) => {
    setEditingMethod(method)
    setIsModalOpen(true)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-violet-500/10 to-purple-500/10 dark:from-violet-500/20 dark:to-purple-500/20 border border-violet-200/50 dark:border-violet-500/20">
              <CreditCard className="w-6 h-6 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">Payment Methods</h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Manage accepted payment methods and commission rates</p>
            </div>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-200"
          >
            <Plus className="w-4 h-4" />
            Add Method
          </button>
        </div>

        {/* Stats Summary */}
        {!loading && methods.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 text-center">
              <div className="text-2xl font-bold text-zinc-900 dark:text-white">{methods.length}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Total Methods</div>
            </div>
            <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 text-center">
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{methods.filter(m => m.is_active).length}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Active</div>
            </div>
            <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 text-center">
              <div className="text-2xl font-bold text-zinc-400 dark:text-zinc-500">{methods.filter(m => !m.is_active).length}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Inactive</div>
            </div>
          </div>
        )}

        {/* Table Card */}
        <div className="bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm overflow-hidden">
          {loading ? (
            <TableSkeleton />
          ) : methods.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6">
              <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800/50 mb-4">
                <CreditCard className="w-8 h-8 text-zinc-400 dark:text-zinc-500" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">No payment methods</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">Get started by adding your first payment method</p>
              <button
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-xl transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Method
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/80 dark:bg-zinc-800/30">
                  <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Slug</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Rate</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/50">
                {methods.map((method) => (
                  <tr key={method.id} className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/20 transition-colors duration-150">
                    <td className="px-6 py-4">
                      <span className="font-medium text-zinc-900 dark:text-white">{method.name}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/50 text-xs font-mono text-zinc-600 dark:text-zinc-400">{method.slug}</span>
                    </td>
                    <td className="px-6 py-4 text-zinc-600 dark:text-zinc-400">{Number(method.rate)}%</td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleToggleStatus(method.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
                          method.is_active
                            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 hover:bg-emerald-100 dark:hover:bg-emerald-500/20'
                            : 'bg-zinc-100 dark:bg-zinc-800/50 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${method.is_active ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
                        {method.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openEditModal(method)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-all duration-200"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(method.id)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all duration-200"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <PaymentMethodModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={editingMethod ? handleUpdate : handleCreate}
        method={editingMethod}
      />
    </div>
  )
}
