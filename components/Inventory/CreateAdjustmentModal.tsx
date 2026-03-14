'use client'

import { useState, Fragment, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, Transition, Combobox } from '@headlessui/react'
import { motion, AnimatePresence } from 'motion/react'
import {
    CheckIcon,
    ChevronUpDownIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline'
import {
    SlidersHorizontal,
    Package,
    Layers,
    ArrowUpCircle,
    ArrowDownCircle,
    Hash,
    FileText,
    Sparkles,
    Loader2,
} from 'lucide-react'
import { getProducts } from '@/app/actions/products'
import { getBatchesForProduct, createStockAdjustment } from '@/app/actions/adjustments'
import { format } from 'date-fns'

interface Product {
    id: number
    name: string
    code: string
}

interface StockBatch {
    id: number
    remaining_quantity: number
    received_at: string
}

interface CreateAdjustmentPanelProps {
    isOpen: boolean
    onClose: () => void
}

export default function CreateAdjustmentPanel({ isOpen, onClose }: CreateAdjustmentPanelProps) {
    const router = useRouter()
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')

    // Form State
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
    const [selectedBatch, setSelectedBatch] = useState<StockBatch | null>(null)
    const [type, setType] = useState<'add' | 'remove'>('remove')
    const [quantity, setQuantity] = useState('')
    const [reason, setReason] = useState('')

    // Data State
    const [products, setProducts] = useState<Product[]>([])
    const [batches, setBatches] = useState<StockBatch[]>([])

    const searchProducts = async (query: string) => {
        if (query.length > 1) {
            const res = await getProducts({ search: query })
            if (res.success) setProducts(res.products as Product[])
        }
    }

    const handleProductSelect = async (product: Product) => {
        setSelectedProduct(product)
        setSelectedBatch(null)
        const res = await getBatchesForProduct(product.id)
        if (res.success) setBatches(res.data as StockBatch[])
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedProduct || !selectedBatch || !quantity) return

        setSubmitting(true)
        setError('')

        const res = await createStockAdjustment({
            productId: selectedProduct.id,
            batchId: selectedBatch.id,
            adjustmentType: type,
            quantity: Number(quantity),
            reason,
        })

        if (res.success) {
            setSubmitting(false)
            resetForm()
            onClose()
            router.refresh()
        } else {
            setError(res.error || 'Failed to create adjustment')
            setSubmitting(false)
        }
    }

    const resetForm = () => {
        setSelectedProduct(null)
        setSelectedBatch(null)
        setType('remove')
        setQuantity('')
        setReason('')
        setProducts([])
        setBatches([])
        setError('')
    }

    // Reset form when panel opens
    useEffect(() => {
        if (isOpen) resetForm()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen])

    const formFieldVariants = {
        hidden: { opacity: 0, x: 20 },
        visible: (i: number) => ({
            opacity: 1,
            x: 0,
            transition: { type: 'spring' as const, stiffness: 300, damping: 24, delay: i * 0.06 },
        }),
    }

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-50" onClose={onClose}>
                {/* Backdrop */}
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm" />
                </Transition.Child>

                {/* Panel - slides from right */}
                <div className="fixed inset-0 overflow-hidden">
                    <div className="absolute inset-0 overflow-hidden">
                        <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
                            <Transition.Child
                                as={Fragment}
                                enter="transform transition ease-out duration-400"
                                enterFrom="translate-x-full"
                                enterTo="translate-x-0"
                                leave="transform transition ease-in duration-300"
                                leaveFrom="translate-x-0"
                                leaveTo="translate-x-full"
                            >
                                <Dialog.Panel className="pointer-events-auto w-screen max-w-md">
                                    <div className="flex h-full flex-col bg-white dark:bg-zinc-900 shadow-2xl">
                                        {/* Panel Header */}
                                        <div className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-700 px-6 py-6">
                                            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
                                            <div className="absolute -top-16 -right-16 w-40 h-40 bg-white/5 rounded-full blur-2xl" />
                                            <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-white/5 rounded-full blur-xl" />

                                            <div className="relative flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm ring-1 ring-white/20">
                                                        <SlidersHorizontal className="w-5 h-5 text-white" />
                                                    </div>
                                                    <div>
                                                        <Dialog.Title className="text-lg font-bold text-white tracking-tight">
                                                            New Adjustment
                                                        </Dialog.Title>
                                                        <p className="text-purple-100/70 text-xs mt-0.5">
                                                            Add or remove stock manually
                                                        </p>
                                                    </div>
                                                </div>
                                                <motion.button
                                                    whileHover={{ scale: 1.1, rotate: 90 }}
                                                    whileTap={{ scale: 0.9 }}
                                                    onClick={onClose}
                                                    className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 backdrop-blur-sm ring-1 ring-white/20 text-white hover:bg-white/20 transition-colors"
                                                >
                                                    <XMarkIcon className="w-5 h-5" />
                                                </motion.button>
                                            </div>
                                        </div>

                                        {/* Panel Body */}
                                        <div className="flex-1 overflow-y-auto px-6 py-6">
                                            <form id="adjustment-form" onSubmit={handleSubmit} className="space-y-5">
                                                {/* Product Selection */}
                                                <motion.div
                                                    custom={0}
                                                    variants={formFieldVariants}
                                                    initial="hidden"
                                                    animate="visible"
                                                    className="relative"
                                                >
                                                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                                                        <Package className="w-4 h-4 text-purple-500" />
                                                        Product
                                                    </label>
                                                    <Combobox
                                                        value={selectedProduct}
                                                        onChange={(val: Product | null) => {
                                                            if (val) handleProductSelect(val)
                                                            else setSelectedProduct(null)
                                                        }}
                                                    >
                                                        <div className="relative">
                                                            <Combobox.Input
                                                                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 py-2.5 pl-4 pr-10 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500 transition-all"
                                                                onChange={(event) => searchProducts(event.target.value)}
                                                                displayValue={(product: Product) => product?.name}
                                                                placeholder="Search for a product..."
                                                                autoComplete="off"
                                                            />
                                                            <Combobox.Button className="absolute inset-y-0 right-0 flex items-center pr-3">
                                                                <ChevronUpDownIcon className="h-5 w-5 text-zinc-400" aria-hidden="true" />
                                                            </Combobox.Button>
                                                        </div>
                                                        <Combobox.Options className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-xl bg-white dark:bg-zinc-800 py-1 text-sm shadow-lg ring-1 ring-black/5 dark:ring-white/10 focus:outline-none">
                                                            {products.length === 0 ? (
                                                                <div className="px-4 py-3 text-sm text-zinc-400">
                                                                    Type to search products...
                                                                </div>
                                                            ) : (
                                                                products.map((product) => (
                                                                    <Combobox.Option
                                                                        key={product.id}
                                                                        value={product}
                                                                        className={({ active }) =>
                                                                            `relative cursor-pointer select-none py-2.5 pl-10 pr-4 transition-colors ${
                                                                                active
                                                                                    ? 'bg-purple-600 text-white'
                                                                                    : 'text-zinc-900 dark:text-white'
                                                                            }`
                                                                        }
                                                                    >
                                                                        {({ selected, active }) => (
                                                                            <>
                                                                                <span className={`block truncate ${selected ? 'font-semibold' : 'font-normal'}`}>
                                                                                    {product.name}
                                                                                </span>
                                                                                <span className={`block text-xs mt-0.5 ${active ? 'text-purple-100' : 'text-zinc-400'}`}>
                                                                                    Code: {product.code}
                                                                                </span>
                                                                                {selected && (
                                                                                    <span className={`absolute inset-y-0 left-0 flex items-center pl-3 ${active ? 'text-white' : 'text-purple-600'}`}>
                                                                                        <CheckIcon className="h-5 w-5" aria-hidden="true" />
                                                                                    </span>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                    </Combobox.Option>
                                                                ))
                                                            )}
                                                        </Combobox.Options>
                                                    </Combobox>
                                                </motion.div>

                                                {/* Batch Selection */}
                                                <AnimatePresence>
                                                    {selectedProduct && (
                                                        <motion.div
                                                            initial={{ opacity: 0, height: 0 }}
                                                            animate={{ opacity: 1, height: 'auto' }}
                                                            exit={{ opacity: 0, height: 0 }}
                                                            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                                                        >
                                                            <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                                                                <Layers className="w-4 h-4 text-purple-500" />
                                                                Stock Batch
                                                            </label>
                                                            <select
                                                                value={selectedBatch?.id || ''}
                                                                onChange={(e) =>
                                                                    setSelectedBatch(batches.find((b) => b.id === Number(e.target.value)) || null)
                                                                }
                                                                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 py-2.5 px-4 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500 transition-all"
                                                            >
                                                                <option value="">Select a batch...</option>
                                                                {batches.map((batch) => (
                                                                    <option key={batch.id} value={batch.id}>
                                                                        Batch #{batch.id} — Qty: {batch.remaining_quantity} (Rec:{' '}
                                                                        {format(new Date(batch.received_at), 'MMM d, yyyy')})
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            {batches.length === 0 && (
                                                                <p className="mt-1.5 text-xs text-zinc-400">No batches found for this product</p>
                                                            )}
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>

                                                {/* Type Toggle */}
                                                <motion.div
                                                    custom={1}
                                                    variants={formFieldVariants}
                                                    initial="hidden"
                                                    animate="visible"
                                                >
                                                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                                                        <Sparkles className="w-4 h-4 text-purple-500" />
                                                        Adjustment Type
                                                    </label>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <motion.button
                                                            type="button"
                                                            whileHover={{ scale: 1.02 }}
                                                            whileTap={{ scale: 0.98 }}
                                                            onClick={() => setType('remove')}
                                                            className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all border ${
                                                                type === 'remove'
                                                                    ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700 ring-2 ring-rose-500/20'
                                                                    : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                                            }`}
                                                        >
                                                            <ArrowDownCircle className={`w-4 h-4 ${type === 'remove' ? 'text-rose-500' : 'text-zinc-400'}`} />
                                                            Remove Stock
                                                        </motion.button>
                                                        <motion.button
                                                            type="button"
                                                            whileHover={{ scale: 1.02 }}
                                                            whileTap={{ scale: 0.98 }}
                                                            onClick={() => setType('add')}
                                                            className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all border ${
                                                                type === 'add'
                                                                    ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 ring-2 ring-emerald-500/20'
                                                                    : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                                            }`}
                                                        >
                                                            <ArrowUpCircle className={`w-4 h-4 ${type === 'add' ? 'text-emerald-500' : 'text-zinc-400'}`} />
                                                            Add Stock
                                                        </motion.button>
                                                    </div>
                                                </motion.div>

                                                {/* Quantity */}
                                                <motion.div
                                                    custom={2}
                                                    variants={formFieldVariants}
                                                    initial="hidden"
                                                    animate="visible"
                                                >
                                                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                                                        <Hash className="w-4 h-4 text-purple-500" />
                                                        Quantity
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={quantity}
                                                        onChange={(e) => setQuantity(e.target.value)}
                                                        placeholder="Enter quantity"
                                                        className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 py-2.5 px-4 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500 transition-all font-mono text-lg"
                                                    />
                                                    {selectedBatch && type === 'remove' && (
                                                        <p className="mt-1.5 text-xs text-zinc-400">
                                                            Available: <span className="font-semibold text-zinc-600 dark:text-zinc-300">{selectedBatch.remaining_quantity}</span> units
                                                        </p>
                                                    )}
                                                </motion.div>

                                                {/* Reason */}
                                                <motion.div
                                                    custom={3}
                                                    variants={formFieldVariants}
                                                    initial="hidden"
                                                    animate="visible"
                                                >
                                                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                                                        <FileText className="w-4 h-4 text-purple-500" />
                                                        Reason
                                                        <span className="text-xs font-normal text-zinc-400">(Optional)</span>
                                                    </label>
                                                    <textarea
                                                        value={reason}
                                                        onChange={(e) => setReason(e.target.value)}
                                                        rows={3}
                                                        placeholder="e.g. Broken in transit, customer return, inventory count correction..."
                                                        className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 py-2.5 px-4 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500 transition-all resize-none"
                                                    />
                                                </motion.div>

                                                {/* Error */}
                                                <AnimatePresence>
                                                    {error && (
                                                        <motion.div
                                                            initial={{ opacity: 0, y: -8 }}
                                                            animate={{ opacity: 1, y: 0 }}
                                                            exit={{ opacity: 0, y: -8 }}
                                                            className="rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-600 dark:text-red-400"
                                                        >
                                                            {error}
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </form>
                                        </div>

                                        {/* Panel Footer */}
                                        <div className="border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/80 dark:bg-zinc-800/30 px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <motion.button
                                                    whileHover={{ scale: 1.02 }}
                                                    whileTap={{ scale: 0.98 }}
                                                    type="button"
                                                    onClick={onClose}
                                                    className="flex-1 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                                >
                                                    Cancel
                                                </motion.button>
                                                <motion.button
                                                    whileHover={{ scale: 1.02 }}
                                                    whileTap={{ scale: 0.98 }}
                                                    type="submit"
                                                    form="adjustment-form"
                                                    disabled={submitting || !selectedProduct || !selectedBatch || !quantity}
                                                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 shadow-sm shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                                >
                                                    {submitting ? (
                                                        <>
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                            Creating...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Sparkles className="w-4 h-4" />
                                                            Create Adjustment
                                                        </>
                                                    )}
                                                </motion.button>
                                            </div>
                                        </div>
                                    </div>
                                </Dialog.Panel>
                            </Transition.Child>
                        </div>
                    </div>
                </div>
            </Dialog>
        </Transition>
    )
}
