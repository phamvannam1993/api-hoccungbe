/**
 * Thêm loại câu `chon_o` (chạm ô / đồ vật trên hình) vào cột enum quizzes.questionType.
 *   npm run db:quiz-type:chon-o -- --db=local
 *   npm run db:quiz-type:chon-o -- --db=that --toi-chac
 *
 * An toàn chạy lại nhiều lần: đọc danh sách enum hiện tại, chỉ thêm khi còn thiếu, giữ nguyên các giá trị cũ.
 * DB không bật synchronize nên phải đổi cột thủ công.
 */
import type { RowDataPacket } from 'mysql2/promise';
import { moKetNoi } from './noi-dung/chung';

async function main() {
  const { conn, db } = await moKetNoi();
  try {
    const [r] = await conn.query<RowDataPacket[]>(
      `SELECT COLUMN_TYPE AS t, COLUMN_DEFAULT AS d FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quizzes' AND COLUMN_NAME = 'questionType'`,
    );
    const kieu = String(r[0]?.t ?? '');
    const giaTri = [...kieu.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    if (!kieu.startsWith('enum(') || !giaTri.length) throw new Error(`Cột questionType không phải enum: ${kieu}`);
    if (giaTri.includes('chon_o')) {
      console.log(`· ${db}: đã có chon_o, bỏ qua`);
      return;
    }
    const moi = [...giaTri, 'chon_o'].map((v) => `'${v}'`).join(',');
    await conn.query(`ALTER TABLE quizzes MODIFY COLUMN questionType ENUM(${moi}) NOT NULL DEFAULT 'single_choice'`);
    console.log(`✓ ${db}: thêm chon_o vào quizzes.questionType`);
  } finally {
    await conn.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
