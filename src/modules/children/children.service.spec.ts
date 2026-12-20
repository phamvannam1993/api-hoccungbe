import { NotFoundException } from '@nestjs/common';
import { ChildrenService } from './children.service';

type Be = {
  id: number;
  userId: number;
  fullName: string;
  user?: Record<string, unknown>;
};

function taoSvc(ds: Be[]) {
  const repo = {
    find: ({ where }: { where: { userId?: number } }) =>
      Promise.resolve(
        ds
          .filter((b) => !where.userId || b.userId === where.userId)
          .map((b) => ({
            ...b,
            user: { id: b.userId, email: 'a@b.c', passwordHash: 'bcrypt' },
          })),
      ),
    findOne: ({ where }: { where: { id: number } }) => {
      const b = ds.find((x) => x.id === where.id);
      return Promise.resolve(
        b ? { ...b, user: { id: b.userId, passwordHash: 'bcrypt' } } : null,
      );
    },
    create: (o: Be) => ({ ...o }),
    save: (o: Be) => Promise.resolve(o),
    remove: () => Promise.resolve(),
  };
  return new ChildrenService(repo as never);
}

const PH1 = { userId: 1, role: 'parent' };
const PH2 = { userId: 2, role: 'parent' };
const ADMIN = { userId: 9, role: 'admin' };
const DS: Be[] = [
  { id: 10, userId: 1, fullName: 'Bé An' },
  { id: 20, userId: 2, fullName: 'Bé Bình' },
];

describe('ChildrenService — chỉ chủ tài khoản thấy / sửa bé của mình', () => {
  it('phụ huynh xin userId của người khác vẫn chỉ nhận bé của mình', async () => {
    const ds = await taoSvc(DS).findAll(2, PH1);
    expect(ds.map((b) => b.id)).toEqual([10]);
  });

  it('admin xem được tất cả hoặc lọc theo userId', async () => {
    expect((await taoSvc(DS).findAll(undefined, ADMIN)).length).toBe(2);
    expect((await taoSvc(DS).findAll(2, ADMIN)).map((b) => b.id)).toEqual([20]);
  });

  it('không trả băm mật khẩu của phụ huynh', async () => {
    const [b] = await taoSvc(DS).findAll(undefined, PH1);
    expect(JSON.stringify(b)).not.toContain('passwordHash');
    expect(JSON.stringify(await taoSvc(DS).findOne(10, PH1))).not.toContain(
      'bcrypt',
    );
  });

  it('xem / sửa / xoá bé nhà khác → 404', async () => {
    const svc = taoSvc(DS);
    await expect(svc.findOne(20, PH1)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(svc.update(20, { fullName: 'x' }, PH1)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(svc.remove(20, PH1)).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.findOne(20, PH2)).resolves.toMatchObject({ id: 20 });
  });

  it('phụ huynh không chuyển được bé sang tài khoản khác', async () => {
    const b = await taoSvc(DS).update(10, { userId: 2, fullName: 'An' }, PH1);
    expect(b.userId).toBe(1);
    expect(b.fullName).toBe('An');
  });

  it('tạo bé luôn gắn vào người gọi, trừ admin chỉ định', async () => {
    const svc = taoSvc(DS);
    expect(
      (await svc.create({ userId: 2, fullName: 'C' } as never, PH1)).userId,
    ).toBe(1);
    expect(
      (await svc.create({ userId: 2, fullName: 'C' } as never, ADMIN)).userId,
    ).toBe(2);
  });
});
