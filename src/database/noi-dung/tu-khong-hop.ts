/** Đổi ví dụ không hợp với trẻ: "lon bia" → "lon sữa", "viên đạn bi" → "viên bi sắt". */
import type { Connection, RowDataPacket } from 'mysql2/promise';
import { sua, type Quiz } from './chung';

const DOI: [RegExp, string][] = [
  [/Lon bia/g, 'Lon sữa'],
  [/lon bia/g, 'lon sữa'],
  [/Viên đạn bi/g, 'Viên bi sắt'],
  [/viên đạn bi/g, 'viên bi sắt'],
];
const doi = (s: string) => DOI.reduce((t, [a, b]) => t.replace(a, b), s);

export async function suaTuKhongHop(conn: Connection, dot: string) {
  const [ds] = await conn.query<(Quiz & RowDataPacket)[]>(
    `SELECT * FROM quizzes WHERE CONVERT(CONCAT(questionText,' ',IFNULL(CAST(optionsJson AS CHAR),''),' ',IFNULL(CAST(correctAnswerJson AS CHAR),''),' ',IFNULL(explanation,'')) USING utf8mb4) COLLATE utf8mb4_unicode_ci REGEXP 'lon bia|viên đạn|Lon bia|Viên đạn'`,
  );
  const mau: string[] = [];
  for (const q of ds) {
    const moi = {
      questionText: doi(q.questionText),
      optionsJson: JSON.parse(doi(JSON.stringify(q.optionsJson))),
      correctAnswerJson: JSON.parse(doi(JSON.stringify(q.correctAnswerJson))),
      explanation: doi(q.explanation ?? ''),
    };
    mau.push(`#${q.id}: ${moi.questionText.slice(0, 90)}`);
    await sua(conn, dot, q, moi);
  }
  return { soCau: ds.length, mau };
}
