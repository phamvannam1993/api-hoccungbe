/* Đồng bộ câu hỏi đã sửa trong tv4/chu-de-*.ts (hoặc tv5) lên DB — CẬP NHẬT TẠI CHỖ theo vị trí (bài, bài tập, thứ tự câu),
 * giữ nguyên id câu hỏi nên lịch sử làm bài của bé không mất. Chỉ ghi câu có nội dung khác DB.
 *
 *   npx tsx src/database/cap-nhat-cau-tieng-viet.ts lop4            # CHẠY KHÔ: liệt kê câu khác DB
 *   npx tsx src/database/cap-nhat-cau-tieng-viet.ts lop4 --that     # ghi (một giao dịch)
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';
import type { QSeed } from './tv4/khung';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const lop = process.argv[2];
const that = process.argv.includes('--that');

async function taiCauHoi(): Promise<{ slug: string; QUIZZES: Record<string, QSeed[]> }> {
  const thuMuc = lop === 'lop4' ? 'tv4' : lop === 'lop5' ? 'tv5' : null;
  if (!thuMuc) throw new Error('Đối số: lop4 | lop5');
  const QUIZZES: Record<string, QSeed[]> = {};
  for (let i = 1; i <= 8; i++) {
    const m = await import(`./${thuMuc}/chu-de-${i}`);
    Object.assign(QUIZZES, m[`CHU_DE_${i}`]);
  }
  return { slug: lop === 'lop4' ? 'tieng-viet-lop-4' : 'tieng-viet-lop-5', QUIZZES };
}

const chuan = (v: unknown) => (v == null ? null : JSON.stringify(typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch { return v; } })() : v));

async function main() {
  const { slug, QUIZZES } = await taiCauHoi();
  const ds = new DataSource({
    type: 'mysql', host: process.env.DB_HOST, port: Number(process.env.DB_PORT), username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME, entities: [], synchronize: false,
  });
  await ds.initialize();
  const qr = ds.createQueryRunner();
  await qr.connect();
  await qr.startTransaction();
  try {
    const course = await qr.query('SELECT id FROM courses WHERE slug = ?', [slug]);
    if (!course.length) throw new Error(`không thấy khoá ${slug}`);
    let doi = 0, lech = 0;
    for (const [lessonSlug, qs] of Object.entries(QUIZZES)) {
      const l = await qr.query('SELECT id FROM lessons WHERE courseId = ? AND slug = ?', [course[0].id, lessonSlug]);
      if (!l.length) { console.log(`  ! không thấy bài ${lessonSlug}`); lech++; continue; }
      const rows = await qr.query('SELECT id, exerciseNumber, sortOrder, questionType, questionText, optionsJson, correctAnswerJson, explanation FROM quizzes WHERE lessonId = ?', [l[0].id]);
      const theoViTri = new Map<string, any>(rows.map((r: any) => [`${r.exerciseNumber}-${r.sortOrder}`, r]));
      if (rows.length !== qs.length) { console.log(`  ! ${lessonSlug}: DB ${rows.length} câu, tệp ${qs.length} câu — bỏ qua bài này`); lech++; continue; }
      const thuTu: Record<number, number> = {};
      for (const q of qs) {
        thuTu[q.ex] = (thuTu[q.ex] ?? 0) + 1;
        const r = theoViTri.get(`${q.ex}-${thuTu[q.ex]}`);
        if (!r) { console.log(`  ! ${lessonSlug}: thiếu câu ${q.ex}-${thuTu[q.ex]} trên DB`); lech++; continue; }
        const khac = r.questionType !== q.type || r.questionText !== q.text || chuan(r.optionsJson) !== chuan(q.opts) || chuan(r.correctAnswerJson) !== chuan(q.ans) || (r.explanation ?? null) !== (q.expl ?? null);
        if (!khac) continue;
        doi++;
        console.log(`  ~ #${r.id} ${lessonSlug} [${q.ex}-${thuTu[q.ex]}] ${r.questionText.slice(0, 50)}${r.questionText !== q.text ? `  →  ${q.text.slice(0, 50)}` : ''}`);
        if (that) {
          await qr.query('UPDATE quizzes SET questionType = ?, questionText = ?, optionsJson = ?, correctAnswerJson = ?, difficultyLevel = ?, explanation = ?, updatedAt = NOW() WHERE id = ?',
            [q.type, q.text, q.opts != null ? JSON.stringify(q.opts) : null, JSON.stringify(q.ans), q.diff, q.expl ?? null, r.id]);
        }
      }
    }
    console.log(`  ${doi} câu khác DB · ${lech} chỗ lệch cấu trúc`);
    if (that && !lech) { await qr.commitTransaction(); console.log('  ✓ đã ghi'); }
    else { await qr.rollbackTransaction(); console.log(that ? '  ✗ có chỗ lệch cấu trúc — không ghi gì' : '  (CHẠY KHÔ — chưa ghi. Thêm --that để ghi.)'); }
  } catch (e) {
    await qr.rollbackTransaction();
    throw e;
  } finally {
    await qr.release();
    await ds.destroy();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
