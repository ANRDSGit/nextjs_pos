# Purchase Order System - Implementation Guide

## Overview
This implementation adds a complete Purchase Order (PO) system to the furniture shop POS application. Users can create purchase orders for suppliers, manage them, print them using customizable templates, and convert them directly into Goods Received Notes (GRN) for seamless inventory management.

## Features Implemented

### 1. Database Schema
- **Purchase Orders Table** (`tbl_purchase_orders`)
  - PO number generation (format: `PO-YYYY-####`)
  - Supplier relationship
  - Order and expected delivery dates
  - Status management (DRAFT, PENDING, APPROVED, PARTIALLY_RECEIVED, RECEIVED, CANCELLED)
  - Financial tracking (subtotal, tax, total)
  - Notes and terms
  - Approval tracking

- **Purchase Order Items Table** (`tbl_purchase_order_items`)
  - Links to products or product variations
  - Quantity and cost tracking
  - Item-level notes

### 2. Document Templates
- **Purchase Order Template** added to document templates system
  - Built using GrapeJS format for easy customization
  - Professional layout with company info, supplier details, itemized list
  - Includes totals, notes, and terms sections
  - Template type: `purchase_order`

### 3. Server Actions (`app/actions/purchase-orders.ts`)
- `getPurchaseOrders()` - List all POs with pagination and filtering
- `getPurchaseOrder(id)` - Get single PO with all items
- `getSupplierProducts(supplierId)` - Get all products/variations for a supplier
- `generatePONumber()` - Auto-generate next PO number
- `createPurchaseOrder()` - Create new PO
- `updatePurchaseOrder()` - Edit draft POs
- `updatePurchaseOrderStatus()` - Change PO status
- `deletePurchaseOrder()` - Delete draft POs
- `convertPOToGRNData()` - Convert PO to GRN format for pre-filling

### 4. User Interface Components

#### Purchase Orders List Page (`/purchase-orders`)
- View all purchase orders in a table
- Search by PO number or supplier name
- Filter by status
- Status badges with color coding
- Quick actions: View, Print

#### Create Purchase Order Page (`/purchase-orders/create`)
- **Step 1**: Select supplier
- **Step 2**: Add items from supplier's product catalog
  - Shows all products and variations the supplier provides
  - Displays SKU, variations (size/color/material), and cost
  - Click to add items to order
- **Step 3**: Adjust quantities and costs
  - Inline editing of quantities
  - Adjust unit costs if needed
  - Real-time total calculations
- **Step 4**: Add notes and terms
  - Optional delivery notes
  - Payment terms and conditions
- Auto-calculated totals (subtotal, tax, grand total)

#### Purchase Order Detail Page (`/purchase-orders/[id]`)
- Complete PO information display
- Supplier details
- Itemized list with quantities and costs
- Status-based actions:
  - **DRAFT**: Approve or Cancel
  - **APPROVED/PENDING**: Convert to GRN
  - All statuses: Print
- Notes and terms display

### 5. PO to GRN Conversion
The system provides seamless conversion from Purchase Orders to Goods Received Notes:

#### How It Works:
1. From a PO detail page, click "Convert to GRN"
2. System pre-fills GRN form with:
   - Supplier information
   - All ordered items with quantities
   - Unit costs and suggested prices
   - Item details (SKU, variations)
3. User can then:
   - Adjust received quantities
   - Add rejected quantities
   - Modify costs/prices if needed
   - Add remarks for each item
4. Save GRN with all stock movements automatically created

#### Technical Implementation:
- `convertPOToGRNData()` action prepares PO data in GRN format
- Data stored in `sessionStorage` as `grn_from_po`
- GRN create modal checks for this data on mount
- Pre-fills all fields automatically
- Clears sessionStorage after reading

### 6. Navigation
- Added "Purchase Orders" menu item under Purchases section in sidebar
- Located between Suppliers and GRN for logical workflow

## Database Setup

### Step 1: Run SQL Scripts
Execute the following SQL files in order:

```sql
-- 1. Update document templates table to support purchase_order type
SOURCE sql/settings/001_document_templates.sql;

-- 2. Create purchase order tables
SOURCE sql/purchase-orders/001_purchase_orders_tables.sql;

-- 3. Insert default PO template
SOURCE sql/purchase-orders/002_purchase_order_template.sql;
```

### Step 2: Verify Schema
After running migrations, verify the tables exist:

```sql
SHOW TABLES LIKE 'tbl_purchase%';
SELECT * FROM tbl_document_templates WHERE template_type = 'purchase_order';
```

## Usage Workflow

### Creating a Purchase Order

1. **Navigate to Purchase Orders**
   - Click "Purchases" → "Purchase Orders" in sidebar
   - Click "New Purchase Order" button

2. **Select Supplier**
   - Choose supplier from dropdown
   - System loads all products that supplier provides

3. **Add Items**
   - Browse supplier's product catalog
   - Click items to add them to order
   - Products show with variations, SKU, and cost

4. **Configure Order**
   - Set quantities for each item
   - Adjust costs if negotiated
   - Set expected delivery date (optional)
   - Add notes and terms

5. **Create**
   - Click "Create Purchase Order"
   - System generates PO number automatically
   - Status set to DRAFT

### Approving a Purchase Order

1. Open PO detail page
2. Review all information
3. Click "Approve" button
4. Status changes to APPROVED
5. PO is now ready for receiving

### Converting PO to GRN

1. **From Approved PO**
   - Open PO detail page
   - Click "Convert to GRN" button

2. **GRN Form Auto-Fills**
   - Supplier already selected
   - All items pre-loaded with:
     - Ordered quantities
     - Unit costs
     - Product details
   - Expected quantities set to ordered quantities

3. **Adjust as Needed**
   - Modify received quantities to match actual delivery
   - Add rejected quantities for damaged/incorrect items
   - Update costs if there were changes
   - Add remarks for discrepancies

4. **Save GRN**
   - Click "Finalize GRN"
   - Stock automatically updated
   - PO status updated to PARTIALLY_RECEIVED or RECEIVED

### Printing Purchase Orders

1. Open PO detail page
2. Click "Print" button
3. System uses GrapeJS template to render
4. Professional PDF-ready format
5. Can customize template in Settings

## File Structure

```
nextjs_pos/
├── prisma/
│   └── schema.prisma (updated with PO models)
├── sql/
│   ├── settings/
│   │   └── 001_document_templates.sql (updated)
│   └── purchase-orders/
│       ├── 001_purchase_orders_tables.sql
│       └── 002_purchase_order_template.sql
├── app/
│   ├── actions/
│   │   └── purchase-orders.ts (new)
│   └── (dashboard)/
│       ├── purchase-orders/
│       │   ├── page.tsx (list)
│       │   ├── PurchaseOrderClient.tsx
│       │   ├── create/
│       │   │   └── page.tsx
│       │   ├── [id]/
│       │   │   ├── page.tsx
│       │   │   └── PurchaseOrderDetail.tsx
│       │   └── components/
│       │       └── PurchaseOrderForm.tsx
│       └── grn/
│           ├── create/
│           │   └── page.tsx (new)
│           └── components/
│               └── CreateGRNModal.tsx (updated)
└── components/
    └── Layout/
        └── Sidebar.tsx (updated)
```

## Configuration

### PO Number Format
Default format: `PO-YYYY-####` (e.g., `PO-2026-0001`)
- Resets annually
- Auto-increments within year
- Modify in `generatePONumber()` function if needed

### Default Terms
Default payment terms: "Payment due within 30 days"
- Set in `PurchaseOrderForm.tsx`
- Can be edited per PO

### Status Workflow
```
DRAFT → PENDING → APPROVED → PARTIALLY_RECEIVED → RECEIVED
                      ↓
                  CANCELLED
```

- **DRAFT**: Initial state, can edit/delete
- **PENDING**: Awaiting approval
- **APPROVED**: Ready for ordering/receiving
- **PARTIALLY_RECEIVED**: Some items received via GRN
- **RECEIVED**: All items received
- **CANCELLED**: Order cancelled

## API Reference

### getPurchaseOrders(params)
```typescript
interface GetPurchaseOrdersParams {
  page?: number
  limit?: number
  search?: string
  supplierId?: number
  status?: string
}
```

### createPurchaseOrder(data)
```typescript
{
  supplier_id: number
  order_date?: string
  expected_date?: string
  items: Array<{
    product_id?: number
    variation_id?: number
    quantity: number
    unit_cost: number
  }>
  notes?: string
  terms?: string
  created_by_user_id?: number
}
```

### getSupplierProducts(supplierId)
Returns all products and variations linked to a supplier with costs.

## Customization

### Template Customization
1. Navigate to Settings → Document Templates
2. Find "Purchase Order" template
3. Edit using GrapeJS designer
4. Available placeholders:
   - `{{company_name}}`, `{{company_address}}`, `{{company_phone}}`, `{{company_email}}`
   - `{{supplier_name}}`, `{{supplier_address}}`, `{{supplier_phone}}`
   - `{{po_number}}`, `{{order_date}}`, `{{expected_date}}`, `{{status}}`
   - `{{items}}` - item rows
   - `{{subtotal}}`, `{{tax_amount}}`, `{{total_amount}}`
   - `{{notes}}`, `{{terms}}`

### Status Colors
Edit status colors in `PurchaseOrderClient.tsx` and `PurchaseOrderDetail.tsx`:
```typescript
const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-800',
  PENDING: 'bg-yellow-100 text-yellow-800',
  // ... customize as needed
}
```

## Troubleshooting

### PO not converting to GRN
- Check browser console for errors
- Verify sessionStorage is enabled
- Ensure GRN modal is reading from correct storage key

### Items not showing for supplier
- Verify supplier_products relationships exist
- Check supplier is active
- Ensure products are active

### PO number conflicts
- Check for manual database insertions
- Verify `generatePONumber()` logic
- Ensure timezone consistency

## Future Enhancements

Possible improvements:
- Email PO to supplier
- Track PO history/changes
- Bulk PO creation
- PO templates for recurring orders
- Integration with accounting systems
- Multi-currency support
- Approval workflows for large orders
- Partial receiving with multiple GRNs per PO

## Support

For issues or questions:
1. Check database schema matches schema.prisma
2. Verify all SQL scripts ran successfully
3. Check browser console for client-side errors
4. Review server logs for backend errors
5. Ensure Prisma client regenerated after schema changes
