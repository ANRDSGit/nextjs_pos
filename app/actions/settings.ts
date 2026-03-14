'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import fs from 'fs'
import path from 'path'
import { GeneralSettings, BusinessSettings, ReceiptSettings } from '@/app/(dashboard)/settings/types'

type SettingsRow = { name: string; payload: string }

async function ensureSettingsTableExists() {
  // In production you should run sql/settings/002_settings_table.sql.
  await prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS \`tbl_settings\` (
      \`id\` INT NOT NULL AUTO_INCREMENT,
      \`group\` VARCHAR(64) NOT NULL,
      \`name\` VARCHAR(191) NOT NULL,
      \`payload\` LONGTEXT NOT NULL,
      \`created_at\` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`group_name\` (\`group\`, \`name\`),
      KEY \`idx_settings_group\` (\`group\`),
      KEY \`idx_settings_name\` (\`name\`)
    );
  `
}

function asSettingsRows(rows: unknown): SettingsRow[] {
  if (!Array.isArray(rows)) return []

  return rows
    .map((r) => {
      if (Array.isArray(r)) {
        const name = r[0]
        const payload = r[1]
        if (typeof name === 'string' && typeof payload === 'string') return { name, payload }
        return null
      }

      if (r && typeof r === 'object') {
        const rec = r as Record<string, unknown>
        const name = rec.name
        const payload = rec.payload
        if (typeof name === 'string' && typeof payload === 'string') return { name, payload }
      }
      return null
    })
    .filter((v): v is SettingsRow => v != null)
}

async function getSettingsGroup(group: string): Promise<SettingsRow[]> {
  await ensureSettingsTableExists()
  const rows = await prisma.$queryRaw`
    SELECT \`name\`, \`payload\`
    FROM \`tbl_settings\`
    WHERE \`group\` = ${group}
  `
  return asSettingsRows(rows)
}

async function upsertSetting(group: string, name: string, value: unknown) {
  await ensureSettingsTableExists()
  const payload = JSON.stringify(value)
  await prisma.$executeRaw`
    INSERT INTO \`tbl_settings\` (\`group\`, \`name\`, \`payload\`)
    VALUES (${group}, ${name}, ${payload})
    ON DUPLICATE KEY UPDATE
      \`payload\` = VALUES(\`payload\`),
      \`updated_at\` = CURRENT_TIMESTAMP
  `
}

export async function getAvailableLogos() {
  try {
    const logosDir = path.join(process.cwd(), 'public', 'logos')
    
    if (!fs.existsSync(logosDir)) {
        return { success: true, data: [] }
    }

    const files = fs.readdirSync(logosDir)
    // Filter for common image extensions
    const images = files.filter(file => /\.(png|jpg|jpeg|webp|svg)$/i.test(file))
    
    return { success: true, data: images }
  } catch (error) {
    console.error('Error scanning logos directory:', error)
    return { success: false, data: [] }
  }
}

// --- General Settings ---

export async function getGeneralSettings(): Promise<GeneralSettings> {
  try {
    const settings = await getSettingsGroup('general')

    const initial: GeneralSettings = {
      site_name: 'LightPOS',
      site_active: true
    }

    settings.forEach(s => {
      if (s.name === 'site_name') initial.site_name = JSON.parse(s.payload)
      if (s.name === 'site_active') initial.site_active = JSON.parse(s.payload)
    })

    return initial

  } catch (error) {
    console.error('Failed to fetch general settings:', error)
    return { site_name: 'LightPOS', site_active: true } // Fallback
  }
}

export async function updateGeneralSettings(data: GeneralSettings) {
  try {
    const group = 'general'
    
    await upsertSetting(group, 'site_name', data.site_name)
    await upsertSetting(group, 'site_active', data.site_active)

    revalidatePath('/settings/general')
    return { success: true }
  } catch (error) {
    console.error('Failed to update general settings:', error)
    return { success: false, error: 'Failed to update settings' }
  }
}

// --- Business Settings ---

export async function getBusinessSettings(): Promise<BusinessSettings> {
  try {
    const settings = await getSettingsGroup('business')

    // Default values
    const initial: BusinessSettings = {
      business_name: '',
      business_type: '',
      contact_number: '',
      email_address: '',
      address: '',
      country_id: undefined,
      currency: 'USD',
      timezone: 'UTC',

      vat_reclaimable_default: true,
      supplier_invoice_charge_allocation_default: 'BY_VALUE',
    }

    settings.forEach(s => {
      // Helper to safely parse JSON
      const val = JSON.parse(s.payload)
      
      switch (s.name) {
        case 'business_name': initial.business_name = val; break;
        case 'business_type': initial.business_type = val; break;
        case 'contact_number': initial.contact_number = val; break;
        case 'email_address': initial.email_address = val; break;
        case 'address': initial.address = val; break;
        case 'country_id': initial.country_id = val; break;
        case 'currency': initial.currency = val; break;
        case 'timezone': initial.timezone = val; break;
        case 'vat_reclaimable_default': initial.vat_reclaimable_default = Boolean(val); break;
        case 'supplier_invoice_charge_allocation_default':
          initial.supplier_invoice_charge_allocation_default = (String(val) as any) || 'BY_VALUE';
          break;
      }
    })

    return initial

  } catch (error) {
    console.error('Failed to fetch business settings:', error)
    return {
        business_name: '',
        business_type: '',
        contact_number: '',
        email_address: '',
        address: '',
        currency: 'USD',
        timezone: 'UTC',
        vat_reclaimable_default: true,
        supplier_invoice_charge_allocation_default: 'BY_VALUE',
    }
  }
}

export async function updateBusinessSettings(data: BusinessSettings) {
    try {
        const group = 'business'
        const entries = Object.entries(data)

        for (const [name, value] of entries) {
      await upsertSetting(group, name, value)
        }

        revalidatePath('/settings/business')
        return { success: true }
    } catch (error) {
        console.error('Failed to update business settings:', error)
        return { success: false, error: 'Failed to update settings' }
    }
}

// --- Receipt Settings ---

export async function getReceiptSettings(): Promise<ReceiptSettings> {
    try {
    const settings = await getSettingsGroup('receipt')

        // Default values matching Laravel
        const initial: ReceiptSettings = {
            layout: {
                custom_paper_size: false,
                print_on_roll_paper: true,
                page_width: 80,
                page_height: 297,
                paper_size: 'Thermal',
                page_margin: 2
            },
            store: {
                name: 'H A S TRADERS',
                address_line_1: 'IMADUWA ROAD',
                address_line_2: 'YAKALAMULLA',
                phone: '0777576745'
            },
            display: {
                show_address: true,
                show_description: true,
                show_user: true,
                show_barcode: true,
                show_logo: false,
                logo: '',
                currency_symbol: 'Rs.',
                footer_message: 'Thank You, Come Again',
                barcode_prefix: 'RCP',
                font_size: 12
            }
        }

        settings.forEach(s => {
            const val = JSON.parse(s.payload)
            if (s.name === 'layout') initial.layout = { ...initial.layout, ...val }
            if (s.name === 'store') initial.store = { ...initial.store, ...val }
            if (s.name === 'display') initial.display = { ...initial.display, ...val }
        })

        return initial

    } catch (error) {
        console.error('Failed to fetch receipt settings:', error)
        return {
             layout: {
                custom_paper_size: false,
                print_on_roll_paper: true,
                page_width: 80,
                page_height: 297,
                paper_size: 'Thermal',
                page_margin: 2
            },
            store: {
                name: 'H A S TRADERS',
                address_line_1: 'IMADUWA ROAD',
                address_line_2: 'YAKALAMULLA',
                phone: '0777576745'
            },
            display: {
                show_address: true,
                show_description: true,
                show_user: true,
                show_barcode: true,
                show_logo: false,
                logo: '',
                currency_symbol: 'Rs.',
                footer_message: 'Thank You, Come Again',
                barcode_prefix: 'RCP',
                font_size: 12
            }
        }
    }
}

export async function updateReceiptSettings(data: ReceiptSettings) {
    try {
        const group = 'receipt'
        
        // We store entire objects as JSON strings for 'receipt' group to match structure better
        // The Laravel app does `config(['receipt' => $data])` effectively or similar.
        // But our `settings` table is key-value. 
        // Best approach for `settings` table structure:
        // group='receipt', name='layout', payload=JSON
        // group='receipt', name='store', payload=JSON
        // group='receipt', name='display', payload=JSON

        await upsertSetting(group, 'layout', data.layout)
        await upsertSetting(group, 'store', data.store)
        await upsertSetting(group, 'display', data.display)

        revalidatePath('/settings/receipt')
        return { success: true }
    } catch (error) {
        console.error('Failed to update receipt settings:', error)
        return { success: false, error: 'Failed to update receipt settings' }
    }
}

