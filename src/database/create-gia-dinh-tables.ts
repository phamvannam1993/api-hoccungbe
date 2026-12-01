/**
 * Tạo 3 bảng mới cho "Gia đình": vi_cua_be, cai_dat_gia_dinh, nhat_ky_be.
 *   npm run db:gia-dinh:tables
 * Chỉ CREATE TABLE IF NOT EXISTS — không đụng bảng cũ, an toàn chạy lại.
 */
import 'dotenv/config';
import { createConnection } from 'mysql2/promise';

const SQL = `
CREATE TABLE IF NOT EXISTS vi_cua_be (
  childId BIGINT UNSIGNED NOT NULL,
  earned INT UNSIGNED NOT NULL DEFAULT 0,
  spent INT UNSIGNED NOT NULL DEFAULT 0,
  awarded JSON NULL,
  owned JSON NULL,
  claimed JSON NULL,
  updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (childId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cai_dat_gia_dinh (
  childId BIGINT UNSIGNED NOT NULL,
  userId BIGINT UNSIGNED NOT NULL,
  phutMoiLan SMALLINT UNSIGNED NOT NULL DEFAULT 20,
  gioDiNgu VARCHAR(5) NULL,
  baoCaoToi TINYINT(1) NOT NULL DEFAULT 1,
  lechTuan TINYINT NOT NULL DEFAULT 0,
  baiGiao JSON NULL,
  qua JSON NULL,
  dongYAt DATETIME NULL,
  beDongY TINYINT(1) NOT NULL DEFAULT 0,
  updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (childId),
  KEY idx_cai_dat_user (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nhat_ky_be (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  childId BIGINT UNSIGNED NOT NULL,
  loai VARCHAR(20) NOT NULL,
  ngay VARCHAR(10) NOT NULL,
  ma VARCHAR(80) NOT NULL DEFAULT '',
  diem SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  chiTiet JSON NULL,
  createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_nhat_ky (childId, loai, ngay, ma),
  KEY idx_nhat_ky_ngay (childId, loai, ngay)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

async function main() {
  const host = process.env.DB_HOST;
  const database = process.env.DB_NAME;
  console.log(`→ Kết nối ${host}/${database} …`);
  const conn = await createConnection({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database,
    multipleStatements: true,
  });
  await conn.query(SQL);
  console.log('✓ Đã tạo/đảm bảo bảng vi_cua_be, cai_dat_gia_dinh, nhat_ky_be.');
  await conn.end();
}

main().catch((err) => {
  console.error('✗ Lỗi tạo bảng gia đình:', err);
  process.exit(1);
});
