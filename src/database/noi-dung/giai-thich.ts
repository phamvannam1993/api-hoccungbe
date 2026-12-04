/**
 * Viết lại lời giải thích dạng "Đáp án đúng là X." thành lời giải có lý do, theo quy luật của dạng câu.
 * Chỉ áp dụng khi nhận ra mẫu câu; không nhận ra thì giữ nguyên (không bịa).
 * 02/12/2026: Toán 3 63%, Tiếng Việt 3 49%, Tiếng Việt 1 48%, Tiếng Anh 1 44% lời giải chỉ nhắc đáp án.
 */
import type { Quiz } from './chung';
import { dapAnDung, luaChon } from './chuyen-dang';

export const CHI_NHAC_DAP_AN = /^(Đáp án( đúng)? (là|:)|Chọn) [^.]{0,40}\.?$/;

const KIEU_CAU: Record<string, string> = {
  'câu kể': 'dùng để kể, tả hoặc giới thiệu; cuối câu có dấu chấm',
  'câu hỏi': 'dùng để hỏi; cuối câu có dấu chấm hỏi',
  'câu cảm':
    'bộc lộ cảm xúc (thường có ôi, chao ôi, quá, lắm…); cuối câu thường có dấu chấm than',
  'câu khiến':
    'dùng để yêu cầu, đề nghị, khuyên bảo (thường có hãy, đừng, chớ, nhé…); cuối câu có dấu chấm than hoặc dấu chấm',
};
const LOAI_TU: Record<string, string> = {
  'sự vật': 'gọi tên người, con vật, đồ vật, cây cối…',
  'hoạt động': 'chỉ việc làm, cử động của người hoặc con vật',
  'đặc điểm': 'chỉ màu sắc, hình dáng, tính tình… của người, vật',
  'người thân': 'chỉ người trong gia đình, họ hàng',
  'tình cảm': 'chỉ tình yêu, sự gắn bó, cảm xúc',
};
const THANH: Record<string, string> = {
  hỏi: 'dấu hỏi',
  ngã: 'dấu ngã',
  sắc: 'dấu sắc',
  huyền: 'dấu huyền',
  nặng: 'dấu nặng',
};

const q2 = (s: string) => `"${s}"`;

/** Trả về lời giải mới, hoặc null nếu không có quy luật phù hợp. */
export function giaiThichMoi(q: Quiz): string | null {
  const cu = (q.explanation ?? '').trim();
  const chiNhac =
    CHI_NHAC_DAP_AN.test(cu) ||
    /^Sai\. Đáp án đúng là [^.]{0,40}\.( Đáp án( đúng)? (là|:) [^.]{0,40}\.?)?$/.test(
      cu,
    );
  if (!chiNhac) return null;
  // Câu điền số / đúng-sai (thường là câu đã chuyển dạng) → giải theo phép tính trong đề.
  if (q.questionType === 'fill_blank') {
    const gt = (q.correctAnswerJson as { b1?: string })?.b1;
    return gt
      ? giaiTheoDe(q.questionText.replace('[b1]', '?'), String(gt))
      : null;
  }
  if (q.questionType === 'true_false') {
    const md = q.questionText.replace(/^Đúng hay sai\?\s*/, '');
    const pt = md.match(
      /^([\d\s]+)\s*([+\-−×x:])\s*([\d\s]+)\s*=\s*([\d\s]+)$/,
    );
    if (!pt) return null;
    const that = tinh(pt[1], pt[2], pt[3]);
    if (that === null) return null;
    const ghi = so(pt[4]);
    return ghi === that
      ? `Đúng: ${giaiPhepTinh(`${pt[1].trim()} ${pt[2]} ${pt[3].trim()}`, String(that))}`
      : `Sai: ${giaiPhepTinh(`${pt[1].trim()} ${pt[2]} ${pt[3].trim()}`, String(that))} Không phải ${pt[4].trim()}.`;
  }
  if (q.questionType !== 'single_choice') return null;
  const d = dapAnDung(q);
  if (!d) return null;
  const da = d.text.trim();
  const de = q.questionText.trim();
  const theoDe = giaiTheoDe(de, da);
  if (theoDe) return theoDe;
  const sai = luaChon(q)
    .filter((x) => x.key !== d.key)
    .map((x) => x.text.trim());
  let m: RegExpMatchArray | null;

  // Âm đầu: Tiếng "nhỏ" bắt đầu bằng âm gì?
  if ((m = de.match(/^Tiếng "(.+)" bắt đầu bằng âm gì\??$/i))) {
    const t = m[1].normalize('NFC');
    if (t.toLowerCase().startsWith(da.toLowerCase()) && t.length > da.length)
      return `Tiếng ${q2(t)} = âm ${q2(da)} + phần ${q2(t.slice(da.length))}, nên âm đầu là ${q2(da)}.`;
  }
  // Chính tả
  if (/viết đúng chính tả/i.test(de))
    return `${q2(da)} viết đúng chính tả.${sai.length ? ` Các cách viết ${sai.map(q2).join(', ')} là sai.` : ''}`;
  // Kiểu câu
  if (
    (m = de.match(/(câu kể|câu hỏi|câu cảm|câu khiến)/i)) &&
    /^Câu nào là/i.test(de)
  ) {
    const k = m[1].toLowerCase();
    return `${q2(da)} là ${k}: ${KIEU_CAU[k]}.`;
  }
  if (
    /kiểu câu gì|là kiểu câu nào|thuộc kiểu câu/i.test(de) &&
    KIEU_CAU[da.toLowerCase()]
  )
    return `Đây là ${da.toLowerCase()}: ${KIEU_CAU[da.toLowerCase()]}.`;
  // Từ láy
  if (/từ láy/i.test(de) && /^Từ nào là từ láy/i.test(de))
    return `${q2(da)} là từ láy: các tiếng có âm đầu hoặc vần được lặp lại.`;
  // Loại từ
  if (
    (m = de.match(
      /^Từ nào chỉ (sự vật|hoạt động|đặc điểm|người thân|tình cảm)/i,
    ))
  ) {
    const k = m[1].toLowerCase();
    return `${q2(da)} là từ chỉ ${k}: từ ${LOAI_TU[k]}.`;
  }
  // Vần
  if (
    (m = de.match(
      /(?:Nhóm|Dãy) nào gồm toàn (?:các )?tiếng có vần (\S+?)\??$/i,
    ))
  )
    return `Các tiếng ${da} đều có vần ${q2(m[1])}.`;
  if ((m = de.match(/^Tiếng nào (?:dưới đây )?có vần (\S+?)\??$/i)))
    return `Tiếng ${q2(da)} có vần ${q2(m[1])}.`;
  if ((m = de.match(/^Tiếng nào có thanh (hỏi|ngã|sắc|huyền|nặng)\??$/i)))
    return `Tiếng ${q2(da)} có ${THANH[m[1].toLowerCase()]}.`;
  // Tiếng Anh
  if ((m = de.match(/^'(.+)' nghĩa là:?$/)))
    return `${q2(m[1])} nghĩa là ${q2(da)}.`;
  if ((m = de.match(/^'(.+)' hỏi về:?$/)))
    return `Câu ${q2(m[1])} dùng để hỏi về ${da.charAt(0).toLowerCase()}${da.slice(1)}.`;
  // Phép tính
  return null;
}

const so = (t: string) => Number(t.replace(/\s/g, ''));

/** Lời giải cho phép tính hai số: chia → kiểm lại bằng nhân; cộng/trừ → từng hàng có nhớ / mượn. */
function giaiPhepTinh(bieuThuc: string, kq: string): string {
  const m = bieuThuc.match(/^([\d\s]+)\s*([+\-−×x:])\s*([\d\s]+)$/);
  if (!m) return `${bieuThuc} = ${kq}.`;
  const a = so(m[1]),
    b = so(m[3]),
    op = m[2];
  if (op === ':' && b)
    return `${bieuThuc} = ${kq}, vì ${kq} × ${m[3].trim()} = ${m[1].trim()}.`;
  if ((op === '×' || op === 'x') && a <= 10 && b <= 10)
    return `${bieuThuc} = ${kq} (bảng nhân ${a}).`;
  if (op === '+' || op === '-' || op === '−') {
    const cong = op === '+';
    const A = String(a).split('').reverse().map(Number),
      B = String(b).split('').reverse().map(Number);
    const hang = ['đơn vị', 'chục', 'trăm', 'nghìn', 'chục nghìn'];
    const buoc: string[] = [];
    let nho = 0;
    for (let i = 0; i < Math.max(A.length, B.length) && i < hang.length; i++) {
      const x = A[i] ?? 0,
        y = B[i] ?? 0;
      if (cong) {
        const t = x + y + nho;
        buoc.push(
          `hàng ${hang[i]}: ${x} + ${y}${nho ? ' + 1' : ''} = ${t}${t >= 10 ? `, viết ${t % 10} nhớ 1` : ''}`,
        );
        nho = t >= 10 ? 1 : 0;
      } else {
        const tru = y + nho;
        const muon = x < tru;
        buoc.push(
          `hàng ${hang[i]}: ${muon ? `${x + 10}` : x} − ${y}${nho ? ' − 1' : ''} = ${(muon ? x + 10 : x) - tru}${muon ? ' (mượn 1)' : ''}`,
        );
        nho = muon ? 1 : 0;
      }
    }
    if (buoc.length <= 1) return `${bieuThuc} = ${kq}.`;
    return `${buoc.join('; ')}. Vậy ${bieuThuc} = ${kq}.`;
  }
  return `${bieuThuc} = ${kq}.`;
}

function tinh(a: string, op: string, b: string): number | null {
  const x = so(a),
    y = so(b);
  if (op === '+') return x + y;
  if (op === '-' || op === '−') return x - y;
  if (op === '×' || op === 'x') return x * y;
  if (op === ':' && y && x % y === 0) return x / y;
  return null;
}

/** Lời giải dựa vào chính đề (phép tính, số liền trước/sau, gấp/giảm, so sánh, làm tròn). */
function giaiTheoDe(de: string, da: string): string | null {
  let m: RegExpMatchArray | null;
  if ((m = de.match(/^([\d\s]+)\s*([+\-−×x:])\s*([\d\s]+)\s*=\s*\?$/)))
    return giaiPhepTinh(`${m[1].trim()} ${m[2]} ${m[3].trim()}`, da);
  if (
    (m = de.match(/^([\d\s()+\-−×x:]+?)\s*=\s*\?$/)) &&
    /[()]|.*[+\-−×x:].*[+\-−×x:]/.test(m[1])
  ) {
    const b = tinhTungBuoc(m[1]);
    if (b && String(b.kq) === da.replace(/\s/g, '')) return b.loi;
  }
  if ((m = de.match(/^Số liền sau của ([\d\s]+) là\??:?$/i)))
    return `Số liền sau hơn số đã cho 1 đơn vị: ${m[1].trim()} + 1 = ${da}.`;
  if ((m = de.match(/^Số liền trước của ([\d\s]+) là\??:?$/i)))
    return `Số liền trước kém số đã cho 1 đơn vị: ${m[1].trim()} − 1 = ${da}.`;
  if ((m = de.match(/^Gấp ([\d\s]+) lên ([\d\s]+) lần\??$/i)))
    return `Gấp một số lên nhiều lần thì nhân: ${m[1].trim()} × ${m[2].trim()} = ${da}.`;
  if ((m = de.match(/^Giảm ([\d\s]+) đi ([\d\s]+) lần\??$/i)))
    return `Giảm một số đi nhiều lần thì chia: ${m[1].trim()} : ${m[2].trim()} = ${da}.`;
  if (
    (m = de.match(/^So sánh:?\s*([\d\s]+?)\s*(?:\.\.\.|…)\s*([\d\s]+)$/i)) &&
    /^[<>=]$/.test(da)
  )
    return `${m[1].trim()} ${da} ${m[2].trim()}: so sánh lần lượt từ hàng cao nhất sang phải.`;
  if ((m = de.match(/^Làm tròn ([\d\s]+) đến hàng (chục|trăm|nghìn)\??$/i))) {
    const n = so(m[1]),
      dv = m[2] === 'chục' ? 10 : m[2] === 'trăm' ? 100 : 1000;
    const sau = Math.floor((n % dv) / (dv / 10));
    return `Xét chữ số ngay sau hàng ${m[2]} là ${sau}: ${sau >= 5 ? 'từ 5 trở lên thì làm tròn lên' : 'bé hơn 5 thì làm tròn xuống'}, được ${da}.`;
  }
  return null;
}

/** Tính biểu thức số nguyên có ngoặc, nhân chia trước cộng trừ sau; trả về lời giải từng bước. */
function tinhTungBuoc(bt: string): { kq: number; loi: string } | null {
  let t = bt.replace(/\s+/g, '').replace(/x/g, '×').replace(/−/g, '-');
  if (!/^[\d()+\-×:]+$/.test(t)) return null;
  const buoc: string[] = [];
  const phang = (e: string): number | null => {
    const tk = e.match(/\d+|[+\-×:]/g);
    if (!tk) return null;
    const ds: (number | string)[] = [];
    for (let i = 0; i < tk.length; i++) {
      if (tk[i] === '×' || tk[i] === ':') {
        const a = ds.pop() as number,
          b = Number(tk[++i]);
        if (tk[i - 1] === ':' && (b === 0 || a % b)) return null;
        const v = tk[i - 1] === '×' ? a * b : a / b;
        buoc.push(`${a} ${tk[i - 1]} ${b} = ${v}`);
        ds.push(v);
      } else ds.push(/\d/.test(tk[i]) ? Number(tk[i]) : tk[i]);
    }
    let v = ds[0] as number;
    for (let i = 1; i < ds.length; i += 2) {
      const b = ds[i + 1] as number;
      const truoc = v;
      v = ds[i] === '+' ? v + b : v - b;
      if (ds.length > 3 || buoc.length)
        buoc.push(`${truoc} ${ds[i] === '+' ? '+' : '−'} ${b} = ${v}`);
    }
    return v;
  };
  let m: RegExpMatchArray | null;
  while ((m = t.match(/\(([^()]+)\)/))) {
    const v = phang(m[1]);
    if (v === null || v < 0) return null;
    if (/[+\-×:]/.test(m[1]) && !buoc.some((x) => x.endsWith(`= ${v}`)))
      buoc.push(
        `${m[1].replace(/([+\-×:])/g, ' $1 ').replace(/-/g, '−')} = ${v}`,
      );
    t = t.replace(m[0], String(v));
  }
  const kq = phang(t);
  if (kq === null || kq < 0) return null;
  const coNgoac = /[()]/.test(bt);
  return {
    kq,
    loi: `${coNgoac ? 'Làm trong ngoặc trước' : 'Nhân, chia trước; cộng, trừ sau'}: ${buoc.join('; ')}. Vậy ${bt.trim()} = ${kq}.`,
  };
}
