import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ThiDauService } from './thi-dau.service';

@ApiTags('thi-dau')
@Controller('thi-dau')
export class ThiDauController {
  constructor(private readonly service: ThiDauService) {}

  @Get('xep-hang/:slug')
  @ApiOperation({ summary: 'Bảng xếp hạng một khoá học (ky=tuan|thang|moi); childId → kèm hạng của bé' })
  xepHang(@Param('slug') slug: string, @Query('ky') ky?: string, @Query('childId') childId?: string, @Query('limit') limit?: string) {
    return this.service.xepHangKhoa(slug, ky, childId, limit);
  }

  @Get('tran/:slug')
  @ApiOperation({ summary: 'Ghép một trận Đấu trường: câu hỏi + "bóng" đối thủ (lượt làm thật của bạn khác) hoặc Bạn Robot' })
  tran(@Param('slug') slug: string, @Query('childId') childId?: string) {
    return this.service.tran(slug, childId);
  }
}
