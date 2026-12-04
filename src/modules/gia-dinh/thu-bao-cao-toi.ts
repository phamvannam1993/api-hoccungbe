/** Nội dung báo cáo tối: số liệu thật trong ngày + MỘT việc bố mẹ làm tối nay. */
export type BaoCaoToi = {
  ten: string;
  ngay: string;
  soBai: number;
  phut: number;
  tongCau: number;
  tongDung: number;
  gioi?: string;
  canOn?: string;
  cauSai: string[];
  doc: { ten: string; diem: number }[];
  choiCung: boolean;
  tapTrung?: { phut: number; roiMan: number; phien: number } | null;
};

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );

export function duongBaoCaoToi(childId: number, ngay: string) {
  return `/bao-cao/toi?be=${childId}&ngay=${ngay}`;
}

/** Câu nhận xét ngắn, không so sánh với bạn khác, không chê. */
function nhanXet(bc: BaoCaoToi): string {
  if (!bc.soBai && !bc.doc.length)
    return `Hôm nay ${bc.ten} chưa học bài nào. Mai mình học 10 phút thôi nhé!`;
  const pct = bc.tongCau ? Math.round((bc.tongDung / bc.tongCau) * 100) : 0;
  if (pct >= 85) return `${bc.ten} làm đúng ${pct}% — rất chắc tay!`;
  if (pct >= 60) return `${bc.ten} làm đúng ${pct}%, còn vài chỗ cần ôn thêm.`;
  return `${bc.ten} đang tập làm quen, đúng ${pct}%. Ôn lại 1 bài tối nay là đủ.`;
}

function viecToiNay(bc: BaoCaoToi): string {
  if (bc.canOn)
    return `Hỏi con 1 câu trong bài "${bc.canOn}" lúc ăn tối — đừng nói đáp án, để con tự nghĩ.`;
  if (bc.doc.length && bc.doc.some((d) => d.diem < 80))
    return 'Nghe con đọc lại bài đọc hôm nay một lần, khen chỗ con đọc rõ.';
  if (!bc.choiCung)
    return 'Mở "5 phút chơi cùng con" trong app — có sẵn kịch bản, không cần chuẩn bị.';
  return 'Khen con một câu cụ thể về điều con làm tốt hôm nay.';
}

export function thuBaoCaoToi(bc: BaoCaoToi, web: string) {
  const [y, m, d] = bc.ngay.split('-');
  const subject = `Tối nay của ${bc.ten} (${d}/${m}): ${bc.soBai} bài, ${bc.phut} phút`;
  const nx = nhanXet(bc);
  const viec = viecToiNay(bc);
  const dong: string[] = [];
  if (bc.gioi) dong.push(`Làm tốt: ${bc.gioi}`);
  if (bc.canOn) dong.push(`Cần ôn: ${bc.canOn}`);
  for (const x of bc.doc) dong.push(`Đọc "${x.ten}": ${x.diem}/100`);
  if (bc.choiCung) dong.push('Đã chơi cùng bố mẹ hôm nay');
  if (bc.tapTrung)
    dong.push(
      `Tập trung ${bc.tapTrung.phut} phút (${bc.tapTrung.phien} phiên), rời màn hình ${bc.tapTrung.roiMan} lần`,
    );
  const link = `${web}/gia-dinh`;

  const text = [
    subject,
    '',
    nx,
    ...dong.map((x) => `• ${x}`),
    ...(bc.cauSai.length
      ? ['', 'Câu con làm sai:', ...bc.cauSai.map((c) => `- ${c}`)]
      : []),
    '',
    `Việc bố mẹ làm tối nay: ${viec}`,
    '',
    `Xem chi tiết / tắt báo cáo: ${link}`,
  ].join('\n');

  const html = `<!doctype html><html lang="vi"><body style="margin:0;background:#fff7fa;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<p style="margin:0 0 4px;font-size:13px;color:#c81e5b;font-weight:bold;text-transform:uppercase;letter-spacing:.05em">Bé Hay Học · ${d}/${m}/${y}</p>
<h1 style="margin:0 0 16px;font-size:22px">Tối nay của ${esc(bc.ten)}</h1>
<table role="presentation" width="100%" style="border-collapse:collapse;margin-bottom:16px"><tr>
<td style="background:#fff;border:1px solid #fbcfe0;border-radius:12px;padding:12px;text-align:center"><b style="font-size:22px">${bc.soBai}</b><br><span style="font-size:12px;color:#6b7280">bài</span></td>
<td width="8"></td>
<td style="background:#fff;border:1px solid #fbcfe0;border-radius:12px;padding:12px;text-align:center"><b style="font-size:22px">${bc.phut}</b><br><span style="font-size:12px;color:#6b7280">phút</span></td>
<td width="8"></td>
<td style="background:#fff;border:1px solid #fbcfe0;border-radius:12px;padding:12px;text-align:center"><b style="font-size:22px">${bc.tongDung}/${bc.tongCau}</b><br><span style="font-size:12px;color:#6b7280">câu đúng</span></td>
</tr></table>
<p style="font-size:15px;line-height:1.5;margin:0 0 12px">${esc(nx)}</p>
${dong.length ? `<ul style="padding-left:18px;margin:0 0 12px;font-size:14px;line-height:1.6">${dong.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${bc.cauSai.length ? `<p style="font-size:13px;color:#6b7280;margin:0 0 4px">Câu con làm sai:</p><ul style="padding-left:18px;margin:0 0 12px;font-size:14px;line-height:1.5">${bc.cauSai.map((c) => `<li>${esc(c.slice(0, 160))}</li>`).join('')}</ul>` : ''}
<div style="background:#fff9e0;border:1px solid #fde68a;border-radius:12px;padding:12px 14px;font-size:15px;line-height:1.5;margin-bottom:16px"><b>Việc bố mẹ làm tối nay:</b> ${esc(viec)}</div>
<a href="${link}" style="display:inline-block;background:#c81e5b;color:#fff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:12px">Mở phần Gia đình</a>
<p style="font-size:12px;color:#6b7280;margin-top:20px">Bố mẹ tắt báo cáo này trong Gia đình → "Báo cáo tối".</p>
</div></body></html>`;

  const tomTat = `${nx} ${viec}`;
  return { subject, text, html, tomTat };
}
