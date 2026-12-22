import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminGuard } from '../../common/guards/admin.guard';
import { ChiTietService } from './chi-tiet.service';
import { HoatDongService } from './hoat-dong.service';
import { LamBaiService, type LamBaiDto } from './lam-bai.service';

/** Admin: ai đang dùng — thống kê, danh sách trẻ, danh sách tài khoản đăng nhập. */
@ApiTags('admin-hoat-dong')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), AdminGuard)
@Controller('admin/hoat-dong')
export class HoatDongController {
  constructor(
    private readonly svc: HoatDongService,
    private readonly ct: ChiTietService,
  ) {}

  @Get('tong-quan')
  @ApiOperation({
    summary:
      'Số tài khoản / trẻ đang dùng hôm nay, 7, 30 ngày + biểu đồ 30 ngày',
  })
  tongQuan() {
    return this.svc.tongQuan();
  }

  @Get('tre')
  @ApiOperation({
    summary:
      'Danh sách trẻ kèm lần học cuối; lọc hd=hom-nay|7|30|lau|chua, lop, q',
  })
  tre(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('q') q?: string,
    @Query('hd') hd?: string,
    @Query('lop') lop?: string,
  ) {
    return this.svc.danhSachTre({ page, limit, q, hd, lop });
  }

  @Get('tai-khoan')
  @ApiOperation({
    summary:
      'Danh sách tài khoản kèm hoạt động cuối (của chính tài khoản hoặc các bé)',
  })
  taiKhoan(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('q') q?: string,
    @Query('hd') hd?: string,
    @Query('trangThai') trangThai?: string,
    @Query('vaiTro') vaiTro?: string,
    @Query('loc') loc?: string,
  ) {
    return this.svc.danhSachTaiKhoan({
      page,
      limit,
      q,
      hd,
      trangThai,
      vaiTro,
      loc,
    });
  }

  @Get('phu-huynh/:id')
  @ApiOperation({
    summary: 'Một tài khoản: các bé kèm số liệu học, đơn hàng, nhật ký',
  })
  phuHuynh(@Param('id', ParseIntPipe) id: number) {
    return this.ct.phuHuynh(id);
  }

  @Get('be/:id')
  @ApiOperation({
    summary:
      'Một bé: số liệu tuần, lịch học 8 tuần, theo môn, dạng còn yếu, lượt làm gần đây',
  })
  be(@Param('id', ParseIntPipe) id: number) {
    return this.ct.be(id);
  }

  @Get('be/:id/luot')
  @ApiOperation({ summary: 'Các lượt làm bài của bé (tối đa 200)' })
  luot(@Param('id', ParseIntPipe) id: number) {
    return this.ct.ganDay(id, 200);
  }
}

/** Bé nộp bài đề thi trên web → lưu lại để phụ huynh / admin xem. */
@ApiTags('thi-lam-bai')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('thi/lam-bai')
export class LamBaiController {
  constructor(private readonly svc: LamBaiService) {}

  @Post()
  @ApiOperation({ summary: 'Ghi một lượt nộp bài đề thi của bé' })
  ghi(@Body() body: LamBaiDto, @Req() req: { user: { userId: number } }) {
    return this.svc.ghi(Number(req.user.userId), body);
  }
}
