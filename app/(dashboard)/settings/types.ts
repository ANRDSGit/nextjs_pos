export interface GeneralSettings {
  site_name: string
  site_active: boolean
}

export interface BusinessSettings {
  business_name: string
  business_type: string
  contact_number: string
  email_address: string
  address: string
  country_id?: number
  currency: string
  timezone: string

  // Purchases / Inventory costing defaults
  vat_reclaimable_default?: boolean
  supplier_invoice_charge_allocation_default?: 'BY_VALUE' | 'BY_QTY'
}

export interface ReceiptSettings {
    layout: {
        custom_paper_size: boolean
        print_on_roll_paper: boolean
        page_width: number
        page_height: number
        paper_size: string
        page_margin: number
    }
    store: {
        name: string
        address_line_1: string
        address_line_2: string
        phone: string
    }
    display: {
        show_address: boolean
        show_description: boolean
        show_user: boolean
        show_barcode: boolean
        show_logo?: boolean
        logo?: string
        logo_height?: number
        currency_symbol: string
        footer_message: string
        barcode_prefix: string
        font_size: number
    }
}
