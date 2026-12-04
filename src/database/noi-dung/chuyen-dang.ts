/**
 * Chuyển câu trắc nghiệm một đáp án sang dạng khác mà GIỮ NGUYÊN đáp án:
 *  - điền số (fill_blank): khi đề có chỗ "?" và đáp án là một số;
 *  - đúng / sai (true_false): ghép đề với một đáp án (đúng hoặc một phương án nhiễu);
 *  - nối (matching): gộp 4 phép tính ngắn "… = ?" có kết quả khác nhau.
 * Đáp án lấy từ chính câu gốc nên không thể sai hơn câu gốc.
 */
import type { CauMoi, Quiz, Rng } from './chung';
import { chon } from './chung';

type LuaChon = { key: string; text: string };

export function luaChon(q: Pick<Quiz, 'optionsJson'>): LuaChon[] {
  const o = q.optionsJson;
  if (Array.isArray(o)) {
    return o
      .map((x, i) =>
        typeof x === 'object' && x && 'text' in x
          ? {
              key: String((x as LuaChon).key ?? String.fromCharCode(65 + i)),
              text: String((x as LuaChon).text),
            }
          : { key: String.fromCharCode(65 + i), text: String(x) },
      )
      .filter((x) => x.text !== '');
  }
  if (o && typeof o === 'object')
    return Object.entries(o as Record<string, unknown>).map(([key, v]) => ({
      key,
      text: String(v),
    }));
  return [];
}

export function dapAnDung(
  q: Pick<Quiz, 'optionsJson' | 'correctAnswerJson'>,
): LuaChon | null {
  const ds = luaChon(q);
  const c = q.correctAnswerJson;
  const k =
    typeof c === 'string'
      ? c
      : Array.isArray(c) && c.length === 1
        ? String(c[0])
        : null;
  if (k === null) return null;
  return ds.find((x) => x.key === k) ?? ds.find((x) => x.text === k) ?? null;
}

/** "2 000", "3,5", "12" → số; còn lại null. */
export function laSo(t: string): boolean {
  return /^-?\d{1,3}( \d{3})*(,\d+)?$|^-?\d+(,\d+)?$/.test(t.trim());
}
const chuanSo = (t: string) => t.trim().replace(/ /g, '');

const CHO_TRONG =
  /(^|[\s=+\-×x:÷(])\?(?=$|[\s=+\-×x:÷).,]|\s*(phút|giờ|giây|ml|l|g|kg|m|cm|mm|dm|km|ngày|tuần|tháng|năm|°C|cm²|đồng))/;

/** Câu điền số từ một câu trắc nghiệm có "?" làm chỗ trống và đáp án là số. */
export function sangDienSo(q: Quiz): Omit<CauMoi, 'sortOrder'> | null {
  if (q.questionType !== 'single_choice') return null;
  const d = dapAnDung(q);
  if (!d || !laSo(d.text)) return null;
  const soDauHoi = (q.questionText.match(/\?/g) ?? []).length;
  // Toán có lời văn kết thúc bằng "… là:" và đáp án là MỘT số → điền số (đáp án vẫn duy nhất).
  if (
    soDauHoi === 0 &&
    /(là|bằng)\s*:\s*$/i.test(q.questionText.trim()) &&
    !/[<>]|ví dụ|có thể/i.test(q.questionText)
  ) {
    return {
      lessonId: q.lessonId,
      exerciseNumber: q.exerciseNumber,
      difficultyLevel: q.difficultyLevel ?? 'medium',
      questionType: 'fill_blank',
      questionText: `${q.questionText.trim()} [b1]`,
      optionsJson: [{ key: 'b1', text: '' }],
      correctAnswerJson: { b1: chuanSo(d.text) },
      explanation: q.explanation || `Kết quả: ${d.text}`,
    };
  }
  // Chỉ khi đề là một phép tính / phép đổi có "=" và "?" là đúng một chỗ trống (một đáp án duy nhất).
  if (
    soDauHoi !== 1 ||
    !q.questionText.includes('=') ||
    !CHO_TRONG.test(q.questionText) ||
    /[<>]|cần tìm|thỏa mãn|ví dụ/i.test(q.questionText)
  )
    return null;
  const text = q.questionText
    .replace(/\?/, '[b1]')
    .replace(/\.?\s*Số cần điền là:?\s*$/i, '');
  return {
    lessonId: q.lessonId,
    exerciseNumber: q.exerciseNumber,
    difficultyLevel: q.difficultyLevel ?? 'medium',
    questionType: 'fill_blank',
    questionText: text,
    optionsJson: [{ key: 'b1', text: '' }],
    correctAnswerJson: { b1: chuanSo(d.text) },
    explanation: q.explanation || `Kết quả: ${d.text}`,
  };
}

/** Ghép đề với một đáp án thành một mệnh đề. */
function menhDe(de: string, gt: string): string | null {
  const t = de.trim();
  if ((t.match(/\?/g) ?? []).length === 1 && CHO_TRONG.test(t))
    return t.replace(/\?/, gt);
  if (/(là|bằng|được)\s*:?\s*$/i.test(t))
    return `${t.replace(/:\s*$/, '')} ${gt}`;
  if (/:\s*$/.test(t)) return `${t} ${gt}`;
  return null;
}

/** Đúng / sai: nửa số câu ghép đáp án đúng, nửa ghép một phương án nhiễu. */
export function sangDungSai(q: Quiz, r: Rng): Omit<CauMoi, 'sortOrder'> | null {
  if (q.questionType !== 'single_choice') return null;
  const d = dapAnDung(q);
  if (!d) return null;
  const nhieu = luaChon(q).filter((x) => x.key !== d.key && x.text !== d.text);
  const dung = r() < 0.5 || !nhieu.length;
  const goc = dung ? d.text : chon(r, nhieu).text;
  // Ghép vào giữa câu thì viết thường chữ đầu ("Số tròn chục" → "số tròn chục"), trừ viết tắt / tên riêng.
  const gt =
    /^\p{Lu}\p{Ll}/u.test(goc) &&
    !/^(Việt|Hà|Nam|Bắc|Trung|An|Bình)\b/.test(goc)
      ? goc.charAt(0).toLowerCase() + goc.slice(1)
      : goc;
  const md = menhDe(q.questionText, gt);
  if (!md || md.length > 220) return null;
  return {
    lessonId: q.lessonId,
    exerciseNumber: q.exerciseNumber,
    difficultyLevel: q.difficultyLevel ?? 'medium',
    questionType: 'true_false',
    questionText: `Đúng hay sai? ${md}`,
    optionsJson: null,
    correctAnswerJson: dung,
    explanation: dung
      ? q.explanation || `Đúng: ${d.text}.`
      : `Sai. Đáp án đúng là ${d.text}. ${q.explanation ?? ''}`.trim(),
  };
}

/** Nối: 4 phép tính ngắn "… = ?" có kết quả là số khác nhau. Trả về câu nối + id các câu gốc. */
export function sangNoi(
  ds: Quiz[],
): { cau: Omit<CauMoi, 'sortOrder'>; goc: number[] } | null {
  const hop = ds.filter((q) => {
    const d = q.questionType === 'single_choice' ? dapAnDung(q) : null;
    return (
      d && laSo(d.text) && /^[^?]{1,30}=\s*\?\s*$/.test(q.questionText.trim())
    );
  });
  const chonRa: Quiz[] = [];
  const kq = new Set<string>();
  for (const q of hop) {
    const d = dapAnDung(q)!.text;
    if (kq.has(chuanSo(d))) continue;
    kq.add(chuanSo(d));
    chonRa.push(q);
    if (chonRa.length === 4) break;
  }
  if (chonRa.length < 4) return null;
  const keys = ['A', 'B', 'C', 'D'];
  const opts: Record<string, string> = {};
  const dung: Record<string, string> = {};
  chonRa.forEach((q, i) => {
    opts[keys[i]] = q.questionText.trim().replace(/\s*=\s*\?\s*$/, '');
    dung[keys[i]] = dapAnDung(q)!.text;
  });
  const q0 = chonRa[0];
  return {
    goc: chonRa.map((q) => q.id),
    cau: {
      lessonId: q0.lessonId,
      exerciseNumber: q0.exerciseNumber,
      difficultyLevel: q0.difficultyLevel ?? 'medium',
      questionType: 'matching',
      questionText: 'Nối phép tính với kết quả đúng',
      optionsJson: opts,
      correctAnswerJson: dung,
      explanation: keys.map((k) => `${opts[k]} = ${dung[k]}`).join('; '),
    },
  };
}
