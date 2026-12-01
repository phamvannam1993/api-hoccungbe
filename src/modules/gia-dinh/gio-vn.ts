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
