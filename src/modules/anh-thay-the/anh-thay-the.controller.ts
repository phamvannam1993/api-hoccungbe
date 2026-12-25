import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AdminGuard } from '../../common/guards/admin.guard';
import { AnhThayTheService } from './anh-thay-the.service';
import type { LoaiAnh } from './entities/anh-thay-the.entity';

/** Admin chọn dùng ảnh cũ hay ảnh tự vẽ cho từng ảnh trong nội dung. */
@Controller('anh-thay-the')
@UseGuards(AuthGuard('jwt'), AdminGuard)
export class AnhThayTheController {
  constructor(private readonly service: AnhThayTheService) {}

  @Get()
  danhSach(
    @Query('q') q?: string,
    @Query('nhom') nhom?: string,
    @Query('dangDung') dangDung?: string,
  ) {
    return this.service.danhSach({
      q,
      nhom: nhom ? Number(nhom) : undefined,
      dangDung: dangDung === 'cu' || dangDung === 've' ? dangDung : undefined,
    });
  }

  @Patch(':id')
  chon(@Param('id') id: string, @Body() body: { dangDung: LoaiAnh }) {
    return this.service.chon(id, body?.dangDung);
  }

  /** Đổi hàng loạt: body { ids: string[], dangDung: 'cu' | 've' }. */
  @Post('chon-nhieu')
  chonNhieu(@Body() body: { ids: string[]; dangDung: LoaiAnh }) {
    return this.service.chonNhieu(
      Array.isArray(body?.ids) ? body.ids.slice(0, 1000) : [],
      body?.dangDung,
    );
  }
}
