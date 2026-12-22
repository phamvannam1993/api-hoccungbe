import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

const tao = (user: unknown) =>
  new JwtStrategy(
    { get: () => 'k' } as never,
    { validateUserById: () => Promise.resolve(user) } as never,
  );

describe('JwtStrategy — tài khoản bị khoá', () => {
  it('khoá tài khoản thì token cũ hết dùng được', async () => {
    await expect(
      tao({ id: 1, email: 'a', role: 'parent', status: 'inactive' }).validate({
        sub: 1,
        email: 'a',
        role: 'parent',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      tao({ id: 1, email: 'a', role: 'parent', status: 'banned' }).validate({
        sub: 1,
        email: 'a',
        role: 'parent',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('tài khoản đang hoạt động vẫn qua', async () => {
    await expect(
      tao({ id: 1, email: 'a', role: 'parent', status: 'active' }).validate({
        sub: 1,
        email: 'a',
        role: 'parent',
      }),
    ).resolves.toEqual({ userId: 1, email: 'a', role: 'parent' });
  });
});
