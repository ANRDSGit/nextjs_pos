'use client'

import { useState, useEffect } from 'react'
import { getReceiptSettings, updateReceiptSettings, getAvailableLogos } from '@/app/actions/settings'
import { ReceiptSettings } from '../types'
import ReceiptPreview from './components/ReceiptPreview'
import { toast } from 'sonner'
import { FileText, Ruler, Store, Image, Eye, Save, Loader2, Check } from 'lucide-react'

const inputClass = "w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white px-4 py-3 text-sm placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 dark:focus:ring-emerald-500/30 dark:focus:border-emerald-500 transition-all duration-200"
const selectClass = "w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 dark:focus:ring-emerald-500/30 dark:focus:border-emerald-500 transition-all duration-200 appearance-none"
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"

function SettingsSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 bg-zinc-200 dark:bg-zinc-800 rounded-2xl" />
        <div className="space-y-2">
          <div className="h-7 w-48 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
          <div className="h-4 w-72 bg-zinc-200 dark:bg-zinc-800 rounded" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="h-[500px] bg-zinc-200 dark:bg-zinc-800 rounded-2xl" />
        </div>
        <div className="lg:col-span-2 space-y-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 bg-zinc-200 dark:bg-zinc-800 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  )
}

export default function ReceiptSettingsPage() {
  const [availableLogos, setAvailableLogos] = useState<string[]>([])
  const [settings, setSettings] = useState<ReceiptSettings>({
    layout: {
      custom_paper_size: false,
      print_on_roll_paper: true,
      page_width: 80,
      page_height: 297,
      paper_size: 'Thermal',
      page_margin: 2
    },
    store: {
      name: '',
      address_line_1: '',
      address_line_2: '',
      phone: ''
    },
    display: {
      show_address: true,
      show_description: true,
      show_user: true,
      show_barcode: true,
      currency_symbol: 'Rs.',
      footer_message: '',
      barcode_prefix: 'RCP',
      font_size: 12
    }
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    async function load() {
      const [data, logosRes] = await Promise.all([
        getReceiptSettings(),
        getAvailableLogos()
      ])
      setSettings(data)
      if(logosRes.success) setAvailableLogos(logosRes.data)
      setIsLoading(false)
    }
    load()
  }, [])

  const handleLayoutChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    const checked = (e.target as HTMLInputElement).checked

    setSettings(prev => {
        const layout = { ...prev.layout }
        
        if (name === 'custom_paper_size') {
            layout.custom_paper_size = checked
            if (checked) {
                layout.print_on_roll_paper = false
                layout.paper_size = 'Custom'
            } else {
                layout.print_on_roll_paper = true
                layout.paper_size = 'Thermal'
            }
        } else if (name === 'print_on_roll_paper') {
            layout.print_on_roll_paper = checked
        } else if (name === 'paper_size') {
             layout.paper_size = value
             if (value === 'Thermal') { layout.page_width = 80; layout.page_height = 297; }
             if (value === 'A4') { layout.page_width = 210; layout.page_height = 297; }
             if (value === 'A5') { layout.page_width = 148; layout.page_height = 210; }
             if (value === 'Letter') { layout.page_width = 216; layout.page_height = 279; }
             
             (layout as Record<string, string | number | boolean>)[name] = type === 'number' ? Number(value) : value
        } else {
             (layout as Record<string, string | number | boolean>)[name] = type === 'number' ? Number(value) : value
        }

        return { ...prev, layout }
    })
  }

  const handleStoreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const { name, value } = e.target
      setSettings(prev => ({
          ...prev,
          store: { ...prev.store, [name]: value }
      }))
  }

  const handleDisplayChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    const checked = (e.target as HTMLInputElement).checked

    setSettings(prev => ({
        ...prev,
        display: {
            ...prev.display,
            [name]: type === 'checkbox' ? checked : (type === 'number' ? Number(value) : value)
        }
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const result = await updateReceiptSettings(settings)
    setIsSaving(false)
    if (result.success) {
      toast.success('Receipt settings updated successfully')
    } else {
      toast.error('Failed to update receipt settings')
    }
  }

  const displayFieldLabels: Record<string, string> = {
    show_address: 'Store Address',
    show_description: 'Item Description',
    show_user: 'Cashier Name',
    show_barcode: 'Barcode',
    show_logo: 'Logo',
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[1600px] mx-auto px-6 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 dark:from-amber-500/20 dark:to-orange-500/20 border border-amber-200/50 dark:border-amber-500/20">
            <FileText className="w-6 h-6 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">Receipt Template</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Customize receipt layout, store information, and display options</p>
          </div>
        </div>

        {isLoading ? (
          <SettingsSkeleton />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Left Column: Preview */}
            <div className="lg:col-span-1 hidden lg:block sticky top-6">
              <div className="bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                  <div className="flex items-center gap-3">
                    <Eye className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                    <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Live Preview</h2>
                  </div>
                </div>
                <div className="p-4">
                  <ReceiptPreview settings={settings} />
                </div>
              </div>
            </div>

            {/* Right Column: Settings Form */}
            <div className="lg:col-span-2">
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Layout Settings */}
                <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
                  <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                    <div className="flex items-center gap-3">
                      <Ruler className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                      <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Layout Settings</h2>
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Toggle Options */}
                      <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-100 dark:border-zinc-800">
                        <div>
                          <label htmlFor="custom_paper_size" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Custom Paper Size</label>
                          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">Define custom dimensions</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.layout.custom_paper_size}
                          onClick={() => {
                            const synth = { target: { name: 'custom_paper_size', type: 'checkbox', checked: !settings.layout.custom_paper_size, value: '' } } as React.ChangeEvent<HTMLInputElement>
                            handleLayoutChange(synth)
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out ${
                            settings.layout.custom_paper_size ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'
                          }`}
                        >
                          <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform duration-300 ease-in-out ${
                            settings.layout.custom_paper_size ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-100 dark:border-zinc-800">
                        <div>
                          <label htmlFor="print_on_roll_paper" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Thermal Roll</label>
                          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">Use continuous roll paper</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.layout.print_on_roll_paper}
                          disabled={settings.layout.custom_paper_size}
                          onClick={() => {
                            const synth = { target: { name: 'print_on_roll_paper', type: 'checkbox', checked: !settings.layout.print_on_roll_paper, value: '' } } as React.ChangeEvent<HTMLInputElement>
                            handleLayoutChange(synth)
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out disabled:opacity-40 disabled:cursor-not-allowed ${
                            settings.layout.print_on_roll_paper ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'
                          }`}
                        >
                          <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform duration-300 ease-in-out ${
                            settings.layout.print_on_roll_paper ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>

                      <div>
                        <label className={labelClass}>Paper Size</label>
                        <select name="paper_size" value={settings.layout.paper_size} onChange={handleLayoutChange} className={selectClass}>
                          <option value="Thermal">Thermal (80mm)</option>
                          <option value="A4">A4</option>
                          <option value="A5">A5</option>
                          <option value="Letter">Letter</option>
                          <option value="Custom">Custom</option>
                        </select>
                      </div>

                      <div>
                        <label className={labelClass}>Page Margin (mm)</label>
                        <input type="number" name="page_margin" value={settings.layout.page_margin} onChange={handleLayoutChange} className={inputClass} />
                      </div>

                      <div>
                        <label className={labelClass}>Page Width (mm)</label>
                        <input type="number" name="page_width" value={settings.layout.page_width} onChange={handleLayoutChange} disabled={!settings.layout.custom_paper_size} className={inputClass + " disabled:opacity-40 disabled:cursor-not-allowed"} />
                      </div>

                      <div>
                        <label className={labelClass}>Page Height (mm)</label>
                        <input type="number" name="page_height" value={settings.layout.page_height} onChange={handleLayoutChange} disabled={!settings.layout.custom_paper_size} className={inputClass + " disabled:opacity-40 disabled:cursor-not-allowed"} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Store Information */}
                <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
                  <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                    <div className="flex items-center gap-3">
                      <Store className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                      <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Store Information</h2>
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="md:col-span-2">
                        <label className={labelClass}>Store Name</label>
                        <input name="name" value={settings.store.name} onChange={handleStoreChange} placeholder="Your store name" className={inputClass + " uppercase"} />
                      </div>
                      <div>
                        <label className={labelClass}>Address Line 1</label>
                        <input name="address_line_1" value={settings.store.address_line_1} onChange={handleStoreChange} placeholder="Street address" className={inputClass + " uppercase"} />
                      </div>
                      <div>
                        <label className={labelClass}>Address Line 2</label>
                        <input name="address_line_2" value={settings.store.address_line_2} onChange={handleStoreChange} placeholder="City, State" className={inputClass + " uppercase"} />
                      </div>
                      <div>
                        <label className={labelClass}>Phone Number</label>
                        <input name="phone" value={settings.store.phone} onChange={handleStoreChange} placeholder="+1 (555) 000-0000" className={inputClass} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Receipt Logo */}
                <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
                  <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                    <div className="flex items-center gap-3">
                      <Image className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                      <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Receipt Logo</h2>
                    </div>
                  </div>
                  <div className="p-6 space-y-5">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-100 dark:border-zinc-800">
                      <div>
                        <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Show Logo on Receipt</label>
                        <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">Display your brand logo at the top</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.display.show_logo || false}
                        onClick={() => setSettings(prev => ({ ...prev, display: { ...prev.display, show_logo: !prev.display.show_logo } }))}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out ${
                          settings.display.show_logo ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'
                        }`}
                      >
                        <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform duration-300 ease-in-out ${
                          settings.display.show_logo ? 'translate-x-5' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>

                    {settings.display.show_logo && (
                      <div className="space-y-4">
                        <label className={labelClass}>Select Logo</label>
                        {availableLogos.length === 0 ? (
                          <div className="p-6 rounded-xl border-2 border-dashed border-zinc-200 dark:border-zinc-700 text-center">
                            <Image className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                            <p className="text-sm text-zinc-500 dark:text-zinc-400">No logos found</p>
                            <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">Add images to <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-xs">public/logos</code></p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 gap-3">
                            {availableLogos.map((logo) => (
                              <div
                                key={logo}
                                onClick={() => setSettings(prev => ({
                                  ...prev,
                                  display: { ...prev.display, logo: logo }
                                }))}
                                className={`cursor-pointer rounded-xl p-3 flex items-center justify-center aspect-square relative transition-all duration-200 ${
                                  settings.display.logo === logo
                                    ? 'border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10 shadow-sm shadow-emerald-500/20'
                                    : 'border-2 border-zinc-200 dark:border-zinc-700 hover:border-emerald-300 dark:hover:border-emerald-500/40 hover:shadow-sm'
                                }`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={`/logos/${logo}`} alt={logo} className="max-w-full max-h-full object-contain" />
                                {settings.display.logo === logo && (
                                  <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                                    <Check className="w-3 h-3 text-white" />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Logo Height</label>
                            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-lg">{settings.display.logo_height || 64}px</span>
                          </div>
                          <input
                            type="range"
                            name="logo_height"
                            min="20"
                            max="200"
                            step="4"
                            value={settings.display.logo_height || 64}
                            onChange={handleDisplayChange}
                            className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer dark:bg-zinc-700 accent-emerald-600"
                          />
                          <div className="flex justify-between text-xs text-zinc-400 mt-1">
                            <span>20px</span>
                            <span>200px</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Display Options */}
                <div className="group bg-white dark:bg-zinc-900/50 backdrop-blur-sm rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
                  <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-800/30">
                    <div className="flex items-center gap-3">
                      <Eye className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                      <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">Display Options</h2>
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Visibility Toggles */}
                      <div className="space-y-3">
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Visible Sections</p>
                        {['show_address', 'show_description', 'show_user', 'show_barcode', 'show_logo'].map(field => (
                          <div key={field} className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-100 dark:border-zinc-800 hover:border-zinc-200 dark:hover:border-zinc-700 transition-colors">
                            <label htmlFor={field} className="text-sm text-zinc-700 dark:text-zinc-300">
                              {displayFieldLabels[field] || field.replace('show_', '').replace('_', ' ')}
                            </label>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={(settings.display as unknown as Record<string, boolean>)[field]}
                              onClick={() => {
                                setSettings(prev => ({
                                  ...prev,
                                  display: { ...prev.display, [field]: !(prev.display as unknown as Record<string, boolean>)[field] }
                                }))
                              }}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out ${
                                (settings.display as unknown as Record<string, boolean>)[field] ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'
                              }`}
                            >
                              <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-300 ease-in-out ${
                                (settings.display as unknown as Record<string, boolean>)[field] ? 'translate-x-4' : 'translate-x-0'
                              }`} />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Text Fields */}
                      <div className="space-y-4">
                        <div>
                          <label className={labelClass}>Currency Symbol</label>
                          <input name="currency_symbol" value={settings.display.currency_symbol} onChange={handleDisplayChange} placeholder="Rs." className={inputClass} />
                        </div>
                        <div>
                          <label className={labelClass}>Barcode Prefix</label>
                          <input name="barcode_prefix" value={settings.display.barcode_prefix} onChange={handleDisplayChange} placeholder="RCP" className={inputClass + " font-mono"} />
                        </div>
                        <div>
                          <label className={labelClass}>Font Size (px)</label>
                          <input type="number" name="font_size" value={settings.display.font_size} onChange={handleDisplayChange} className={inputClass} />
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label className={labelClass}>Footer Message</label>
                        <textarea name="footer_message" value={settings.display.footer_message} onChange={handleDisplayChange} rows={2} placeholder="Thank you for your purchase!" className={inputClass + " resize-none"} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Save Button */}
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-sm"
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
