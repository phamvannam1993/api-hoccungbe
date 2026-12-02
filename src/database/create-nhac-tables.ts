/**
 * Bảng mới cho nhắc học / nhắc đơn: dang_ky_day (đăng ký thông báo đẩy), nhac_don_treo.
 *   npm run db:nhac:tables
 * Chỉ CREATE TABLE IF NOT EXISTS — không đụng bảng cũ, an toàn chạy lại.
 */
import 'dotenv/config';
import { createConnection } from 'mysql2/promise';

const SQL = `
CREATE TABLE IF NOT EXISTS dang_ky_day (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  userId BIGINT UNSIGNED NOT NULL,
  ma CHAR(64) NOT NULL,
  endpoint VARCHAR(600) NOT NULL,
  p256dh VARCHAR(200) NOT NULL,
  auth VARCHAR(100) NOT NULL,
  gioNhac VARCHAR(5) NOT NULL DEFAULT '19:00',
  nhacNgay VARCHAR(10) NULL,
  createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_dang_ky_day_ma (ma),
  KEY idx_dang_ky_day_user (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nhac_don_treo (
  orderId INT UNSIGNED NOT NULL,
  luc DATETIME NOT NULL,
  PRIMARY KEY (orderId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

async function main() {
  const conn = await createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    multipleStatements: true,
  });
  await conn.query(SQL);
  console.log('✓ Đã tạo/đảm bảo bảng dang_ky_day, nhac_don_treo.');
  await conn.end();
}

main().catch((err) => {
  console.error('✗ Lỗi tạo bảng nhắc:', err);
  process.exit(1);
});
