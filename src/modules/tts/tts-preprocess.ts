/**
 * PORT NGUYÊN VĂN từ FE (app/components/edu/QuizPlayPage.tsx: preprocessTTS/numToVi/VI_NUMBERS).
 * Batch phải sinh audio cho ĐÚNG text mà FE gửi tới /api/tts, nếu không sẽ đọc sai (vd "5 B1")
 * và cacheKey không khớp read path. Giữ y hệt logic FE.
 */
import { docDaySo } from './doc-day-so';
const VI_NUMBERS: Record<number, string> = {
  0: 'không', 1: 'một', 2: 'hai', 3: 'ba', 4: 'bốn', 5: 'năm',
  6: 'sáu', 7: 'bảy', 8: 'tám', 9: 'chín', 10: 'mười',
  11: 'mười một', 12: 'mười hai', 13: 'mười ba', 14: 'mười bốn', 15: 'mười lăm',
  16: 'mười sáu', 17: 'mười bảy', 18: 'mười tám', 19: 'mười chín', 20: 'hai mươi',
};

function numToVi(n: number): string {
  if (VI_NUMBERS[n] !== undefined) return VI_NUMBERS[n];
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    const tensWord = ['', '', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'][tens];
    const onesWord = ones === 0 ? '' : ones === 5 ? ' lăm' : ones === 1 ? ' mốt' : ' ' + VI_NUMBERS[ones];
    return `${tensWord} mươi${onesWord}`;
  }
  return String(n);
}

export function preprocessTTS(text: string): string {
  // Dãy số "1 - 2 - ... - 5": dấu gạch là ngắt nghỉ, không phải "trừ" (giống FE app/lib/docDaySo.ts)
  return docDaySo(text)
    .replace(/[\u{1F000}-\u{1FFFF}|\u{2600}-\u{27BF}|\u{1F300}-\u{1F9FF}|\u{FE00}-\u{FE0F}|\u{200D}]/gu, '')
    .replace(/[Dd]ấu\s+nào\s+đúng\?\s*(\d+)\s*_\s*(\d+)/g, (_m, a, b) =>
      `${numToVi(parseInt(a))} lớn hơn, bé hơn hay bằng ${numToVi(parseInt(b))}?`,
    )
    .replace(/(\d+)\s*\[b\d+\]\s*(\d+)\s*\(điền dấu so sánh\)/gi, (_m, a, b) =>
      `${numToVi(parseInt(a))} lớn hơn, bé hơn hay bằng ${numToVi(parseInt(b))}?`,
    )
    // Dãy số có ô trống [bN] (điền SỐ còn thiếu): "5 [b1] 3 [b2] 1" → "năm, mấy, ba, mấy, một".
    // Đọc lần lượt từng phần tử theo thứ tự (số → chữ, ô trống → "mấy"), giữ đúng vị trí ô trống.
    .replace(/(?:\d+|\[b\d+\])(?:\s+(?:\d+|\[b\d+\]))+/g, (m) =>
      m
        .trim()
        .split(/\s+/)
        .map((t) => (/^\[b\d+\]$/.test(t) ? 'mấy' : numToVi(parseInt(t))))
        .join(', '),
    )
    .replace(/\[b\d+\]/g, 'mấy')
    .replace(/[Dd]iền dấu[^:]*:\s*(.*?)\s*\[\?\]\s*([\w\d\s+\-×÷=<>]+)/g, (_m, left, right) => {
      const mathToVi = (s: string) =>
        s
          .replace(/(?<!\d)(\d)[-−–](\d)/g, '$1 đến $2')
          .replace(/[+＋]/g, ' cộng ')
          .replace(/[-−–]/g, ' trừ ')
          .replace(/[×✕*＊·]/g, ' nhân ')
          .replace(/[÷]/g, ' chia ')
          .replace(/\d+/g, (n) => numToVi(parseInt(n)))
          .trim();
      return `Điền dấu so sánh thích hợp vào chỗ trống: ${mathToVi(left)} như thế nào so với ${mathToVi(right)}?`;
    })
    .replace(/\[\?\]/g, 'như thế nào so với')
    .replace(/_{2,}/g, 'mấy')
    .replace(/_/g, 'mấy')
    .replace(/\?/g, '')
    .replace(/(?<!\d)(\d)[-−–](\d)/g, '$1 đến $2')
    .replace(/[+＋]/g, ' cộng ')
    /* ĐƠN VỊ ĐO VIẾT TẮT → ĐỌC THÀNH CHỮ.
     *
     * Soát 1.682 câu hỏi của khoá IQ ngày 17/10/2026: còn 110 chỗ "cm", 55 "kg",
     * 20 "dm", cùng km/mm/ml/cm². Để nguyên thì máy đánh vần từng chữ cái
     * ("xê em"), nghe không ra đơn vị nào.
     *
     * Viết LIỀN, không gạch nối: chính dấu gạch trong "xăng-ti-mét" là thứ đã bị
     * đọc thành "trừ" ở luật ngay dưới đây.
     *
     * Chỉ đổi khi đứng SAU MỘT CON SỐ (`(?<=\d\s?)`) và không dính chữ cái khác:
     * "5 cm" là đơn vị, còn "cm" trong một từ bất kỳ thì không. Thiếu chốt này thì
     * "g" nuốt mọi chữ g đứng lẻ, "l" nuốt mọi chữ l. */
    .replace(/(?<=\d\s{0,2})(cm|dm|mm|km|kg|ml|m)(²|2)?(?![\p{L}\d])/gu, (_m, dv: string, mu?: string) => {
      const ten: Record<string, string> = {
        cm: 'xăng ti mét', dm: 'đề xi mét', mm: 'mi li mét', km: 'ki lô mét',
        kg: 'ki lô gam', ml: 'mi li lít', m: 'mét',
      };
      return ` ${ten[dv.toLowerCase()] ?? dv}${mu ? ' vuông' : ''} `;
    })
    /* PHÂN SỐ "1/4" → "một phần tư". Soát thấy 2 chỗ ra "một/bốn", máy đọc dấu gạch
     * chéo thành "gạch chéo" hoặc nuốt mất. Đặt TRƯỚC luật chia để "/" của phân số
     * không bị hiểu thành phép chia. */
    .replace(/(?<![\d/])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d/])/g, (_m, a: string, b: string) => {
      const mau: Record<string, string> = { '2': 'hai', '3': 'ba', '4': 'tư', '5': 'năm', '6': 'sáu', '8': 'tám', '10': 'mười' };
      return ` ${numToVi(parseInt(a))} phần ${mau[b] ?? numToVi(parseInt(b))} `;
    })
    /* GẠCH NỐI GIỮA HAI CHỮ CÁI LÀ TỪ GHÉP, KHÔNG PHẢI PHÉP TRỪ.
     *
     * Dòng dưới đổi MỌI dấu gạch thành " trừ " — đúng cho "9-4" nhưng sai cho
     * "xăng-ti-mét", máy đọc thành "xăng trừ ti trừ mét" (thầy nghe thấy 17/10/2026).
     * Cùng họ: "ki-lô-gam", "mi-li-mét", "ki-lô-mét", "A-ra-bi-ca".
     *
     * Đổi thành KHOẢNG TRẮNG chứ không xoá hẳn: "xăngtimét" dính liền thì máy đọc
     * cũng sai. Phải chạy TRƯỚC luật phép trừ, nếu không chẳng còn gạch nào để xét. */
    .replace(/(?<=\p{L})[-−–](?=\p{L})/gu, ' ')
    .replace(/[-−–]/g, ' trừ ')
    .replace(/[×✕*＊·]/g, ' nhân ')
    .replace(/(?<=\w)\s+:\s+(?=\w)/g, ' chia ')
    .replace(/(\d)\s*:\s*(\d)/g, '$1 chia $2')
    .replace(/[÷]/g, ' chia ')
    .replace(/=/g, ' bằng ')
    .replace(/</g, ' nhỏ hơn ')
    .replace(/>/g, ' lớn hơn ')
    .replace(/≤/g, ' nhỏ hơn hoặc bằng ')
    .replace(/≥/g, ' lớn hơn hoặc bằng ')
    .replace(/≠/g, ' khác ')
    .replace(/\d+/g, (m) => numToVi(parseInt(m)))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * PORT NGUYÊN VĂN từ FE (app/api/tts/route.ts: PHONICS + toVietnamesePhonics).
 * Cách đọc "âm" tiếng Việt cho chữ cái/phụ âm đơn lẻ (TTS đọc sai gh, ch, tr, ng…).
 * Chỉ thay chữ cái/âm ĐỨNG RIÊNG (vd "chữ ghép ch", "Ghép b + a"); từ nhiều chữ giữ nguyên.
 */
const PHONICS: Record<string, string> = {
  b: 'bờ', c: 'cờ', d: 'dờ', đ: 'đờ', g: 'gờ', h: 'hờ', k: 'ca', l: 'lờ', m: 'mờ',
  n: 'nờ', p: 'pờ', q: 'quy', r: 'rờ', s: 'sờ', t: 'tờ', v: 'vờ', x: 'xờ',
  ch: 'chờ', gh: 'gờ', gi: 'giờ', kh: 'khờ', ng: 'ngờ', ngh: 'ngờ', nh: 'nhờ',
  ph: 'phờ', qu: 'quờ', th: 'thờ', tr: 'trờ',
};

export function toVietnamesePhonics(text: string): string {
  const tokens = text.trim().toLowerCase().split(/[\s.,;:!?]+/).filter(Boolean);
  if (!tokens.length) return text;
  const uniq = Array.from(new Set(tokens));
  if (uniq.length === 1 && PHONICS[uniq[0]]) return PHONICS[uniq[0]];
  return text.replace(/\p{L}+/gu, (w) => PHONICS[w.toLowerCase()] ?? w);
}
