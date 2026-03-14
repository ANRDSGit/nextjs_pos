'use client'

import { Fragment, useState, useRef, useCallback } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { ArrowUpTrayIcon, DocumentArrowDownIcon, XMarkIcon, ExclamationTriangleIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import { CSVRow, ImportResult, ImportError } from '@/app/actions/import-sales'

interface ImportSalesModalProps {
    isOpen: boolean
    onClose: () => void
    onImportSuccess: () => void
    userId: number
}

export default function ImportSalesModal({ isOpen, onClose, onImportSuccess, userId }: ImportSalesModalProps) {
    const [file, setFile] = useState<File | null>(null)
    const [isUploading, setIsUploading] = useState(false)
    const [progress, setProgress] = useState(0)
    const [result, setResult] = useState<ImportResult | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const resetState = () => {
        setFile(null)
        setIsUploading(false)
        setProgress(0)
        setResult(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const handleClose = () => {
        if (isUploading) return // Prevent closing while uploading
        onClose()
        setTimeout(resetState, 300) // Reset after animation
    }

    const handleDownloadSample = () => {
        const headers = ['order_number', 'customer_email', 'product_sku', 'product_name', 'quantity', 'unit_price', 'discount', 'payment_method', 'created_at']
        const sampleRow = ['ORD-001', 'customer@example.com', 'SKU123', 'Sample Product', '2', '150.00', '0', 'cash', '2023-10-27']
        
        const csvContent = [
            headers.join(','),
            sampleRow.join(',')
        ].join('\n')

        const blob = new Blob([csvContent], { type: 'text/csv' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'sales_import_sample.csv'
        document.body.appendChild(a)
        a.click()
        URL.revokeObjectURL(url)
        document.body.removeChild(a)
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setFile(e.target.files[0])
            setResult(null)
            setProgress(0)
        }
    }

    const parseCSV = (text: string): CSVRow[] => {
        const lines = text.split('\n').filter(line => line.trim() !== '')
        if (lines.length < 2) return []

        const headers = lines[0].split(',').map(h => h.trim())
        const rows: CSVRow[] = []

        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim())
            // Basic mapping assume order matches headers derived from sample
            // A more robust parser would map headers to indices. 
            // For this simple implementation, let's assume standard column order OR map by header name.
            
            const row: any = {}
            headers.forEach((header, index) => {
                row[header] = values[index]
            })
            
            rows.push(row as CSVRow)
        }
        return rows
    }

    const handleUpload = async () => {
        if (!file) return

        setIsUploading(true)
        setProgress(10) // Started

        try {
            const text = await file.text()
            const rows = parseCSV(text)
            
            setProgress(30) // Parsed

            // Dynamically import the server action to avoid bundling issues if any
            const { processImport } = await import('@/app/actions/import-sales')
            
            // Simulate progress for UX
            const progressInterval = setInterval(() => {
                setProgress(prev => Math.min(prev + 5, 90))
            }, 100)

            const res = await processImport(rows, userId)
            
            clearInterval(progressInterval)
            setProgress(100)
            setResult(res)

            if (res.success && res.failed === 0) {
                setTimeout(() => {
                    onImportSuccess()
                    handleClose()
                }, 1500)
            }
        } catch (error) {
            console.error(error)
            setResult({
                success: false,
                processed: 0,
                succeeded: 0,
                failed: 0,
                errors: [{ row: 0, error: 'Failed to process file. Please check format.', data: {} as any }]
            })
        } finally {
            setIsUploading(false)
        }
    }

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-50" onClose={handleClose}>
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/70" />
                </Transition.Child>

                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4 text-center">
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-300"
                            enterFrom="opacity-0 scale-95"
                            enterTo="opacity-100 scale-100"
                            leave="ease-in duration-200"
                            leaveFrom="opacity-100 scale-100"
                            leaveTo="opacity-0 scale-95"
                        >
                            <Dialog.Panel className="w-full max-w-2xl transform overflow-hidden rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-left align-middle shadow-xl transition-all">
                                <div className="flex justify-between items-start mb-4">
                                    <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-zinc-100">
                                        Import Sales from CSV
                                    </Dialog.Title>
                                    <button onClick={handleClose} className="text-zinc-400 hover:text-white">
                                        <XMarkIcon className="w-6 h-6" />
                                    </button>
                                </div>

                                <div className="space-y-6">
                                    {/* Instructions & Sample */}
                                    <div className="bg-zinc-800/50 p-4 rounded-lg text-sm text-zinc-300 space-y-2">
                                        <p>Upload a CSV file to import past sales data.</p>
                                        <div className="flex items-center gap-2">
                                            <span className="text-zinc-400">Required columns:</span>
                                            <code className="bg-zinc-800 px-1 py-0.5 rounded text-xs font-mono">order_number, quantity, unit_price</code>
                                        </div>
                                        <button 
                                            onClick={handleDownloadSample}
                                            className="flex items-center gap-1 text-blue-400 hover:text-blue-300 text-sm mt-2 font-medium"
                                        >
                                            <DocumentArrowDownIcon className="w-4 h-4" />
                                            Download Sample CSV
                                        </button>
                                    </div>

                                    {/* Upload Area */}
                                    <div 
                                        className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                                            file ? 'border-blue-500 bg-blue-500/5' : 'border-zinc-700 hover:border-zinc-500 hover:bg-zinc-800/50'
                                        }`}
                                        onClick={() => !isUploading && fileInputRef.current?.click()}
                                    >
                                        <input 
                                            type="file" 
                                            ref={fileInputRef} 
                                            className="hidden" 
                                            accept=".csv" 
                                            onChange={handleFileChange}
                                            disabled={isUploading}
                                        />
                                        
                                        {file ? (
                                            <div className="space-y-2">
                                                <div className="text-zinc-200 font-medium">{file.name}</div>
                                                <div className="text-zinc-500 text-sm">{(file.size / 1024).toFixed(1)} KB</div>
                                                {!isUploading && !result && (
                                                    <div className="text-blue-400 text-sm mt-2">Click to change file</div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="space-y-2 cursor-pointer">
                                                <ArrowUpTrayIcon className="w-10 h-10 text-zinc-500 mx-auto" />
                                                <div className="text-zinc-300 font-medium">Click to upload or drag and drop</div>
                                                <div className="text-zinc-500 text-sm">CSV files only</div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Progress Bar */}
                                    {isUploading && (
                                        <div className="w-full bg-zinc-800 rounded-full h-2.5 overflow-hidden">
                                            <div 
                                                className="bg-blue-600 h-2.5 rounded-full transition-all duration-300" 
                                                style={{ width: `${progress}%` }}
                                            ></div>
                                        </div>
                                    )}

                                    {/* Results */}
                                    {result && (
                                        <div className={`p-4 rounded-lg border ${result.failed === 0 ? 'bg-green-900/20 border-green-800' : 'bg-red-900/20 border-red-800'}`}>
                                            <div className="flex items-center gap-3 mb-2">
                                                {result.failed === 0 ? (
                                                    <CheckCircleIcon className="w-6 h-6 text-green-500" />
                                                ) : (
                                                    <ExclamationTriangleIcon className="w-6 h-6 text-red-500" />
                                                )}
                                                <div>
                                                    <h4 className={`font-medium ${result.failed === 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                        {result.failed === 0 ? 'Import Successful' : 'Import Finished with Errors'}
                                                    </h4>
                                                    <div className="text-sm text-zinc-400 mt-1">
                                                        Processed {result.processed} rows. <span className="text-green-400">{result.succeeded} succeeded</span>, <span className="text-red-400">{result.failed} failed</span>.
                                                    </div>
                                                </div>
                                            </div>

                                            {result.errors.length > 0 && (
                                                <div className="mt-4 max-h-40 overflow-auto border-t border-red-800/50 pt-2">
                                                    <table className="w-full text-left text-sm">
                                                        <thead className="text-red-300 font-medium">
                                                            <tr>
                                                                <th className="pb-2">Row</th>
                                                                <th className="pb-2">Error</th>
                                                                <th className="pb-2">Data</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="text-red-200">
                                                            {result.errors.map((err, i) => (
                                                                <tr key={i} className="border-b border-red-800/30 last:border-0">
                                                                    <td className="py-1 align-top w-16">#{err.row}</td>
                                                                    <td className="py-1 align-top">{err.error}</td>
                                                                    <td className="py-1 text-xs font-mono align-top opacity-75 truncate max-w-[200px]">
                                                                        {JSON.stringify(err.data)}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Footer Actions */}
                                    <div className="flex justify-end gap-3 mt-6">
                                        <button
                                            onClick={handleClose}
                                            disabled={isUploading}
                                            className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
                                        >
                                            {result && result.failed === 0 ? 'Close' : 'Cancel'}
                                        </button>
                                        <button
                                            onClick={handleUpload}
                                            disabled={!file || isUploading || (result?.failed === 0)}
                                            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {isUploading ? 'Importing...' : 'Start Import'}
                                        </button>
                                    </div>
                                </div>
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    )
}
