/** Ngày/giờ theo giờ Việt Nam, không phụ thuộc múi giờ máy chủ. */
function phanVN(d: Date) {
  // sv-SE cho dạng "2026-12-01 20:30:00"
  const s = d.toLocaleString('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour12: false,
  });
  return { ngay: s.slice(0, 10), gio: s.slice(11, 16) };
}

export function ngayVN(d = new Date()): string {
  return phanVN(d).ngay;
}

export function gioVN(d = new Date()): string {
  return phanVN(d).gio;
}

/** [đầu ngày, đầu ngày hôm sau) của một ngày VN, dạng Date. */
export function khoangNgayVN(ngay: string): [Date, Date] {
  const dau = new Date(`${ngay}T00:00:00+07:00`);
  return [dau, new Date(dau.getTime() + 86_400_000)];
}

/** Cộng/trừ n ngày cho chuỗi YYYY-MM-DD (lịch VN, không lệch múi giờ). */
export function congNgay(ngay: string, n: number): string {
  const d = new Date(`${ngay}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Thứ trong tuần của ngày VN: 0 = Chủ nhật … 6 = Thứ bảy. */
export function thuCuaNgay(ngay: string): number {
  return new Date(`${ngay}T12:00:00Z`).getUTCDay();
}
