/* Khoá Tiếng Việt lớp 3: mọi câu trắc nghiệm có đáp án đúng ở A (trang làm bài không xáo lựa chọn → bé bấm A là đúng hết).
 * Đổi vị trí đáp án ĐÚNG sang vị trí băm theo nội dung câu (cùng cách tv4/khung.ts `sc` và seed lớp 3), giữ nguyên id câu hỏi.
 * attempt_answers.selectedAnswer của câu trắc nghiệm lớp 3 đều NULL (kiểm 07/12/2026) → không phải đổi lịch sử.
 *
 *   npx tsx src/database/doi-vi-tri-dap-an-lop3.ts           # CHẠY KHÔ: in số câu sẽ đổi, mẫu vài câu
 *   npx tsx src/database/doi-vi-tri-dap-an-lop3.ts --that    # ghi (một giao dịch)
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { viTriDapAn } from './tv4/khung';

dotenv.config({ path: path.join(__dirname, '../../.env') });
const that = process.argv.includes('--that');
type Opt = { key: string; text: string };

async function main() {
  const ds = new DataSource({
    type: 'mysql', host: process.env.DB_HOST, port: Number(process.env.DB_PORT), username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME, entities: [], synchronize: false,
  });
  await ds.initialize();
  const qr = ds.createQueryRunner();
  await qr.connect();
  await qr.startTransaction();
  try {
    const course = await qr.query("SELECT id FROM courses WHERE slug='tieng-viet-lop-3'");
    if (!course.length) throw new Error('không thấy khoá tieng-viet-lop-3');
    const rows: { id: number; questionText: string; optionsJson: Opt[] | string; correctAnswerJson: unknown }[] = await qr.query(
      `SELECT q.id, q.questionText, q.optionsJson, q.correctAnswerJson FROM quizzes q JOIN lessons l ON l.id = q.lessonId
       WHERE l.courseId = ? AND q.questionType = 'single_choice'`, [course[0].id]);
    let doi = 0, giuNguyen = 0, boQua = 0;
    const dem: Record<string, number> = {};
    for (const r of rows) {
      const opts: Opt[] = typeof r.optionsJson === 'string' ? JSON.parse(r.optionsJson) : r.optionsJson;
      const ans = typeof r.correctAnswerJson === 'string' && !r.correctAnswerJson.startsWith('"') ? r.correctAnswerJson : JSON.parse(JSON.stringify(r.correctAnswerJson));
      const iDung = opts.findIndex((o) => o.key === ans);
      if (iDung < 0 || !opts.every((o, i) => o.key === String.fromCharCode(65 + i))) { boQua++; continue; }
      const vt = viTriDapAn(r.questionText, opts.length);
      const khac = opts.filter((_, i) => i !== iDung);
      const moi = [...khac];
      moi.splice(vt, 0, opts[iDung]);
      const keyMoi = String.fromCharCode(65 + vt);
      dem[keyMoi] = (dem[keyMoi] ?? 0) + 1;
      if (keyMoi === ans && moi.every((o, i) => o.key === opts[i].key)) { giuNguyen++; continue; }
      doi++;
      if (doi <= 3) console.log(`  #${r.id} "${r.questionText.slice(0, 60)}" ${ans} → ${keyMoi}`);
      const optsMoi = moi.map((o, i) => ({ key: String.fromCharCode(65 + i), text: o.text }));
      if (that) {
        await qr.query('UPDATE quizzes SET optionsJson = ?, correctAnswerJson = ?, updatedAt = NOW() WHERE id = ?', [JSON.stringify(optsMoi), JSON.stringify(keyMoi), r.id]);
      }
    }
    console.log(`  ${rows.length} câu trắc nghiệm · đổi ${doi} · đã đúng chỗ ${giuNguyen} · bỏ qua (khoá lạ) ${boQua}`);
    console.log('  đáp án đúng sau khi đổi:', JSON.stringify(dem));
    if (that) { await qr.commitTransaction(); console.log('  ✓ đã ghi'); }
    else { await qr.rollbackTransaction(); console.log('  (CHẠY KHÔ — chưa ghi. Thêm --that để ghi.)'); }
  } catch (e) {
    await qr.rollbackTransaction();
    throw e;
  } finally {
    await qr.release();
    await ds.destroy();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
