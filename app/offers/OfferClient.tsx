'use client'

import { useState } from 'react'
import { PlusIcon, PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline'
import OfferFormModal from './components/OfferFormModal'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import { deleteOffer } from '@/app/actions/offers'

export default function OfferClient({ offers, products, categories }: { offers: any[], products: any[], categories: any[] }) {
  // const [offers, setOffers] = useState(initialOffers) // REMOVED
  const [isFormOpen, setIsFormOpen] = useState(false)

  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedOffer, setSelectedOffer] = useState<any>(null)

  const handleEdit = (offer: any) => {
    setSelectedOffer(offer)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (offer: any) => {
    setSelectedOffer(offer)
    setIsDeleteOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (selectedOffer) {
      await deleteOffer(selectedOffer.id)
      setIsDeleteOpen(false)
      setSelectedOffer(null)
    }
  }

  const handleCreate = () => {
    setSelectedOffer(null)
    setIsFormOpen(true)
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedOffer(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Offers</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Manage promotional offers</p>
        </div>
        <button
          onClick={handleCreate}
          className="inline-flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <PlusIcon className="w-5 h-5 mr-2" />
          New Offer
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
              <tr>
                <th className="px-6 py-3">Title</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Start Date</th>
                <th className="px-6 py-3">End Date</th>
                <th className="px-6 py-3 text-center">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {offers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No offers found. Create one to get started.
                  </td>
                </tr>
              ) : (
                offers.map((offer: any) => (
                  <tr key={offer.id} className="bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-zinc-900 dark:text-white">
                      {offer.title}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 capitalize">
                      {offer.offer_type}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400" suppressHydrationWarning>
                      {new Date(offer.start_date).toLocaleDateString()}
                    </td>
                     <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400" suppressHydrationWarning>
                      {offer.expiration_date ? new Date(offer.expiration_date).toLocaleDateString() : 'No Expiry'}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        offer.is_active 
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {offer.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                       <button 
                          onClick={() => handleEdit(offer)}
                          className="text-zinc-400 hover:text-primary transition-colors inline-block mr-2"
                          title="Edit"
                        >
                          <PencilSquareIcon className="w-5 h-5" />
                        </button>
                        <button 
                          onClick={() => handleDeleteClick(offer)}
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

      <OfferFormModal 
        isOpen={isFormOpen} 
        onClose={handleCloseForm} 
        offer={selectedOffer}
        products={products}
        categories={categories}
      />

      <DeleteConfirmationModal 
        isOpen={isDeleteOpen} 
        onClose={() => setIsDeleteOpen(false)} 
        onConfirm={handleDeleteConfirm}
        title="Delete Offer"
        message={`Are you sure you want to delete ${selectedOffer?.title}? This action cannot be undone.`}
      />
    </div>
  )
}
