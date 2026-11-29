-- V10: Bổ sung 3 trường thông tin hội viên (gender, address, health_note) vào bảng members

SET @dbname = DATABASE();
SET @tablename = 'members';

SET @col_gender = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE table_schema = @dbname AND table_name = @tablename AND column_name = 'gender');
SET @sql_gender = IF(@col_gender > 0, 'SELECT 1', 'ALTER TABLE members ADD COLUMN gender VARCHAR(20) NULL AFTER join_date;');
PREPARE stmt_gender FROM @sql_gender;
EXECUTE stmt_gender;
DEALLOCATE PREPARE stmt_gender;

SET @col_address = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE table_schema = @dbname AND table_name = @tablename AND column_name = 'address');
SET @sql_address = IF(@col_address > 0, 'SELECT 1', 'ALTER TABLE members ADD COLUMN address VARCHAR(255) NULL AFTER gender;');
PREPARE stmt_address FROM @sql_address;
EXECUTE stmt_address;
DEALLOCATE PREPARE stmt_address;

SET @col_health = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE table_schema = @dbname AND table_name = @tablename AND column_name = 'health_note');
SET @sql_health = IF(@col_health > 0, 'SELECT 1', 'ALTER TABLE members ADD COLUMN health_note TEXT NULL AFTER address;');
PREPARE stmt_health FROM @sql_health;
EXECUTE stmt_health;
DEALLOCATE PREPARE stmt_health;
