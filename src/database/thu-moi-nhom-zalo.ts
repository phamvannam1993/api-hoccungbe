/* Mời phụ huynh vào nhóm Zalo "Bé Hay Học": một thông báo trong ứng dụng + một email cho mỗi người.
 *
 *   npx tsx src/database/thu-moi-nhom-zalo.ts              # CHẠY KHÔ: xem ai nhận, xem nội dung
 *   npx tsx src/database/thu-moi-nhom-zalo.ts --thu=a@b.c  # GỬI THỬ một địa chỉ
 *   npx tsx src/database/thu-moi-nhom-zalo.ts --tat-ca     # GỬI THẬT tới mọi phụ huynh đang hoạt động
 *
 * Cùng cách làm với thu-gioi-thieu-iq.ts: mặc định chạy khô (thư đã gửi không thu hồi được),
 * chạy lại không gửi trùng (dấu "đã nhận" là thông báo cùng mã chiến dịch), gửi theo lô qua Resend.
 */
import 'dotenv/config';
import * as mysql from 'mysql2/promise';

const MA_CHIEN_DICH = 'moi-nhom-zalo-2026-12';
const SO_NGUOI = 100;
/* Nghỉ giữa hai LÔ. Tài khoản này được 10 yêu cầu/giây (đo bằng header
 * `ratelimit-limit` của Resend), mà mỗi lô chỉ là MỘT yêu cầu — nên 600ms là thừa
 * thãi an toàn, không phải chỗ thắt cổ chai. */
const NGHI_MS = 600;

/* Tên miền gõ sai — thư gửi vào đây chắc chắn dội ngược. Tỉ lệ dội cao làm tụt uy
 * tín người gửi, kéo theo cả những thư cần thiết (đặt lại mật khẩu) rơi vào spam.
 * Nên bỏ qua, và lấy bù người kế tiếp cho đủ số. */
const MIEN_HONG = new Set(['gamil.com', 'gmai.com', 'gmial.com', 'gmaill.com', 'yahou.com']);

type Nguoi = { id: number; fullName: string; email: string };

const TRANG = (process.env.FRONTEND_URL || 'https://behayhoc.com').replace(/\/+$/, '');
const LINK = 'https://zalo.me/g/b57ymapkzmozozlw8mxh';
const HO_TRO = `${TRANG}/ho-tro`;

const TIEU_DE = 'Mời anh/chị vào nhóm Zalo phụ huynh Bé Hay Học';

function xung(ten: string): string {
  const t = (ten || '').trim();
  return t ? `anh/chị ${t}` : 'anh/chị';
}

function banChu(ten: string): string {
  return `Chào ${xung(ten)},

Cảm ơn anh/chị đã cho bé học cùng Bé Hay Học. Bên mình vừa mở nhóm Zalo dành cho phụ huynh, và rất mong có anh/chị trong nhóm.

Trong nhóm, anh/chị có thể hỏi đáp nhanh với đội Bé Hay Học (bé vướng bài nào, app chạy chưa ổn chỗ nào), biết trước khi có đề thi, phiếu in, bài học mới cho lớp của bé, và chia sẻ kinh nghiệm kèm con học với các bố mẹ khác.

Anh/chị vào nhóm ở đây: ${LINK}

Chúc bé học vui,
Bé Hay Học

Không muốn nhận thư từ bên mình nữa, anh/chị nhắn một dòng ở ${HO_TRO}.`;
}

/* Bản HTML viết như THƯ THƯỜNG giữa người với người: chỉ đoạn chữ, một đường link chữ.
 * Bản đầu (dải màu đầu thư, nút bấm to, bố cục bảng) bị Gmail xếp vào tab "Quảng cáo" —
 * thư mời vào nhóm hỗ trợ nên trông như thư cá nhân để có cơ hội vào Hộp thư chính. */
function banHtml(ten: string): string {
  const o = (t: string) => `<p style="margin:0 0 12px">${t}</p>`;
  return `<!doctype html><html lang="vi"><body style="margin:0;padding:16px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222">
<div style="max-width:560px">
${o(`Chào ${xung(ten)},`)}
${o('Cảm ơn anh/chị đã cho bé học cùng Bé Hay Học. Bên mình vừa mở nhóm Zalo dành cho phụ huynh, và rất mong có anh/chị trong nhóm.')}
${o('Trong nhóm, anh/chị có thể hỏi đáp nhanh với đội Bé Hay Học (bé vướng bài nào, app chạy chưa ổn chỗ nào), biết trước khi có đề thi, phiếu in, bài học mới cho lớp của bé, và chia sẻ kinh nghiệm kèm con học với các bố mẹ khác.')}
${o(`Anh/chị vào nhóm ở đây: <a href="${LINK}">${LINK}</a>`)}
${o('Chúc bé học vui,<br>Bé Hay Học')}
<p style="margin:20px 0 0;font-size:12px;color:#888">Không muốn nhận thư từ bên mình nữa, anh/chị nhắn một dòng ở <a href="${HO_TRO}" style="color:#888">${HO_TRO}</a>.</p>
</div></body></html>`;
}

const TB_TIEU_DE = 'Mời bố mẹ vào nhóm Zalo phụ huynh';
const TB_THAN = 'Hỏi đáp nhanh với đội Bé Hay Học, biết trước khi có đề thi và bài mới. Chạm để vào nhóm.';

/** Lấy khoá gửi thư. Trả về null nếu thiếu cấu hình. */
function layResend(): { key: string; from: string } | null {
  const key = process.env.RESEND_API_KEY;
  const fromRaw = (process.env.EMAIL_FROM || '').trim();
  if (!key || !fromRaw) return null;
  const from = fromRaw.includes('<')
    ? fromRaw
    : `${(process.env.EMAIL_FROM_NAME || 'Bé Hay Học').replace(/["<>]/g, '').trim()} <${fromRaw}>`;
  return { key, from };
}

/* Gửi thử MỘT địa chỉ, đúng bức thư mọi phụ huynh sẽ nhận.
 *
 * Xem trước trong terminal chỉ thấy chữ. Lỗi thật của email nằm chỗ khác: nút bấm
 * vỡ trên Gmail, chữ tràn trên điện thoại, thư rơi thẳng vào spam. Những thứ ấy chỉ
 * hiện ra trong hộp thư thật — và nếu phát hiện sau khi gửi thì đã 100 người thấy. */
async function guiThu(dia: string): Promise<void> {
  const r = layResend();
  if (!r) { console.log('  ! Chưa cấu hình RESEND_API_KEY / EMAIL_FROM — dừng.'); return; }
  const ten = 'Nguyễn Văn A';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${r.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: r.from, to: [dia], subject: TIEU_DE,
      html: banHtml(ten), text: banChu(ten),
    }),
    signal: AbortSignal.timeout(15000),
  });
  const che = dia.replace(/(.{2})[^@]*(@.*)/, '$1***$2');
  if (res.ok) {
    console.log(`  đã gửi THỬ tới ${che} — đúng bức thư mọi phụ huynh sẽ nhận.`);
    console.log(`  (tên trong thư để mẫu là "${ten}"; thư thật dùng tên từng người)`);
    console.log('  Kiểm giúp: nút bấm, chữ trên điện thoại, và thư có vào Inbox hay Spam.');
  } else {
    console.log(`  ! Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

async function chay(): Promise<void> {
  const coThu = process.argv.find((a) => a.startsWith('--thu='));
  if (coThu) { await guiThu(coThu.slice('--thu='.length).trim()); return; }

  const that = process.argv.includes('--that') || process.argv.includes('--tat-ca');
  const c = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  /* `--tat-ca`: mọi phụ huynh đang hoạt động. Không có cờ: 100 người mới nhất.
   *
   * Lấy dư rồi mới lọc, mới đủ 100 người nhận được thật. Lấy đúng 100 rồi mới bỏ
   * địa chỉ hỏng thì còn 97 — thiếu so với điều đã hứa mà không ai để ý. */
  const tatCa = process.argv.includes('--tat-ca');
  const [tho] = await c.query<mysql.RowDataPacket[]>(
    `SELECT id, fullName, email FROM users
      WHERE role = 'parent' AND status = 'active' AND email IS NOT NULL AND email <> ''
      ORDER BY createdAt DESC ${tatCa ? '' : 'LIMIT 200'}`,
  );

  const nhan: Nguoi[] = [];
  const bo: string[] = [];
  const daThay = new Set<string>();
  for (const r of tho as unknown as Nguoi[]) {
    if (!tatCa && nhan.length >= SO_NGUOI) break;
    const mail = String(r.email).trim().toLowerCase();
    const mien = mail.split('@')[1] ?? '';
    if (!/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(mail)) { bo.push(`${mail} (sai dạng)`); continue; }
    if (MIEN_HONG.has(mien)) { bo.push(`${mail} (tên miền gõ sai)`); continue; }
    if (daThay.has(mail)) { bo.push(`${mail} (trùng)`); continue; }
    daThay.add(mail);
    nhan.push({ id: r.id, fullName: r.fullName, email: String(r.email).trim() });
  }

  const [daGui] = await c.query<mysql.RowDataPacket[]>(
    `SELECT userId FROM notifications WHERE JSON_EXTRACT(data, '$.chienDich') = ?`,
    [MA_CHIEN_DICH],
  );
  const xong = new Set((daGui as { userId: number }[]).map((x) => Number(x.userId)));
  const conLai = nhan.filter((n) => !xong.has(n.id));

  console.log(`  chiến dịch     : ${MA_CHIEN_DICH}`);
  console.log(`  người nhận     : ${nhan.length} (bỏ qua ${bo.length} địa chỉ hỏng)`);
  for (const b of bo.slice(0, 8)) console.log(`     bỏ: ${b.replace(/(.{2})[^@]*(@.*)/, '$1***$2')}`);
  console.log(`  đã gửi trước đó: ${nhan.length - conLai.length} · còn phải gửi: ${conLai.length}`);
  console.log(`  tiêu đề thư    : ${TIEU_DE}`);
  console.log(`  liên kết       : ${LINK}`);

  if (!that || process.argv.includes('--kho')) {
    console.log('\n──────── NỘI DUNG (bản chữ, mẫu cho người đầu danh sách) ────────');
    console.log(banChu(conLai[0]?.fullName ?? ''));
    console.log('─────────────────────────────────────────────────────────────────');
    console.log('\n  (CHẠY KHÔ — chưa gửi gì cả. Gửi thử: --thu=email · Gửi thật tất cả: --tat-ca)');
    await c.end();
    return;
  }

  const rs = layResend();
  if (!rs) { console.log('  ! Chưa cấu hình RESEND_API_KEY / EMAIL_FROM — dừng.'); await c.end(); return; }
  const { key, from } = rs;

  /* GỬI THEO LÔ: một yêu cầu HTTP cho tối đa 100 thư.
   *
   * Vẫn là 100 BỨC THƯ RIÊNG — mỗi bức một người nhận, một lời chào theo tên — chỉ
   * gộp lại thành một lần gọi. Khác hẳn chuyện nhét 100 địa chỉ vào cùng một thư:
   * làm thế thì mỗi phụ huynh nhìn thấy email của 99 người còn lại.
   *
   * Resend trả về `{data:[{id},…]}` KHỚP THEO THỨ TỰ với mảng gửi đi. Nhờ vậy biết
   * đích xác thư nào đi được: chỉ người có `id` mới được ghi dấu "đã nhận". Thiếu
   * dấu thì lần chạy sau gửi bù, chứ không bỏ sót im lặng. */
  let xongMail = 0, xongTb = 0;
  const CO_LO_MAIL = 100;

  for (let i = 0; i < conLai.length; i += CO_LO_MAIL) {
    const lo = conLai.slice(i, i + CO_LO_MAIL);
    const than = lo.map((n) => ({
      from, to: [n.email], subject: TIEU_DE,
      html: banHtml(n.fullName), text: banChu(n.fullName),
    }));

    let ket: { id?: string }[] = [];
    try {
      const res = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(than),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) {
        console.log(`   ! lô ${i + 1}–${i + lo.length}: Resend ${res.status} ${(await res.text()).slice(0, 240)}`);
        continue;   // không ghi dấu ai cả — lần sau gửi lại nguyên lô
      }
      const j = (await res.json()) as { data?: { id?: string }[] };
      ket = Array.isArray(j.data) ? j.data : [];
    } catch (e) {
      console.log(`   ! lô ${i + 1}–${i + lo.length}: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }

    if (ket.length !== lo.length) {
      console.log(`   ! lô ${i + 1}–${i + lo.length}: gửi ${lo.length} thư nhưng chỉ nhận ${ket.length} mã.`);
      console.log('     Chỉ ghi dấu những người CÓ mã; số còn lại để lần chạy sau gửi bù.');
    }

    for (let k = 0; k < lo.length; k++) {
      if (!ket[k]?.id) continue;
      xongMail++;
      /* Ghi thông báo SAU khi thư đi được: dòng này vừa là thông báo trong chuông,
       * vừa là dấu "người này đã nhận rồi". Ghi trước mà thư hỏng thì lần chạy sau
       * tưởng xong và bỏ sót người ấy vĩnh viễn. */
      await c.query(
        `INSERT INTO notifications (userId, type, title, body, data, sentAt, createdAt, updatedAt)
         VALUES (?, 'system', ?, ?, ?, NOW(), NOW(), NOW())`,
        [lo[k].id, TB_TIEU_DE, TB_THAN, JSON.stringify({ chienDich: MA_CHIEN_DICH, href: LINK })],
      );
      xongTb++;
    }
    console.log(`   lô ${i + lo.length}/${conLai.length} · thư đi được ${ket.filter((x) => x?.id).length}/${lo.length}`);
    if (i + CO_LO_MAIL < conLai.length) await new Promise((r) => setTimeout(r, NGHI_MS));
  }

  console.log(`\n  email gửi được  : ${xongMail}/${conLai.length}`);
  console.log(`  thông báo đã ghi: ${xongTb}`);
  if (xongMail < conLai.length) {
    console.log(`  còn ${conLai.length - xongMail} người chưa nhận — chạy lại lệnh này sẽ gửi bù đúng số đó.`);
  }
  await c.end();
}

void chay();
