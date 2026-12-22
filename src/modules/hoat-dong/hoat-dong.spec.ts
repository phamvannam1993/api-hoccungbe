import { beTrongRequest } from './hoat-dong.interceptor';
import {
  congNgay,
  dieuKienMuc,
  mauLike,
  mocNgay,
  trang,
  HoatDongService,
} from './hoat-dong.service';

describe('hoạt động — mốc ngày VN', () => {
  it('7 ngày và 30 ngày tính cả hôm nay', () => {
    expect(mocNgay('2026-12-20')).toEqual({
      homNay: '2026-12-20',
      tu7: '2026-12-14',
      tu30: '2026-11-21',
      moc14: '2026-12-06',
    });
    expect(congNgay('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('bộ lọc mức hoạt động ra đúng điều kiện', () => {
    expect(dieuKienMuc('chua', 'x')?.sql).toBe('x IS NULL');
    expect(dieuKienMuc('lau', 'x')?.sql).toBe('x < :mTu30');
    expect(dieuKienMuc('nghi', 'x')?.sql).toBe('x < :mMoc14');
    expect(dieuKienMuc(undefined, 'x')).toBeNull();
    expect(dieuKienMuc('bay-ba' as never, 'x')).toBeNull();
  });

  it('LIKE thoát ký tự đại diện, trang giới hạn 1..100', () => {
    expect(mauLike('50%_a\\')).toBe('%50\\%\\_a\\\\%');
    expect(trang('0', '999')).toEqual({ page: 1, limit: 100, offset: 0 });
    expect(trang('3', '20')).toEqual({ page: 3, limit: 20, offset: 40 });
  });
});

describe('hoạt động — request nào là bé đang học', () => {
  it('POST có childId trong body hoặc đường gia-dinh/con/:childId', () => {
    expect(
      beTrongRequest({
        method: 'POST',
        url: '/api/attempts',
        body: { childId: 7 },
      }),
    ).toBe(7);
    expect(
      beTrongRequest({
        method: 'POST',
        url: '/api/gia-dinh/con/5/doc',
        params: { childId: '5' },
      }),
    ).toBe(5);
  });

  it('GET, việc của phụ huynh, id rác → không tính', () => {
    expect(
      beTrongRequest({
        method: 'GET',
        url: '/api/x',
        params: { childId: '5' },
      }),
    ).toBeNull();
    expect(
      beTrongRequest({
        method: 'POST',
        url: '/api/gia-dinh/con/5/bao-cao-toi/gui-thu',
        params: { childId: '5' },
      }),
    ).toBeNull();
    expect(
      beTrongRequest({
        method: 'POST',
        url: '/api/gia-dinh/con/5/gui-co',
        params: { childId: '5' },
      }),
    ).toBeNull();
    expect(
      beTrongRequest({
        method: 'POST',
        url: '/api/attempts',
        body: { childId: 'abc' },
      }),
    ).toBeNull();
  });
});

describe('hoạt động — ghi', () => {
  it('cùng bé trong 5 phút chỉ ghi một lần; lỗi DB không ném ra', async () => {
    const goi: unknown[][] = [];
    const db = {
      query: (_s: string, p: unknown[]) => {
        goi.push(p);
        return Promise.resolve([]);
      },
    };
    const svc = new HoatDongService(db as never);
    const t = Date.parse('2026-12-20T03:00:00Z');
    await svc.ghi('be', 7, t);
    await svc.ghi('be', 7, t + 60_000);
    await svc.ghi('be', 7, t + 6 * 60_000);
    await svc.ghi('tk', 7, t);
    expect(goi).toEqual([
      ['be', '2026-12-20', 7],
      ['be', '2026-12-20', 7],
      ['tk', '2026-12-20', 7],
    ]);

    const loi = new HoatDongService({
      query: () => Promise.reject(new Error('mất DB')),
    } as never);
    await expect(loi.ghi('be', 1, t)).resolves.toBeUndefined();
  });

  it('ngày tính theo giờ VN: 23h UTC là sáng hôm sau', async () => {
    const goi: unknown[][] = [];
    const svc = new HoatDongService({
      query: (_s: string, p: unknown[]) => {
        goi.push(p);
        return Promise.resolve([]);
      },
    } as never);
    await svc.ghi('be', 3, Date.parse('2026-12-19T23:30:00Z'));
    expect(goi[0][1]).toBe('2026-12-20');
  });
});
