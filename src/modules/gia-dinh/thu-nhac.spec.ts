import { GiaDinhService } from './gia-dinh.service';
import { congNgay, thuCuaNgay } from './gio-vn';
import { langTiepTheo, thuBaoCaoTuan, thuNhacNghi } from './thu-nhac';

describe('lịch VN', () => {
  it('cộng/trừ ngày qua tháng, năm', () => {
    expect(congNgay('2026-12-22', -3)).toBe('2026-12-19');
    expect(congNgay('2026-01-02', -7)).toBe('2025-12-26');
    expect(congNgay('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('thứ trong tuần', () => {
    expect(thuCuaNgay('2026-12-27')).toBe(0); // Chủ nhật
    expect(thuCuaNgay('2026-12-22')).toBe(2); // Thứ ba
  });
});

describe('thư nhắc khi bé nghỉ', () => {
  const web = 'https://behayhoc.com';
  it('nghỉ 3 ngày: nêu số ngày, sao, công trình làng kế tiếp, link Hôm nay', () => {
    const t = thuNhacNghi(
      { ten: 'Mint', soNgay: 3, saoDaKiem: 12, baiCuoi: 'Các số 0–5' },
      web,
    );
    expect(t.subject).toBe('Mint nghỉ học 3 ngày — 5 phút tối nay để giữ nhịp');
    expect(t.text).toContain('Thêm 18 sao nữa là Thư viện Toán');
    expect(t.text).toContain('Bài gần nhất con học: Các số 0–5');
    expect(t.html).toContain('https://behayhoc.com/hoc-hom-nay');
  });
  it('chưa học bài nào: lời mời bài đầu tiên, không nói "nghỉ"', () => {
    const t = thuNhacNghi({ ten: 'Bin', soNgay: 0, saoDaKiem: 0 }, web);
    expect(t.subject).toContain('chưa học bài đầu tiên');
    expect(t.text).not.toContain('nghỉ');
  });
  it('nghỉ 7 ngày có tiêu đề riêng; tên được thoát HTML', () => {
    const t = thuNhacNghi({ ten: '<b>Na</b>', soNgay: 7, saoDaKiem: 500 }, web);
    expect(t.subject).toContain('một tuần');
    expect(t.html).not.toContain('<b>Na</b>');
    expect(langTiepTheo(500)).toBeNull();
  });
});

describe('báo cáo tuần', () => {
  const ngay = Array.from({ length: 7 }, (_, i) =>
    congNgay('2026-12-27', i - 6),
  );
  it('đếm ngày học, nêu bài cần ôn và việc cho bố mẹ', () => {
    const t = thuBaoCaoTuan(
      {
        ten: 'Mint',
        ngay,
        ngayHoc: [ngay[0], ngay[3], ngay[6]],
        soBai: 4,
        phut: 35,
        tongCau: 40,
        tongDung: 31,
        saoDaKiem: 64,
        gioi: 'So sánh số',
        canOn: 'Phép trừ',
      },
      'https://behayhoc.com',
    );
    expect(t.subject).toBe('Tuần của Mint (21/12–27/12): học 3/7 ngày');
    expect(t.text).toContain('Đúng 31/40 câu');
    expect(t.text).toContain('còn 36 sao nữa là Vườn Anh ngữ');
    expect(t.text).toContain('ôn lại "Phép trừ"');
    expect(t.text).toContain('T2● T3○ T4○ T5● T6○ T7○ CN●');
  });
});

describe('chọn bé cần nhắc', () => {
  function svc(o: {
    nghi: { cid: number; cuoi: string }[];
    moi: { cid: number }[];
    vi: { childId: number; earned: number; updatedAt: Date }[];
  }) {
    const attempts = {
      query: (sql: string) =>
        Promise.resolve(sql.includes('children_profiles') ? o.moi : o.nghi),
    };
    const vi = { find: () => Promise.resolve(o.vi) };
    return new GiaDinhService(
      {} as never,
      {} as never,
      attempts as never,
      {} as never,
      vi as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { get: () => undefined } as never,
      {} as never,
    );
  }

  it('nghỉ 3 / 7 ngày và bé mới chưa học; bỏ bé vẫn chơi (ví sao đổi sau mốc)', async () => {
    const s = svc({
      nghi: [
        { cid: 1, cuoi: '2026-12-19' },
        { cid: 2, cuoi: '2026-12-15' },
        { cid: 3, cuoi: '2026-12-19' },
      ],
      moi: [{ cid: 4 }],
      vi: [
        { childId: 1, earned: 12, updatedAt: new Date('2026-12-18T10:00:00Z') },
        { childId: 3, earned: 5, updatedAt: new Date('2026-12-21T10:00:00Z') },
      ],
    });
    const ds = await s.beCanNhac('2026-12-22');
    expect(ds).toEqual([
      { childId: 1, soNgay: 3, saoDaKiem: 12 },
      { childId: 2, soNgay: 7, saoDaKiem: 0 },
      { childId: 4, soNgay: 0, saoDaKiem: 0 },
    ]);
  });
});
