import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { InjectDataSource } from '@nestjs/typeorm';
import { Transform } from 'class-transformer';
import { IsBoolean } from 'class-validator';
import { DataSource } from 'typeorm';
import { AdminGuard } from '../../common/guards/admin.guard';
import { Article } from '../articles/entities/article.entity';
import { IqOrder } from '../iq-codes/entities/iq-order.entity';
import { Lesson } from '../lessons/entities/lesson.entity';
import { User } from '../users/entities/user.entity';
import { CaiDatService } from './cai-dat.service';

type JwtReq = { user: { userId: number; email?: string } };

class DatCaiDatDto {
  // ValidationPipe toàn cục bật enableImplicitConversion: "false" / "co" sẽ thành true.
  // Lấy lại giá trị gốc trong body để chỉ nhận đúng true / false.
  @Transform(({ obj }: { obj: Record<string, unknown> }) => obj.value)
  @IsBoolean()
  value: boolean;
}

@Controller('settings')
export class CaiDatController {
  constructor(private readonly caiDat: CaiDatService) {}

  /** Web đọc (không cần đăng nhập): các cờ bán hàng / quảng cáo. */
  @Get('public')
  congKhai() {
    return this.caiDat.congKhai();
  }

  @Get()
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  danhSach() {
    return this.caiDat.danhSach();
  }

  @Patch(':key')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  dat(
    @Req() req: JwtReq,
    @Param('key') key: string,
    @Body() dto: DatCaiDatDto,
  ) {
    return this.caiDat.dat(key, dto.value, req.user.email);
  }
}

const MOI_LOAI = 5;

/** Ô tìm kiếm trên thanh trên cùng của admin: tìm gộp phụ huynh, đơn hàng, bài học, bài viết. */
@Controller('admin/search')
@UseGuards(AuthGuard('jwt'), AdminGuard)
export class TimKiemController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  @Get()
  async tim(@Query('q') q?: string) {
    const raw = (q ?? '').trim().slice(0, 100);
    if (raw.length < 2)
      return { users: [], orders: [], lessons: [], articles: [] };
    const like = `%${raw.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
    const compact = `%${raw.replace(/[^0-9A-Za-z]/g, '').toUpperCase() || '\u0000'}%`;

    const [users, orders, lessons, articles] = await Promise.all([
      this.db
        .getRepository(User)
        .createQueryBuilder('u')
        .select(['u.id', 'u.fullName', 'u.email', 'u.phone', 'u.role'])
        .where(
          'u.email LIKE :like OR u.fullName LIKE :like OR u.phone LIKE :like',
          { like },
        )
        .orderBy('u.id', 'DESC')
        .take(MOI_LOAI)
        .getMany(),
      this.db
        .getRepository(IqOrder)
        .createQueryBuilder('o')
        .select([
          'o.id',
          'o.code',
          'o.userEmail',
          'o.userName',
          'o.title',
          'o.amount',
          'o.status',
          'o.createdAt',
        ])
        .where(
          "o.code LIKE :like OR REPLACE(o.code, '-', '') LIKE :compact OR o.userEmail LIKE :like OR o.userName LIKE :like",
          { like, compact },
        )
        .orderBy('o.id', 'DESC')
        .take(MOI_LOAI)
        .getMany(),
      this.db
        .getRepository(Lesson)
        .createQueryBuilder('l')
        .select(['l.id', 'l.title', 'l.slug', 'l.courseId'])
        .where('l.title LIKE :like OR l.slug LIKE :like', { like })
        .orderBy('l.id', 'DESC')
        .take(MOI_LOAI)
        .getMany(),
      this.db
        .getRepository(Article)
        .createQueryBuilder('a')
        .select(['a.id', 'a.title', 'a.slug'])
        .where('a.title LIKE :like OR a.slug LIKE :like', { like })
        .orderBy('a.id', 'DESC')
        .take(MOI_LOAI)
        .getMany(),
    ]);
    return { users, orders, lessons, articles };
  }
}
