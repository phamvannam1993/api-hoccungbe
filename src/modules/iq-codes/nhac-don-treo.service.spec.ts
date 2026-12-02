import { NhacDonTreoService } from './nhac-don-treo.service';

type Don = {
  id: number;
  userId: number;
  prefix: string;
  status: string;
  title: string;
  amount: number;
  code: string;
  userEmail: string | null;
  createdAt: Date;
  checkoutUrl?: string | null;
};

function tao(dons: Don[]) {
  const daNhac: number[] = [];
  const gui = { mail: 0, app: 0, day: 0 };
  const orders = {
    find: () => Promise.resolve(dons.filter((d) => d.status === 'pending')),
    count: ({
      where,
    }: {
      where: { userId: number; prefix: string; status: string };
    }) =>
      Promise.resolve(
        dons.filter(
          (d) =>
            d.userId === where.userId &&
            d.prefix === where.prefix &&
            d.status === where.status,
        ).length,
      ),
  };
  const nhac = {
    find: () => Promise.resolve(daNhac.map((orderId) => ({ orderId }))),
    insert: ({ orderId }: { orderId: number }) => {
      if (daNhac.includes(orderId))
        return Promise.reject(new Error('trùng khoá'));
      daNhac.push(orderId);
      return Promise.resolve();
    },
  };
  const svc = new NhacDonTreoService(
    orders as never,
    nhac as never,
    {
      configured: () => true,
      send: () => {
        gui.mail++;
        return Promise.resolve(true);
      },
    } as never,
    {
      create: () => {
        gui.app++;
        return Promise.resolve();
      },
    } as never,
    {
      guiChoNguoi: () => {
        gui.day++;
        return Promise.resolve(1);
      },
    } as never,
    { get: () => undefined } as never,
  );
  return { svc, gui, daNhac };
}

const don = (o: Partial<Don>): Don => ({
  id: 1,
  userId: 9,
  prefix: 'IQ1',
  status: 'pending',
  title: 'Trọn bộ',
  amount: 29000,
  code: 'ABC',
  userEmail: 'a@b.c',
  createdAt: new Date(),
  ...o,
});

describe('NhacDonTreoService', () => {
  it('nhắc mỗi đơn đúng một lần, qua cả email + app + đẩy', async () => {
    const { svc, gui } = tao([don({ id: 1 }), don({ id: 2, userId: 10 })]);
    expect(await svc.quet()).toBe(2);
    expect(gui).toEqual({ mail: 2, app: 2, day: 2 });
    expect(await svc.quet()).toBe(0); // lần quét sau không nhắc lại
  });

  it('không nhắc nếu tài khoản đã mua gói đó ở đơn khác', async () => {
    const { svc, gui } = tao([
      don({ id: 1 }),
      don({ id: 2, status: 'approved' }),
    ]);
    expect(await svc.quet()).toBe(0);
    expect(gui.mail).toBe(0);
  });

  it('không có email thì vẫn nhắc trong app và đẩy', async () => {
    const { svc, gui } = tao([don({ id: 3, userEmail: null })]);
    await svc.quet();
    expect(gui).toEqual({ mail: 0, app: 1, day: 1 });
  });
});
