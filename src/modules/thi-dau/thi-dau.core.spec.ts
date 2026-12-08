import { anXepHang, batDauKy, giayMoiCau, tenHienThi, xepHang } from './thi-dau.core';

describe('Thi đấu — hàm thuần', () => {
  it('kỳ tuần bắt đầu thứ Hai 00:00 giờ VN; tháng từ ngày 1; mọi lúc = null', () => {
    // 08/12/2026 là thứ Ba; 02:00 sáng giờ VN = 07/12 19:00Z
    expect(batDauKy('tuan', new Date('2026-12-07T19:00:00Z'))?.toISOString()).toBe('2026-12-06T17:00:00.000Z');
    // Chủ nhật 13/12 23:30 VN vẫn thuộc tuần bắt đầu 07/12
    expect(batDauKy('tuan', new Date('2026-12-13T16:30:00Z'))?.toISOString()).toBe('2026-12-06T17:00:00.000Z');
    // Thứ Hai 14/12 00:10 VN sang tuần mới
    expect(batDauKy('tuan', new Date('2026-12-13T17:10:00Z'))?.toISOString()).toBe('2026-12-13T17:00:00.000Z');
    expect(batDauKy('thang', new Date('2026-12-07T19:00:00Z'))?.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(batDauKy('moi')).toBeNull();
  });

  it('tên hiện: biệt danh, không có thì "Bé" + chữ đầu tên gọi; không lộ họ tên', () => {
    expect(tenHienThi(' Mèo Mun ', 'Nguyễn Thị Na')).toBe('Mèo Mun');
    expect(tenHienThi(null, 'Nguyễn Thị Na')).toBe('Bé N.');
    expect(tenHienThi('', '')).toBe('Bé');
  });

  it('phụ huynh ẩn con: prefsJson.anXepHang = true (đối tượng hoặc chuỗi JSON)', () => {
    expect(anXepHang({ anXepHang: true })).toBe(true);
    expect(anXepHang('{"anXepHang":true}')).toBe(true);
    expect(anXepHang({ anXepHang: 'true' })).toBe(false);
    expect(anXepHang(null)).toBe(false);
  });

  it('xếp hạng: điểm giảm dần, bằng điểm thì nhanh hơn đứng trên, bằng hẳn thì cùng hạng', () => {
    const d = (childId: number, diem: number, giay: number) => ({ childId, diem, soBaiTap: 1, giay, moiNhat: null });
    const r = xepHang([d(1, 900, 500), d(2, 1200, 900), d(3, 900, 300), d(4, 900, 300)]);
    expect(r.map((x) => [x.childId, x.hang])).toEqual([[2, 1], [3, 2], [4, 2], [1, 4]]);
  });

  it('nhịp "bóng": chia tổng giờ cho số câu, kẹp 3–15 giây', () => {
    expect(giayMoiCau(60, 10)).toBe(6);
    expect(giayMoiCau(5, 10)).toBe(3);
    expect(giayMoiCau(3600, 10)).toBe(15);
    expect(giayMoiCau(0, 10)).toBe(6);
  });
});
