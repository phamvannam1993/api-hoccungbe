/* Thi đấu theo khoá học — hàm thuần (bảng xếp hạng + "bóng" đối thủ ở Đấu trường). Không đụng DB.
 * Ý tưởng đã duyệt: mockup "Bảng xếp hạng Bé Hay Học" + "Đấu trường Bé Hay Học" (08/12/2026). */

export type Ky = 'tuan' | 'thang' | 'moi';
export const KY_HOP_LE: Ky[] = ['tuan', 'thang', 'moi'];
const VN = 7 * 3600_000;

/** Mốc bắt đầu kỳ theo giờ VN (UTC+7): tuần từ thứ Hai 00:00, tháng từ ngày 1. "Mọi lúc" → null. */
export function batDauKy(ky: Ky, now = new Date()): Date | null {
  if (ky === 'moi') return null;
  const vn = new Date(now.getTime() + VN);
  const y = vn.getUTCFullYear();
  const m = vn.getUTCMonth();
  if (ky === 'thang') return new Date(Date.UTC(y, m, 1) - VN);
  const lui = (vn.getUTCDay() + 6) % 7; // thứ Hai = 0
  return new Date(Date.UTC(y, m, vn.getUTCDate() - lui) - VN);
}

/** Tên hiện trên bảng: biệt danh; không có thì "Bé" + chữ cái đầu của tên gọi (tiếng cuối họ tên). Không lộ họ tên đầy đủ. */
export function tenHienThi(nickname: string | null | undefined, fullName: string | null | undefined): string {
  const nick = (nickname ?? '').trim();
  if (nick) return nick.slice(0, 30);
  const ten = (fullName ?? '').trim().split(/\s+/).pop() ?? '';
  return ten ? `Bé ${ten.charAt(0).toUpperCase()}.` : 'Bé';
}

/** Ảnh đại diện chỉ nhận đường dẫn web (http/https hoặc /…); còn lại null → web dùng ảnh mặc định. */
export const anhHopLe = (u: string | null | undefined) => (u && /^(https?:\/\/|\/)/.test(u) ? u : null);

/** Phụ huynh tắt "hiện con trên bảng xếp hạng" — lưu ở prefsJson.anXepHang (không cần thêm cột). */
export function anXepHang(prefs: unknown): boolean {
  let p = prefs;
  if (typeof p === 'string') {
    try { p = JSON.parse(p); } catch { return false; }
  }
  return !!p && typeof p === 'object' && (p as { anXepHang?: unknown }).anXepHang === true;
}

export type DongTho = { childId: number; diem: number; soBaiTap: number; giay: number; moiNhat: Date | null };
export type DongXepHang = { hang: number; childId: number; diem: number; soBaiTap: number; giay: number };

/** Xếp hạng: điểm giảm dần → tổng thời gian tăng dần (nhanh hơn đứng trên) → ai đạt trước đứng trên. Bằng hẳn thì cùng hạng. */
export function xepHang(rows: DongTho[]): DongXepHang[] {
  const ds = [...rows].sort((a, b) => b.diem - a.diem || a.giay - b.giay || (a.moiNhat?.getTime() ?? 0) - (b.moiNhat?.getTime() ?? 0) || a.childId - b.childId);
  const out: DongXepHang[] = [];
  ds.forEach((r, i) => {
    const truoc = out[i - 1];
    const hang = truoc && truoc.diem === r.diem && truoc.giay === r.giay ? truoc.hang : i + 1;
    out.push({ hang, childId: r.childId, diem: r.diem, soBaiTap: r.soBaiTap, giay: r.giay });
  });
  return out;
}

/** Nhịp trả lời của "bóng": giây mỗi câu suy từ tổng thời gian lượt làm thật (chưa lưu giờ từng câu); kẹp 3–15 giây, thiếu → 6. */
export function giayMoiCau(tongGiay: number | null | undefined, soCau: number): number {
  if (!tongGiay || !soCau) return 6;
  return Math.min(15, Math.max(3, Math.round((tongGiay / soCau) * 10) / 10));
}
