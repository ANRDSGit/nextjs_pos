-- Purchase Orders Table
-- Run this on your MySQL/MariaDB database.

CREATE TABLE IF NOT EXISTS tbl_purchase_orders (
  id BIGINT NOT NULL AUTO_INCREMENT,
  po_number VARCHAR(100) NOT NULL,
  supplier_id INT NOT NULL,
  order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expected_date DATETIME NULL,
  status ENUM('DRAFT','PENDING','APPROVED','PARTIALLY_RECEIVED','RECEIVED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  
  notes TEXT NULL,
  terms TEXT NULL,
  
  created_by_user_id INT NULL,
  approved_by_user_id INT NULL,
  approved_at DATETIME NULL,
  
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  PRIMARY KEY (id),
  UNIQUE KEY uq_po_number (po_number),
  KEY idx_supplier_id (supplier_id),
  KEY idx_po_number (po_number),
  KEY idx_status (status),
  KEY idx_order_date (order_date),
  KEY idx_created_by_user_id (created_by_user_id),
  
  CONSTRAINT fk_po_supplier FOREIGN KEY (supplier_id) 
    REFERENCES tbl_suppliers(id) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tbl_purchase_order_items (
  id BIGINT NOT NULL AUTO_INCREMENT,
  purchase_order_id BIGINT NOT NULL,
  product_id INT NULL,
  variation_id INT NULL,
  
  quantity INT NOT NULL,
  unit_cost DECIMAL(12,2) NOT NULL,
  total_cost DECIMAL(12,2) NOT NULL,
  
  notes TEXT NULL,
  
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  PRIMARY KEY (id),
  KEY idx_purchase_order_id (purchase_order_id),
  KEY idx_product_id (product_id),
  KEY idx_variation_id (variation_id),
  
  CONSTRAINT fk_po_item_po FOREIGN KEY (purchase_order_id) 
    REFERENCES tbl_purchase_orders(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT fk_po_item_product FOREIGN KEY (product_id) 
    REFERENCES tbl_products(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT fk_po_item_variation FOREIGN KEY (variation_id) 
    REFERENCES tbl_product_variations(id) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
