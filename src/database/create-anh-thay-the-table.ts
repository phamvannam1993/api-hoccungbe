/**
 * Tạo bảng `anh_thay_the` và nạp danh sách cặp ảnh cũ / ảnh tự vẽ (src/database/sql/anh-thay-the.json).
 *   npm run db:anh-thay-the:table
 * Chạy lại được: CREATE TABLE IF NOT EXISTS + INSERT IGNORE — không đụng lựa chọn admin đã đặt.
 * Mặc định mọi ảnh ở trạng thái 'cu' (nội dung đang dùng ảnh cũ).
 */
import 'dotenv/config';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createConnection } from 'mysql2/promise';

const SQL = `
CREATE TABLE IF NOT EXISTS anh_thay_the (
  id CHAR(32) NOT NULL,
  nhom TINYINT NOT NULL,
  nhan VARCHAR(120) NOT NULL,
  dungO VARCHAR(255) NOT NULL DEFAULT '',
  urlCu TEXT NOT NULL,
  urlVe TEXT NOT NULL,
  dangDung VARCHAR(2) NOT NULL DEFAULT 'cu',
  updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

interface Cap {
  id: string;
  nhom: number;
  nhan: string;
  dungO: string;
  urlCu: string;
  urlVe: string;
}

async function main() {
  const ds = JSON.parse(
    readFileSync(join(__dirname, 'sql/anh-thay-the.json'), 'utf8'),
  ) as Cap[];
  const host = process.env.DB_HOST;
  const database = process.env.DB_NAME;
  console.log(`→ Kết nối ${host}/${database} …`);
  const conn = await createConnection({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database,
  });
  await conn.query(SQL);
  const [r] = await conn.query(
    'INSERT IGNORE INTO anh_thay_the (id, nhom, nhan, dungO, urlCu, urlVe) VALUES ?',
    [ds.map((a) => [a.id, a.nhom, a.nhan, a.dungO, a.urlCu, a.urlVe])],
  );
  console.log(
    `✓ Bảng anh_thay_the sẵn sàng — thêm mới ${(r as { affectedRows: number }).affectedRows}/${ds.length} cặp ảnh.`,
  );
  await conn.end();
}

main().catch((err) => {
  console.error('✗ Lỗi tạo bảng anh_thay_the:', err);
  process.exit(1);
});
