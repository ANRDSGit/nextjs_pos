-- Key-value settings table used by app/actions/settings.ts
-- Run this on your MySQL/MariaDB database.

CREATE TABLE IF NOT EXISTS `tbl_settings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `group` VARCHAR(64) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `payload` LONGTEXT NOT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `group_name` (`group`, `name`),
  KEY `idx_settings_group` (`group`),
  KEY `idx_settings_name` (`name`)
);
