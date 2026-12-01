import { NotFoundException } from '@nestjs/common';
import { GiaDinhService } from './gia-dinh.service';
import { thuBaoCaoToi } from './thu-bao-cao-toi';
import { khoangNgayVN } from './gio-vn';

/** Kho giả trong bộ nhớ — đủ cho findOne/create/save theo khoá chính. */
function khoGia<T extends Record<string, unknown>>(
  khoa: string,
  dau: T[] = [],
) {
  const ds = [...dau];
  return {
    ds,
    findOne: ({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(ds.find((x) => x[khoa] === where[khoa]) ?? null),
    create: (o: T) => ({ ...o }),
    save: (o: T) => {
      const i = ds.findIndex((x) => x[khoa] === o[khoa]);
      if (i >= 0) ds[i] = o;
      else ds.push(o);
      return Promise.resolve(o);
    },
  };
}

function taoSvc(children: unknown[] = []) {
  const vi = khoGia('childId');
  const svc = new GiaDinhService(
    khoGia('id', children as Record<string, unknown>[]) as never,
    {} as never,
    {} as never,
    {} as never,
    vi as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    { get: () => undefined } as never,
  );
  return { svc, vi };
}

describe('GiaDinhService', () => {
  it('chỉ chủ tài khoản (hoặc admin) mới đọc được bé', async () => {
    const { svc } = taoSvc([{ id: 7, userId: 1 }]);
    await expect(svc.beCuaToi(7, { userId: 1 })).resolves.toMatchObject({
      id: 7,
    });
    await expect(svc.beCuaToi(7, { userId: 2 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      svc.beCuaToi(7, { userId: 2, role: 'admin' }),
    ).resolves.toBeTruthy();
    await expect(svc.beCuaToi(99, { userId: 1 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('gộp ví: lấy số lớn hơn, hợp danh sách, gửi lại không đổi', async () => {
    const { svc } = taoSvc();
    await svc.gopVi(1, {
      earned: 30,
      spent: 10,
      awarded: ['5:1'],
      owned: ['st-star'],
      claimed: { '2026-W49': ['q1'] },
    });
    const may2 = await svc.gopVi(1, {
      earned: 20,
      spent: 15,
      awarded: ['6:1'],
      owned: [],
      claimed: { '2026-W49': ['q2'], rac: ['x'] },
    });
    expect(may2).toMatchObject({ earned: 30, spent: 15, balance: 15 });
    expect(may2.awarded.sort()).toEqual(['5:1', '6:1']);
    expect(may2.claimed).toEqual({ '2026-W49': ['q1', 'q2'] });
    const lai = await svc.gopVi(1, { earned: 20, spent: 15, awarded: ['6:1'] });
    expect(lai).toEqual(may2);
  });

  it('gộp ví: đã tiêu không vượt quá đã kiếm, số rác bị bỏ', async () => {
    const { svc } = taoSvc();
    const v = await svc.gopVi(2, {
      earned: 'abc',
      spent: 50,
      awarded: [1, 'x'.repeat(200), 'ok'],
    });
    expect(v).toMatchObject({
      earned: 0,
      spent: 0,
      balance: 0,
      awarded: ['ok'],
    });
  });
});

describe('thuBaoCaoToi', () => {
  it('thoát HTML tên bé và câu sai', () => {
    const t = thuBaoCaoToi(
      {
        ten: '<b>An</b>',
        ngay: '2026-12-01',
        soBai: 2,
        phut: 12,
        tongCau: 10,
        tongDung: 7,
        canOn: 'Cộng có nhớ',
        cauSai: ['<img src=x>38+25'],
        doc: [],
        choiCung: false,
      },
      'https://behayhoc.com',
    );
    expect(t.html).not.toContain('<b>An</b>');
    expect(t.html).toContain('&lt;b&gt;An&lt;/b&gt;');
    expect(t.html).not.toContain('<img src=x>');
    expect(t.subject).toBe('Tối nay của <b>An</b> (01/12): 2 bài, 12 phút');
    expect(t.text).toContain('Cộng có nhớ');
  });
});

describe('khoangNgayVN', () => {
  it('đầu ngày VN là 17:00 UTC hôm trước', () => {
    const [dau, cuoi] = khoangNgayVN('2026-12-01');
    expect(dau.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(cuoi.getTime() - dau.getTime()).toBe(86_400_000);
  });
});
