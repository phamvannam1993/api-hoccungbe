/**
 * Toán lớp 1 học kì 2 (Bài 21–40): thay bộ 9 chặng × 10 câu bằng 3 chặng × 10 câu có hình.
 * Nội dung sinh ở web: hoccungbe/scripts/toan1-hk2 (tao.ts → noi-dung.json, ảnh đã đẩy S3).
 *
 *   npx ts-node src/database/noi-dung/toan1-hk2.ts --db=local --thu              # chỉ in
 *   npx ts-node src/database/noi-dung/toan1-hk2.ts --db=local                    # ghi behayhoc_local
 *   npx ts-node src/database/noi-dung/toan1-hk2.ts --db=that --toi-chac          # ghi DB thật (sao lưu trước!)
 *   npx ts-node src/database/noi-dung/toan1-hk2.ts --db=local --hoan=<đợt>       # hoàn tác
 *   --tep=<noi-dung.json>   (mặc định ../hoccungbe/scripts/toan1-hk2/noi-dung.json tính từ thư mục chạy)
 *   --bai=21,22             chỉ một số bài
 *
 * Mỗi bài: tắt mọi câu đang bật (isActive = 0, không xoá) rồi thêm 30 câu mới.
 * Chặng mới dùng exerciseNumber 11, 12, 13 (dễ / trung bình / nâng cao): màn bài học vẫn hiện "Chặng 1–3",
 * còn tiến độ cũ của bé (lưu theo exerciseNumber 1–9) không bị tính nhầm sang chặng mới.
 */
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import { hoan, laThu, moKetNoi, tat } from './chung';

type CauJson = {
  chang: 1 | 2 | 3;
  sortOrder: number;
  questionType: string;
  questionText: string;
  optionsJson: unknown;
  correctAnswerJson: unknown;
  explanation: string;
  questionImageUrl: string | null;
};
type BaiJson = { so: number; ten: string; cau: CauJson[] };

const MUC = { 1: 'easy', 2: 'medium', 3: 'hard' } as const;
const SLUG_KHOA = 'toan-lop-1';

const arg = (ten: string) =>
  process.argv.find((a) => a.startsWith(`--${ten}=`))?.slice(ten.length + 3);

async function main() {
  const { conn, db } = await moKetNoi();
  try {
    const dotHoan = arg('hoan');
    if (dotHoan) {
      console.log(`Hoàn tác đợt ${dotHoan} trên ${db}: ${await hoan(conn, dotHoan)} thay đổi`);
      return;
    }
    const tep = arg('tep') ?? path.resolve(process.cwd(), '..', 'hoccungbe', 'scripts', 'toan1-hk2', 'noi-dung.json');
    if (!existsSync(tep)) throw new Error(`Không thấy ${tep}`);
    const chon = arg('bai')?.split(',').map(Number);
    const ds = (JSON.parse(readFileSync(tep, 'utf8')) as BaiJson[]).filter((b) => !chon || chon.includes(b.so));
    for (const b of ds) {
      if (b.cau.some((c) => c.questionImageUrl?.startsWith('file:') || JSON.stringify(c.optionsJson).includes('"file:')))
        throw new Error(`Bài ${b.so}: còn ảnh file:// (chạy tao.ts không có --khong-day)`);
      const dem = [1, 2, 3].map((k) => b.cau.filter((c) => c.chang === k).length);
      if (dem.join() !== '10,10,10') throw new Error(`Bài ${b.so}: số câu mỗi chặng ${dem.join('/')}`);
    }

    const [bai] = await conn.query<RowDataPacket[]>(
      `SELECT l.id, l.sortOrder, l.title FROM lessons l JOIN courses c ON c.id = l.courseId WHERE c.slug = ? ORDER BY l.sortOrder`,
      [SLUG_KHOA],
    );
    const dot = `toan1-hk2-${new Date().toISOString().replace(/\D/g, '').slice(0, 12)}`;
    let soThem = 0;
    let soTat = 0;
    for (const b of ds) {
      const l = bai.find((x) => x.sortOrder === b.so && String(x.title).startsWith(`Bài ${b.so}:`));
      if (!l) throw new Error(`Không thấy bài ${b.so} trong khoá ${SLUG_KHOA}`);
      if (l.title !== b.ten) console.warn(`  ! tên bài khác: DB "${l.title}" / tệp "${b.ten}"`);
      const [bat] = await conn.query<RowDataPacket[]>('SELECT id FROM quizzes WHERE lessonId = ? AND isActive = 1', [l.id]);
      const ids = bat.map((r) => r.id as number);
      console.log(`Bài ${b.so} (lesson ${l.id}): tắt ${ids.length} câu, thêm ${b.cau.length} câu`);
      if (laThu()) continue;
      await conn.beginTransaction();
      try {
        await tat(conn, dot, ids);
        for (const c of b.cau) {
          const [r] = await conn.query(
            `INSERT INTO quizzes (lessonId, exerciseNumber, difficultyLevel, questionType, questionText, questionImageUrl, optionsJson, correctAnswerJson, explanation, sortOrder, points, isActive, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, CAST(? AS JSON), CAST(? AS JSON), ?, ?, 10, 1, NOW(6), NOW(6))`,
            [l.id, 10 + c.chang, MUC[c.chang], c.questionType, c.questionText, c.questionImageUrl, JSON.stringify(c.optionsJson), JSON.stringify(c.correctAnswerJson), c.explanation, c.sortOrder],
          );
          await conn.query('INSERT INTO nhat_ky_noi_dung (dot, quizId, hanhDong) VALUES (?, ?, ?)', [dot, (r as { insertId: number }).insertId, 'them']);
        }
        await conn.commit();
      } catch (e) {
        await conn.rollback();
        throw e;
      }
      soThem += b.cau.length;
      soTat += ids.length;
    }
    console.log(laThu() ? `(thử) ${db}: không ghi gì` : `Xong trên ${db}, đợt ${dot}: thêm ${soThem}, tắt ${soTat}. Hoàn tác: --hoan=${dot}`);
  } finally {
    await conn.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
