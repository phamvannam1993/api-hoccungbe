import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GiaDinhService, NguoiGoi } from './gia-dinh.service';
import { ngayVN } from './gio-vn';

type JwtReq = { user: NguoiGoi };

/* Mọi đường đều lấy danh tính từ TOKEN và kiểm bé thuộc tài khoản đó
 * (khác /children cũ vốn không có guard). */
@ApiTags('gia-dinh')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('gia-dinh/con/:childId')
export class GiaDinhController {
  constructor(private readonly svc: GiaDinhService) {}

  @Get('vi')
  @ApiOperation({ summary: 'Ví sao + bộ sưu tập + nhiệm vụ tuần của bé' })
  async docVi(@Param('childId', ParseIntPipe) id: number, @Req() req: JwtReq) {
    await this.svc.beCuaToi(id, req.user);
    return this.svc.docVi(id);
  }

  @Put('vi')
  @ApiOperation({ summary: 'Gộp ví máy khách vào máy chủ (không ghi đè)' })
  async gopVi(
    @Param('childId', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @Req() req: JwtReq,
  ) {
    await this.svc.beCuaToi(id, req.user);
    return this.svc.gopVi(id, body ?? {});
  }

  @Get('cai-dat')
  async docCaiDat(
    @Param('childId', ParseIntPipe) id: number,
    @Req() req: JwtReq,
  ) {
    return this.svc.docCaiDat(await this.svc.beCuaToi(id, req.user));
  }

  @Patch('cai-dat')
  async suaCaiDat(
    @Param('childId', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @Req() req: JwtReq,
  ) {
    return this.svc.suaCaiDat(
      await this.svc.beCuaToi(id, req.user),
      body ?? {},
    );
  }

  @Post('qua/:quaId/bao-du')
  @ApiOperation({ summary: 'Bé báo bố mẹ đã đủ sao cho quà' })
  async baoDu(
    @Param('childId', ParseIntPipe) id: number,
    @Param('quaId') quaId: string,
    @Req() req: JwtReq,
  ) {
    return this.svc.baoDuSao(await this.svc.beCuaToi(id, req.user), quaId);
  }

  @Get('choi-cung')
  async lichSuChoi(
    @Param('childId', ParseIntPipe) id: number,
    @Req() req: JwtReq,
  ) {
    await this.svc.beCuaToi(id, req.user);
    return this.svc.lichSuChoiCung(id);
  }

  @Post('choi-cung')
  async choiCung(
    @Param('childId', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @Req() req: JwtReq,
  ) {
    return this.svc.ghiChoiCung(
      await this.svc.beCuaToi(id, req.user),
      body ?? {},
    );
  }

  @Post('gui-co')
  @ApiOperation({
    summary: 'Tạo link kết quả ôn bài hôm nay để gửi cô (hạn 7 ngày)',
  })
  async guiCo(@Param('childId', ParseIntPipe) id: number, @Req() req: JwtReq) {
    return this.svc.taoLinkGuiCo(await this.svc.beCuaToi(id, req.user));
  }

  @Get('tien-bo')
  async tienBo(@Param('childId', ParseIntPipe) id: number, @Req() req: JwtReq) {
    await this.svc.beCuaToi(id, req.user);
    return this.svc.tienBo(id);
  }

  @Get('tap-trung')
  async lichSuTapTrung(
    @Param('childId', ParseIntPipe) id: number,
    @Req() req: JwtReq,
  ) {
    await this.svc.beCuaToi(id, req.user);
    return this.svc.lichSuTapTrung(id);
  }

  @Post('tap-trung')
  async tapTrung(
    @Param('childId', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @Req() req: JwtReq,
  ) {
    return this.svc.ghiTapTrung(
      await this.svc.beCuaToi(id, req.user),
      body ?? {},
    );
  }

  @Get('doc')
  async lichSuDoc(
    @Param('childId', ParseIntPipe) id: number,
    @Req() req: JwtReq,
  ) {
    await this.svc.beCuaToi(id, req.user);
    return this.svc.lichSuDoc(id);
  }

  @Post('doc')
  async doc(
    @Param('childId', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @Req() req: JwtReq,
  ) {
    return this.svc.ghiDoc(await this.svc.beCuaToi(id, req.user), body ?? {});
  }

  @Get('bao-cao-toi')
  @ApiOperation({ summary: 'Xem báo cáo tối (không gửi)' })
  async xemBaoCao(
    @Param('childId', ParseIntPipe) id: number,
    @Query('ngay') ngay: string | undefined,
    @Req() req: JwtReq,
  ) {
    const n = ngay && /^\d{4}-\d{2}-\d{2}$/.test(ngay) ? ngay : ngayVN();
    return this.svc.lapBaoCao(await this.svc.beCuaToi(id, req.user), n);
  }

  @Post('bao-cao-toi/gui-thu')
  @ApiOperation({
    summary: 'Gửi thử báo cáo hôm nay tới chính email tài khoản',
  })
  async guiThu(@Param('childId', ParseIntPipe) id: number, @Req() req: JwtReq) {
    return this.svc.guiThu(await this.svc.beCuaToi(id, req.user));
  }

  @Get('du-lieu')
  async xuat(@Param('childId', ParseIntPipe) id: number, @Req() req: JwtReq) {
    return this.svc.xuatDuLieu(await this.svc.beCuaToi(id, req.user));
  }

  @Delete('du-lieu')
  async xoa(@Param('childId', ParseIntPipe) id: number, @Req() req: JwtReq) {
    return this.svc.xoaDuLieu(await this.svc.beCuaToi(id, req.user));
  }
}

/** Trang kết quả công khai — không cần đăng nhập, chỉ cần link có chữ ký. */
@ApiTags('gia-dinh')
@Controller('ket-qua-cong-khai')
export class KetQuaCongKhaiController {
  constructor(private readonly svc: GiaDinhService) {}

  @Get(':token')
  xem(@Param('token') token: string) {
    return this.svc.xemKetQuaCongKhai(token);
  }
}
