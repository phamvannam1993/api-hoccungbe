/**
 * Hai loại thư giữ nhịp học, gửi cho bố mẹ (bố mẹ tắt chung với "Báo cáo tối" trong phần Gia đình):
 *  - Nhắc khi bé nghỉ: đúng 3 ngày và 7 ngày sau lần hoạt động cuối, hoặc 2 ngày sau khi tạo hồ sơ mà chưa học.
 *  - Báo cáo tuần: tối Chủ nhật, cho bé có hoạt động trong 7 ngày qua.
 * Giọng thư: không trách, không so sánh với bạn khác, luôn kèm MỘT việc nhỏ bố mẹ làm được ngay.
 */

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );

export type Thu = {
  subject: string;
  text: string;
  html: string;
  tomTat: string;
};

/** Công trình làng tiếp theo — cùng mốc với web (app/lang-cua-be/LangCuaBeClient.tsx). */
const LANG = [
  { ten: 'Nhà của bé', can: 0 },
  { ten: 'Thư viện Toán', can: 30 },
  { ten: 'Trường Tiếng Việt', can: 60 },
  { ten: 'Vườn Anh ngữ', can: 100 },
  { ten: 'Hồ cá', can: 150 },
  { ten: 'Sân chơi', can: 220 },
  { ten: 'Tàu ngắm sao', can: 300 },
  { ten: 'Khinh khí cầu', can: 400 },
];

export function langTiepTheo(saoDaKiem: number) {
  const c = LANG.find((x) => saoDaKiem < x.can);
  return c ? { ten: c.ten, conThieu: c.can - saoDaKiem } : null;
}

function khung(o: {
  nhan: string;
  tieuDe: string;
  than: string;
  nut: { href: string; chu: string };
  chan: string;
}) {
  return `<!doctype html><html lang="vi"><body style="margin:0;background:#fff7fa;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<p style="margin:0 0 4px;font-size:13px;color:#c81e5b;font-weight:bold;text-transform:uppercase;letter-spacing:.05em">${esc(o.nhan)}</p>
<h1 style="margin:0 0 16px;font-size:22px">${esc(o.tieuDe)}</h1>
${o.than}
<a href="${o.nut.href}" style="display:inline-block;background:#c81e5b;color:#fff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:12px">${esc(o.nut.chu)}</a>
<p style="font-size:12px;color:#6b7280;margin-top:20px">${esc(o.chan)}</p>
</div></body></html>`;
}

const CHAN = 'Bố mẹ tắt thư này trong Gia đình → "Báo cáo tối".';

/* ── Nhắc khi bé nghỉ ─────────────────────────────────────────────────── */

export type NhacNghi = {
  ten: string;
  /** Số ngày đã nghỉ; 0 = mới tạo hồ sơ, chưa học lần nào. */
  soNgay: number;
  saoDaKiem: number;
  baiCuoi?: string | null;
};

export function thuNhacNghi(n: NhacNghi, web: string): Thu {
  const link = `${web}/hoc-hom-nay`;
  const lang = n.soNgay > 0 ? langTiepTheo(n.saoDaKiem) : null;
  const subject =
    n.soNgay === 0
      ? `${n.ten} chưa học bài đầu tiên — 5 phút tối nay nhé`
      : n.soNgay >= 7
        ? `${n.ten} nghỉ học một tuần rồi — quay lại nhẹ nhàng nhé`
        : `${n.ten} nghỉ học ${n.soNgay} ngày — 5 phút tối nay để giữ nhịp`;
  const loi =
    n.soNgay === 0
      ? `Hồ sơ của ${n.ten} đã sẵn sàng. Bài đầu tiên chỉ khoảng 5 phút, có Hổ Con đọc đề cho con.`
      : `${n.ten} đã nghỉ ${n.soNgay} ngày. Không sao cả — chỉ cần 5 phút tối nay là con giữ được nhịp.`;
  const dong: string[] = [];
  if (n.baiCuoi) dong.push(`Bài gần nhất con học: ${n.baiCuoi}`);
  if (n.saoDaKiem > 0) dong.push(`Con đã có ${n.saoDaKiem} sao`);
  if (lang)
    dong.push(
      `Thêm ${lang.conThieu} sao nữa là ${lang.ten} trong Làng của con mọc lên`,
    );
  const viec =
    n.soNgay === 0
      ? 'Ngồi cạnh con lúc bấm "Bắt đầu" lần đầu — con sẽ tự làm tiếp được.'
      : 'Hỏi con: "Hôm nay mình làm 1 việc nhỏ trong Hôm nay nhé?" — để con tự bấm.';
  const text = [
    subject,
    '',
    loi,
    ...dong.map((x) => `• ${x}`),
    '',
    `Việc bố mẹ làm: ${viec}`,
    '',
    `Mở bài hôm nay: ${link}`,
    '',
    CHAN,
  ].join('\n');
  const html = khung({
    nhan: 'Bé Hay Học · Nhắc nhẹ',
    tieuDe: subject,
    than: `<p style="font-size:15px;line-height:1.5;margin:0 0 12px">${esc(loi)}</p>
${dong.length ? `<ul style="padding-left:18px;margin:0 0 12px;font-size:14px;line-height:1.6">${dong.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<div style="background:#fff9e0;border:1px solid #fde68a;border-radius:12px;padding:12px 14px;font-size:15px;line-height:1.5;margin-bottom:16px"><b>Việc bố mẹ làm:</b> ${esc(viec)}</div>`,
    nut: { href: link, chu: 'Mở bài hôm nay' },
    chan: CHAN,
  });
  return { subject, text, html, tomTat: `${loi} ${viec}` };
}

/* ── Báo cáo tuần ─────────────────────────────────────────────────────── */

export type BaoCaoTuan = {
  ten: string;
  /** 7 ngày, cũ → mới, YYYY-MM-DD. */
  ngay: string[];
  /** Ngày có hoạt động (tập con của `ngay`). */
  ngayHoc: string[];
  soBai: number;
  phut: number;
  tongCau: number;
  tongDung: number;
  saoDaKiem: number;
  /** Số đề thi đã nộp trong tuần và điểm trung bình quy về thang 10. */
  soDe?: number;
  diemDe?: number | null;
  gioi?: string | null;
  canOn?: string | null;
};

const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function nhanXetTuan(b: BaoCaoTuan): string {
  const d = b.ngayHoc.length;
  if (d >= 5) return `${b.ten} học ${d}/7 ngày — một tuần rất đều!`;
  if (d >= 3)
    return `${b.ten} học ${d}/7 ngày. Tuần sau thử thêm 1 ngày nữa nhé.`;
  return `${b.ten} học ${d}/7 ngày. Mỗi ngày 5–10 phút là đủ để nhớ lâu.`;
}

export function thuBaoCaoTuan(b: BaoCaoTuan, web: string): Thu {
  const dau = b.ngay[0].slice(5).split('-').reverse().join('/');
  const cuoi = b.ngay[6].slice(5).split('-').reverse().join('/');
  const subject = `Tuần của ${b.ten} (${dau}–${cuoi}): học ${b.ngayHoc.length}/7 ngày`;
  const nx = nhanXetTuan(b);
  const hoc = new Set(b.ngayHoc);
  const lang = langTiepTheo(b.saoDaKiem);
  const dong: string[] = [];
  if (b.soBai) dong.push(`${b.soBai} bài, khoảng ${b.phut} phút`);
  if (b.tongCau) dong.push(`Đúng ${b.tongDung}/${b.tongCau} câu`);
  if (b.soDe)
    dong.push(
      `${b.soDe} đề thi${b.diemDe != null ? `, trung bình ${b.diemDe}/10 điểm` : ''}`,
    );
  if (b.gioi) dong.push(`Làm tốt nhất: ${b.gioi}`);
  if (b.canOn) dong.push(`Nên ôn lại: ${b.canOn}`);
  dong.push(
    lang
      ? `${b.saoDaKiem} sao · còn ${lang.conThieu} sao nữa là ${lang.ten} mọc lên`
      : `${b.saoDaKiem} sao · Làng của con đã xây xong`,
  );
  const viec = b.canOn
    ? `Cuối tuần sau, ngồi cùng con ôn lại "${b.canOn}" 10 phút.`
    : 'Chọn cùng con 1 món quà nhỏ khi đủ sao (Gia đình → Quà thật bố mẹ hứa).';
  const link = `${web}/gia-dinh`;
  const chuoi = b.ngay
    .map(
      (n) =>
        `${THU[new Date(`${n}T12:00:00Z`).getUTCDay()]}${hoc.has(n) ? '●' : '○'}`,
    )
    .join(' ');
  const text = [
    subject,
    '',
    nx,
    chuoi,
    ...dong.map((x) => `• ${x}`),
    '',
    `Việc bố mẹ làm tuần tới: ${viec}`,
    '',
    `Xem chi tiết: ${link}`,
    '',
    CHAN,
  ].join('\n');
  const o = b.ngay
    .map((n) => {
      const co = hoc.has(n);
      return `<td style="text-align:center;padding:0 2px"><div style="width:34px;height:34px;line-height:34px;margin:0 auto;border-radius:50%;font-size:14px;font-weight:bold;${co ? 'background:#f97316;color:#fff' : 'background:#f1f5f9;color:#94a3b8'}">${co ? '✓' : ''}</div><span style="font-size:11px;color:#6b7280">${THU[new Date(`${n}T12:00:00Z`).getUTCDay()]}</span></td>`;
    })
    .join('');
  const html = khung({
    nhan: `Bé Hay Học · Tuần ${dau}–${cuoi}`,
    tieuDe: `Tuần của ${b.ten}`,
    than: `<table role="presentation" width="100%" style="border-collapse:collapse;margin-bottom:12px"><tr>${o}</tr></table>
<p style="font-size:15px;line-height:1.5;margin:0 0 12px">${esc(nx)}</p>
<ul style="padding-left:18px;margin:0 0 12px;font-size:14px;line-height:1.6">${dong.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<div style="background:#fff9e0;border:1px solid #fde68a;border-radius:12px;padding:12px 14px;font-size:15px;line-height:1.5;margin-bottom:16px"><b>Việc bố mẹ làm tuần tới:</b> ${esc(viec)}</div>`,
    nut: { href: link, chu: 'Mở phần Gia đình' },
    chan: CHAN,
  });
  return { subject, text, html, tomTat: `${nx} ${viec}` };
}
