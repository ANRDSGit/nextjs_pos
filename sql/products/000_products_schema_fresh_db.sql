-- 000_products_schema_fresh_db.sql
-- Fresh DB bootstrap for the "products" domain.
-- Creates:
--  - tbl_product_categories
--  - tbl_products
--  - tbl_product_variations
--  - tbl_product_images
--  - tbl_product_variation_images
--
-- Related:
--  - To manage inventory/stock per product and per variation, also apply: sql/stocks/000_stocks_schema_fresh_db.sql
--
-- Notes:
-- - Intended for an EMPTY database (or a database where these tables do not exist).
-- - If you already have legacy product tables, use migrations/ALTER scripts instead.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_product_variation_images`;
DROP TABLE IF EXISTS `tbl_product_images`;
DROP TABLE IF EXISTS `tbl_product_variations`;
DROP TABLE IF EXISTS `tbl_products`;
DROP TABLE IF EXISTS `tbl_product_categories`;

CREATE TABLE `tbl_product_categories` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_categories_slug_unique` (`slug`),
  KEY `product_categories_name_index` (`name`),
  KEY `product_categories_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_products` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `name` VARCHAR(191) NOT NULL,
  `sku` VARCHAR(100) NULL,
  `barcode` VARCHAR(100) NULL,

  -- Requested name: category
  `category` INT NULL,

  -- Requested names: base_cost / base_price
  `base_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `base_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,

  `description` TEXT NULL,
  `url` VARCHAR(500) NULL,
  `tags` TEXT NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `products_sku_unique` (`sku`),
  UNIQUE KEY `products_barcode_unique` (`barcode`),

  KEY `products_category_index` (`category`),
  KEY `products_name_index` (`name`),
  KEY `products_is_active_index` (`is_active`),

  CONSTRAINT `fk_products_category` FOREIGN KEY (`category`) REFERENCES `tbl_product_categories`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_product_variations` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `product_id` INT NOT NULL,

  `sku` VARCHAR(100) NOT NULL,
  `size` VARCHAR(100) NULL,
  `color` VARCHAR(100) NULL,
  `material` VARCHAR(100) NULL,

  `cost_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `selling_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_variations_sku_unique` (`sku`),
  UNIQUE KEY `product_variations_product_attributes_unique` (`product_id`, `size`, `color`, `material`),

  KEY `product_variations_product_index` (`product_id`),

  CONSTRAINT `fk_product_variations_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_product_images` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `product_id` INT NOT NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_images_product_sort_unique` (`product_id`, `sort_order`),
  KEY `product_images_product_index` (`product_id`),

  CONSTRAINT `fk_product_images_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_product_variation_images` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `variation_id` INT NOT NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_variation_images_variation_sort_unique` (`variation_id`, `sort_order`),
  KEY `product_variation_images_variation_index` (`variation_id`),

  CONSTRAINT `fk_product_variation_images_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
