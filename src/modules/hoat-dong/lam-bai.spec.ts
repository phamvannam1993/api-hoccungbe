import { BadRequestException } from '@nestjs/common';
import { baiSai, dauLich } from './chi-tiet.service';
import { chuanHoa, phanTichDuongDan } from './lam-bai.service';

describe('lượt làm đề thi', () => {
  it('đoán lớp và môn từ đường dẫn đề', () => {
    expect(phanTichDuongDan('/thi-lop-2/toan-lop-2-hoc-ki-1-de-3')).toEqual({
      lop: 2,
      mon: 'toan',
    });
    expect(phanTichDuongDan('/thi-lop-1/tieng-viet-hk1-de-4')).toEqual({
      lop: 1,
      mon: 'tieng-viet',
    });
    expect(phanTichDuongDan('/thi-lop-3/tieng-anh-lop-3-hk1-de-2').mon).toBe(
      'tieng-anh',
    );
    expect(phanTichDuongDan('/goi-tai-lieu/abc')).toEqual({
      lop: null,
      mon: null,
    });
  });

  it('kiểm dữ liệu gửi lên: điểm không vượt tối đa, đường dẫn sạch', () => {
    const ok = chuanHoa({
      childId: 5,
      duongDan: '/thi-lop-1/toan-hoc-ki-1-de-7',
      tieuDe: 'Đề 7',
      diem: 7.5,
      max: 10,
      theoBai: [{ diem: 2, dat: 2, dung: 4, tong: 4 }, { dung: 'x' }],
      thoiGianGiay: 1800,
    });
    expect(ok.diem).toBe(7.5);
    expect(ok.lop).toBe(1);
    expect(ok.theoBai[1]).toEqual({ diem: 0, dat: 0, dung: 0, tong: 0 });
    const sai = (o: object) => () =>
      chuanHoa({
        childId: 5,
        duongDan: '/thi-lop-1/x',
        diem: 1,
        max: 10,
        ...o,
      });
    expect(sai({ diem: 11 })).toThrow(BadRequestException);
    expect(sai({ childId: 0 })).toThrow(BadRequestException);
    expect(sai({ duongDan: 'javascript:alert(1)' })).toThrow(
      BadRequestException,
    );
  });

  it('bài còn sai và ô đầu lịch 8 tuần (thứ Hai)', () => {
    expect(
      baiSai([
        { dung: 3, tong: 3 },
        { dung: 1, tong: 2 },
        { dung: 0, tong: 0 },
        { dung: 0, tong: 4 },
      ]),
    ).toEqual(['Bài 2', 'Bài 4']);
    // 22/12/2026 là thứ Ba → thứ Hai tuần này 21/12, lùi 7 tuần = 02/11
    expect(dauLich('2026-12-22')).toBe('2026-11-02');
    expect(dauLich('2026-12-27')).toBe('2026-11-02'); // Chủ nhật cùng tuần
  });
});
