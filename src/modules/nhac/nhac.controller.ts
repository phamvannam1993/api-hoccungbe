import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags } from '@nestjs/swagger';
import { DayService } from './day.service';

type JwtReq = { user: { userId: number } };

@ApiTags('nhac')
@Controller('nhac')
export class NhacController {
  constructor(private readonly day: DayService) {}

  /** Khoá công khai VAPID để trình duyệt đăng ký (null = máy chủ chưa cấu hình thông báo đẩy). */
  @Get('khoa')
  khoa() {
    return this.day.khoaCongKhai();
  }

  @Get('cua-toi')
  @UseGuards(AuthGuard('jwt'))
  cuaToi(@Req() req: JwtReq) {
    return this.day.cuaToi(req.user.userId);
  }

  @Post('dang-ky')
  @UseGuards(AuthGuard('jwt'))
  dangKy(@Req() req: JwtReq, @Body() body: Record<string, unknown>) {
    return this.day.dangKy(req.user.userId, body as never);
  }

  @Post('huy')
  @UseGuards(AuthGuard('jwt'))
  huy(@Req() req: JwtReq, @Body() body: { endpoint?: unknown }) {
    return this.day.huy(req.user.userId, body?.endpoint);
  }

  /** Gửi thử tới chính các máy của mình. */
  @Post('thu')
  @UseGuards(AuthGuard('jwt'))
  async thu(@Req() req: JwtReq) {
    const n = await this.day.guiChoNguoi(req.user.userId, {
      title: 'Bé Hay Học',
      body: 'Thông báo hoạt động rồi! Tối nay Hổ Con sẽ nhắc con học.',
      url: '/gia-dinh',
    });
    return { soMay: n };
  }
}
