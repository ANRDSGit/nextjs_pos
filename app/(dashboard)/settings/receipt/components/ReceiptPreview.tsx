'use client'

import { ReceiptSettings } from "@/app/(dashboard)/settings/types"
import Barcode from 'react-barcode'

interface ReceiptPreviewProps {
    settings: ReceiptSettings
}

export default function ReceiptPreview({ settings }: ReceiptPreviewProps) {
    const { layout, store, display } = settings
    
    // Scale mm to pixels roughly for screen display (similar to Laravel's * 3 logic)
    const pageWidth = layout.page_width || 80
    const pageMargin = layout.page_margin || 2
    const maxWidth = pageWidth * 3.78 // 1mm ~= 3.78px
    const padding = pageMargin * 3.78
    
    // Sample Data
    const sampleOrder = {
        id: 123456,
        created_at: new Date().toLocaleString(),
        user: { name: 'John Doe' },
        products_data: [
            { name: 'Sample Product 1', sku: 'SKU001', quantity: 2, price: 500.00, discount: 50.00, amount: 900.00 },
            { name: 'Sample Product 2', sku: 'SKU002', quantity: 1, price: 400.00, discount: 50.00, amount: 350.00 },
        ],
        total_amount: 1250.00,
        paid_amount: 1500.00,
        change_amount: 250.00,
        discount_amount: 150.00,
        additional_discount: 50.00
    }

    const formatCurrency = (amount: number) => {
        return amount.toFixed(2)
    }

    const currencySymbol = display.currency_symbol || 'Rs.'
    const totalDiscount = sampleOrder.discount_amount + sampleOrder.additional_discount
    const barcodeData = (display.barcode_prefix || 'RCP') + String(sampleOrder.id).padStart(6, '0')

    return (
        <div className="bg-gradient-to-b from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-900 p-6 rounded-xl flex justify-center overflow-auto min-h-[500px]">
            <div 
                style={{
                    width: `${maxWidth}px`,
                    padding: `${padding}px`,
                    fontSize: `${display.font_size}px`
                }}
                className="bg-white text-black shadow-xl font-mono leading-snug h-fit rounded-sm"
            >
                <div className="text-center space-y-1 mb-4">
                    {settings.display.show_logo && settings.display.logo && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img 
                            src={`/logos/${settings.display.logo}`} 
                            alt="Logo" 
                            style={{ maxHeight: `${settings.display.logo_height || 64}px` }}
                            className="mx-auto object-contain mb-2"
                        />
                    )}
                    <h1 className="font-bold text-lg">{settings.store.name || 'Store Name'}</h1>
                </div>

                {/* Receipt Info */}
                <div className="mb-2 space-y-0.5">
                    <div>Receipt No. : {String(sampleOrder.id).padStart(6, '0')}</div>
                    <div>{sampleOrder.created_at}</div>
                    {display.show_user && <div>User: {sampleOrder.user.name}</div>}
                    <div>Order No. {sampleOrder.id}</div>
                </div>

                {/* Products */}
                <div className="border-t border-dashed border-black pt-2 mb-2">
                    {sampleOrder.products_data.map((product, index) => (
                        <div key={index} className="mb-2">
                            <div>{product.name} {product.sku}</div>
                            <div className="flex justify-between">
                                <span>
                                    {product.quantity} pcs x ({formatCurrency(product.price)} - {formatCurrency(product.discount)})
                                </span>
                                <span>{currencySymbol} {formatCurrency(product.amount)}</span>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Summary */}
                <div className="border-t border-dashed border-black pt-2 mb-2">
                     <div>Items count : {sampleOrder.products_data.length}</div>
                </div>

                <div className="border-t border-dashed border-black pt-2 mb-2">
                     <div className="flex justify-between font-bold">
                        <span>Total :</span>
                        <span>{currencySymbol} {formatCurrency(sampleOrder.total_amount)}</span>
                     </div>
                </div>

                 {/* Payment Info */}
                 <div className="border-t border-dashed border-black pt-2 mb-2 space-y-0.5">
                     <div className="flex justify-between">
                        <span>Cash :</span>
                        <span>{currencySymbol} {formatCurrency(sampleOrder.paid_amount)}</span>
                     </div>
                     <div className="flex justify-between">
                        <span>Total Paid Amount :</span>
                        <span>{currencySymbol} {formatCurrency(sampleOrder.paid_amount)}</span>
                     </div>
                      <div className="flex justify-between">
                        <span>Change :</span>
                        <span>{currencySymbol} {formatCurrency(sampleOrder.change_amount)}</span>
                     </div>
                     {totalDiscount > 0 && (
                         <div className="flex justify-between">
                            <span>You Saved :</span>
                            <span>{currencySymbol} {formatCurrency(totalDiscount)}</span>
                         </div>
                     )}
                 </div>

                 {display.show_barcode && (
                     <div className="flex flex-col items-center my-4">
                        <Barcode 
                            value={barcodeData}
                            width={1.5}
                            height={50}
                            fontSize={12}
                            displayValue={true}
                            margin={0}
                        />
                     </div>
                 )}

                 {/* Address */}
                 {display.show_address && (
                     <div className="text-center border-t border-dashed border-black pt-2 mt-4 text-[11px] uppercase">
                        <div>{store.name}, {store.address_line_1},</div>
                        <div>{store.address_line_2}</div>
                     </div>
                 )}

                 {/* Footer */}
                 {(display.show_description) && (
                     <div className="text-center border-t border-dashed border-black pt-2 mt-2">
                        <div>{display.footer_message}</div>
                        <div>{store.phone}</div>
                     </div>
                 )}
            </div>
        </div>
    )
}
