import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminGuard } from '../../common/guards/admin.guard';
import { HoatDongService } from './hoat-dong.service';

/** Admin: ai đang dùng — thống kê, danh sách trẻ, danh sách tài khoản đăng nhập. */
@ApiTags('admin-hoat-dong')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), AdminGuard)
@Controller('admin/hoat-dong')
export class HoatDongController {
  constructor(private readonly svc: HoatDongService) {}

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
  ) {
    return this.svc.danhSachTaiKhoan({ page, limit, q, hd, trangThai, vaiTro });
  }
}
