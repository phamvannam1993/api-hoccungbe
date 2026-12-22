import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { UserStatus } from '../users/entities/user.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'supersecretkey',
    });
  }

  async validate(payload: { sub: number; email: string; role: string }) {
    const user = await this.authService.validateUserById(payload.sub);

    if (!user) {
      throw new UnauthorizedException('Token không hợp lệ');
    }
    // Admin khoá tài khoản thì token cũ cũng hết dùng được ngay, không chờ token hết hạn.
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Tài khoản đang bị khóa');
    }

    return {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
  }
}
