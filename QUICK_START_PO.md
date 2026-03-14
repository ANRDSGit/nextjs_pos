# Purchase Order System - Quick Start Guide

## What Was Built

A complete Purchase Order management system that allows you to:

1. **Create Purchase Orders** for suppliers
   - Select supplier
   - Add products/variations the supplier provides
   - Set quantities and costs
   - Add notes and payment terms

2. **Manage Purchase Orders**
   - View all POs with search and filtering
   - Approve, cancel, or edit draft POs
   - Track status through workflow
   - Print professional PO documents

3. **Convert PO to GRN**
   - One-click conversion
   - All data pre-filled
   - Adjust quantities for actual received amounts
   - Automatic stock updates

## Installation Steps

### 1. Run Database Setup

Execute this single SQL script:

```bash
# Connect to your MySQL database, then run:
SOURCE d:/POS/furniture_shop/nextjs_pos/sql/purchase-orders/000_complete_setup.sql;

-- Note: this script now also installs:
--  - Supplier Invoices (tables + sp_si_* procedures)
--  - Supplier Returns (tables + sp_sr_* procedures)
```

Or manually run the scripts in order:
1. `sql/settings/001_document_templates.sql` (updated)
2. `sql/purchase-orders/001_purchase_orders_tables.sql`
3. `sql/purchase-orders/002_purchase_order_template.sql`

### 2. Prisma Client Already Generated ✓

The Prisma client has already been generated with the new schema.

### 3. Start Using

Navigate to **Purchases → Purchase Orders** in the application.

## Quick Workflow Example

### Creating Your First Purchase Order

1. **Go to Purchase Orders**
   - Click "Purchases" in sidebar
   - Click "Purchase Orders"
   - Click "New Purchase Order"

2. **Select Supplier**
   - Choose a supplier from dropdown
   - All their products automatically load

3. **Add Items**
   - Click on products to add them
   - Each shows: name, SKU, variations, cost
   - Items appear in order table below

4. **Configure**
   - Adjust quantities as needed
   - Modify costs if you negotiated
   - Set expected delivery date
   - Add any notes or special terms

5. **Create**
   - Click "Create Purchase Order"
   - PO number auto-generates (e.g., PO-2026-0001)
   - Status: DRAFT

### Approving and Receiving

1. **Approve PO**
   - Open PO detail page
   - Click "Approve" button
   - Status → APPROVED

2. **Convert to GRN** (When Goods Arrive)
   - Click "Convert to GRN"
   - All items pre-filled with ordered quantities
   - Adjust to match actual received quantities
   - Add rejected quantities if items damaged
   - Click "Finalize GRN"
   - Stock automatically updated!

## File Locations

### New Files Created
```
app/actions/purchase-orders.ts
app/(dashboard)/purchase-orders/page.tsx
app/(dashboard)/purchase-orders/PurchaseOrderClient.tsx
app/(dashboard)/purchase-orders/create/page.tsx
app/(dashboard)/purchase-orders/components/PurchaseOrderForm.tsx
app/(dashboard)/purchase-orders/[id]/page.tsx
app/(dashboard)/purchase-orders/[id]/PurchaseOrderDetail.tsx
app/(dashboard)/grn/create/page.tsx

sql/purchase-orders/001_purchase_orders_tables.sql
sql/purchase-orders/002_purchase_order_template.sql
sql/purchase-orders/000_complete_setup.sql
```

### Modified Files
```
prisma/schema.prisma (added PO models)
components/Layout/Sidebar.tsx (added menu item)
sql/settings/001_document_templates.sql (added purchase_order type)
app/(dashboard)/grn/components/CreateGRNModal.tsx (added PO conversion support)
```

## Features at a Glance

✅ Auto-generating PO numbers (PO-YYYY-####)
✅ Supplier-based product selection
✅ Support for products and variations
✅ Real-time total calculations
✅ Status workflow (Draft → Approved → Received)
✅ Professional printable templates (GrapeJS)
✅ One-click PO to GRN conversion
✅ Full audit trail (created by, approved by, dates)
✅ Search and filter capabilities
✅ Responsive UI with dark mode support

## Status Workflow

```
DRAFT
  ↓ (Approve)
APPROVED
  ↓ (Convert to GRN)
PARTIALLY_RECEIVED
  ↓ (Receive all items)
RECEIVED
```

You can also:
- **Cancel** any PO that's not fully received
- **Delete** draft POs only
- **Edit** draft POs only

## Next Steps

1. **Add Supplier-Product Relationships**
   - Go to Suppliers
   - Edit each supplier
   - Link products they supply
   - Set costs per supplier

2. **Create Your First PO**
   - Follow workflow above
   - Test the conversion to GRN

3. **Customize Template** (Optional)
   - Settings → Document Templates
   - Edit "Purchase Order" template
   - Customize design, colors, fields

## Printing

When you print a PO, it uses the GrapeJS template with:
- Your company information
- Supplier details
- PO number and dates
- Itemized list with quantities and costs
- Terms and conditions
- Notes

## API Endpoints

All actions are server-side in `app/actions/purchase-orders.ts`:

- `getPurchaseOrders()` - List with pagination
- `getPurchaseOrder(id)` - Get single PO
- `createPurchaseOrder(data)` - Create new
- `updatePurchaseOrder(id, data)` - Update draft
- `deletePurchaseOrder(id)` - Delete draft
- `updatePurchaseOrderStatus(id, status)` - Change status
- `getSupplierProducts(supplierId)` - Get supplier catalog
- `convertPOToGRNData(poId)` - Prepare GRN data

## Support

For detailed documentation, see:
- `PURCHASE_ORDER_SYSTEM.md` - Complete technical documentation
- Prisma schema - Database structure
- SQL scripts - Database setup

## Common Questions

**Q: Can I edit a PO after approval?**
A: No, only DRAFT POs can be edited. This maintains data integrity.

**Q: What if I receive items in multiple shipments?**
A: You can create multiple GRNs from one PO. The status will show PARTIALLY_RECEIVED until all items are received.

**Q: How do I change the PO number format?**
A: Edit the `generatePONumber()` function in `app/actions/purchase-orders.ts`

**Q: Can I set different costs per supplier for the same product?**
A: Yes! This is handled in the `tbl_supplier_products` table via the supplier management interface.

---

**System is ready to use!** 🎉

Navigate to Purchases → Purchase Orders to get started.
