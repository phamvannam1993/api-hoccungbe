/**
 * Khung chung cho các đợt sửa nội dung câu hỏi.
 *  - Chỉ THÊM câu mới và TẮT câu cũ (isActive = 0) — không xoá, không sửa đè id cũ (lịch sử làm bài vẫn trỏ đúng).
 *    Riêng sửa chữ (từ không hợp với trẻ) là cập nhật tại chỗ, có lưu bản trước.
 *  - Mỗi thay đổi ghi vào bảng nhat_ky_noi_dung theo "đợt" → hoàn tác được: --hoan=<đợt>.
 */
import 'dotenv/config';
import {
  createConnection,
  type Connection,
  type RowDataPacket,
} from 'mysql2/promise';

export type Kieu =
  | 'single_choice'
  | 'multiple_choice'
  | 'true_false'
  | 'fill_blank'
  | 'matching'
  | 'sorting';
export type CauMoi = {
  lessonId: number;
  exerciseNumber: number;
  difficultyLevel: 'easy' | 'medium' | 'hard';
  questionType: Kieu;
  questionText: string;
  optionsJson: unknown;
  correctAnswerJson: unknown;
  explanation: string;
  sortOrder: number;
  points?: number;
};

export type Quiz = RowDataPacket & {
  id: number;
  lessonId: number;
  exerciseNumber: number;
  difficultyLevel: 'easy' | 'medium' | 'hard' | null;
  questionType: string;
  questionText: string;
  optionsJson: unknown;
  correctAnswerJson: unknown;
  explanation: string | null;
  sortOrder: number;
  points: number;
  isActive: number;
};

export const MUC: Record<number, 'easy' | 'medium' | 'hard'> = {
  1: 'easy',
  2: 'medium',
  3: 'hard',
};

export async function moKetNoi(): Promise<{ conn: Connection; db: string }> {
  const a = process.argv;
  const that = a.includes('--db=that');
  const local = a.includes('--db=local');
  if (!that && !local)
    throw new Error(
      'Phải chọn --db=local (behayhoc_local trên máy) hoặc --db=that',
    );
  if (that && !a.includes('--toi-chac') && !a.includes('--thu'))
    throw new Error('Ghi DB thật cần thêm --toi-chac');
  const conn = await createConnection(
    local
      ? {
          host: '127.0.0.1',
          port: 3306,
          user: 'root',
          password: '',
          database: 'behayhoc_local',
          charset: 'utf8mb4',
        }
      : {
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT || 3306),
          user: process.env.DB_USERNAME,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_NAME,
          charset: 'utf8mb4',
        },
  );
  await conn.query(`CREATE TABLE IF NOT EXISTS nhat_ky_noi_dung (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    dot VARCHAR(40) NOT NULL,
    quizId INT UNSIGNED NOT NULL,
    hanhDong VARCHAR(10) NOT NULL,
    truoc JSON NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id), KEY idx_dot (dot)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  return { conn, db: local ? 'behayhoc_local' : String(process.env.DB_NAME) };
}

export const laThu = () => process.argv.includes('--thu');

export async function them(
  conn: Connection,
  dot: string,
  c: CauMoi,
): Promise<number> {
  if (laThu()) return 0;
  const [r] = await conn.query(
    `INSERT INTO quizzes (lessonId, exerciseNumber, difficultyLevel, questionType, questionText, optionsJson, correctAnswerJson, explanation, sortOrder, points, isActive, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, CAST(? AS JSON), CAST(? AS JSON), ?, ?, ?, 1, NOW(6), NOW(6))`,
    [
      c.lessonId,
      c.exerciseNumber,
      c.difficultyLevel,
      c.questionType,
      c.questionText,
      JSON.stringify(c.optionsJson),
      JSON.stringify(c.correctAnswerJson),
      c.explanation,
      c.sortOrder,
      c.points ?? 10,
    ],
  );
  const id = (r as { insertId: number }).insertId;
  await conn.query(
    'INSERT INTO nhat_ky_noi_dung (dot, quizId, hanhDong) VALUES (?, ?, ?)',
    [dot, id, 'them'],
  );
  return id;
}

export async function tat(conn: Connection, dot: string, ids: number[]) {
  if (laThu() || !ids.length) return;
  for (let i = 0; i < ids.length; i += 500) {
    const phan = ids.slice(i, i + 500);
    await conn.query(
      'UPDATE quizzes SET isActive = 0, updatedAt = NOW(6) WHERE id IN (?) AND isActive = 1',
      [phan],
    );
    await conn.query(
      'INSERT INTO nhat_ky_noi_dung (dot, quizId, hanhDong) VALUES ?',
      [phan.map((id) => [dot, id, 'tat'])],
    );
  }
}

/** Sửa tại chỗ một số cột, lưu bản trước để hoàn tác. */
export async function sua(
  conn: Connection,
  dot: string,
  q: Quiz,
  moi: Partial<
    Pick<
      Quiz,
      'questionText' | 'optionsJson' | 'correctAnswerJson' | 'explanation'
    >
  >,
) {
  if (laThu()) return;
  const truoc = {
    questionText: q.questionText,
    optionsJson: q.optionsJson,
    correctAnswerJson: q.correctAnswerJson,
    explanation: q.explanation,
  };
  await conn.query(
    'INSERT INTO nhat_ky_noi_dung (dot, quizId, hanhDong, truoc) VALUES (?, ?, ?, CAST(? AS JSON))',
    [dot, q.id, 'sua', JSON.stringify(truoc)],
  );
  const cot = Object.keys(moi) as (keyof typeof moi)[];
  const sql = cot
    .map((k) =>
      k === 'optionsJson' || k === 'correctAnswerJson'
        ? `${k} = CAST(? AS JSON)`
        : `${k} = ?`,
    )
    .join(', ');
  await conn.query(
    `UPDATE quizzes SET ${sql}, updatedAt = NOW(6) WHERE id = ?`,
    [
      ...cot.map((k) =>
        k === 'optionsJson' || k === 'correctAnswerJson'
          ? JSON.stringify(moi[k])
          : moi[k],
      ),
      q.id,
    ],
  );
}

/** Hoàn tác một đợt: xoá câu đã thêm, bật lại câu đã tắt, trả chữ cũ cho câu đã sửa. */
export async function hoan(conn: Connection, dot: string) {
  const [ds] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM nhat_ky_noi_dung WHERE dot = ? ORDER BY id DESC',
    [dot],
  );
  for (const d of ds) {
    if (d.hanhDong === 'them')
      await conn.query('DELETE FROM quizzes WHERE id = ?', [d.quizId]);
    else if (d.hanhDong === 'tat')
      await conn.query('UPDATE quizzes SET isActive = 1 WHERE id = ?', [
        d.quizId,
      ]);
    else if (d.hanhDong === 'sua') {
      const t = typeof d.truoc === 'string' ? JSON.parse(d.truoc) : d.truoc;
      await conn.query(
        'UPDATE quizzes SET questionText = ?, optionsJson = CAST(? AS JSON), correctAnswerJson = CAST(? AS JSON), explanation = ? WHERE id = ?',
        [
          t.questionText,
          JSON.stringify(t.optionsJson),
          JSON.stringify(t.correctAnswerJson),
          t.explanation,
          d.quizId,
        ],
      );
    }
  }
  await conn.query('DELETE FROM nhat_ky_noi_dung WHERE dot = ?', [dot]);
  return ds.length;
}

export function rng(hat: number) {
  let a = hat >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Rng = ReturnType<typeof rng>;
export const so = (r: Rng, a: number, b: number) =>
  a + Math.floor(r() * (b - a + 1));
export const chon = <T>(r: Rng, ds: readonly T[]): T =>
  ds[Math.floor(r() * ds.length)];
export function tron<T>(r: Rng, ds: T[]): T[] {
  const x = [...ds];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}
/** "12345" → "12 345" (cách viết số trong sách giáo khoa). */
export const vietSo = (n: number) =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
