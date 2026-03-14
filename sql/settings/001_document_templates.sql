-- Document templates for invoice/quotation/receipt (GrapesJS Studio SDK)
-- Run this on your MySQL/MariaDB database.

CREATE TABLE IF NOT EXISTS tbl_document_templates (
  id BIGINT NOT NULL AUTO_INCREMENT,
  template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL,
  name VARCHAR(191) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  project_json LONGTEXT NOT NULL,
  exported_html LONGTEXT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_template_type_slug (template_type, slug),
  KEY idx_template_type (template_type),
  KEY idx_template_default (template_type, is_default)
);
