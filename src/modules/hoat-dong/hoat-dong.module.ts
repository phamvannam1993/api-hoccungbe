import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ChiTietService } from './chi-tiet.service';
import { HoatDongController, LamBaiController } from './hoat-dong.controller';
import { HoatDongInterceptor } from './hoat-dong.interceptor';
import { HoatDongService } from './hoat-dong.service';
import { LamBaiService } from './lam-bai.service';

@Global()
@Module({
  controllers: [HoatDongController, LamBaiController],
  providers: [
    HoatDongService,
    LamBaiService,
    ChiTietService,
    { provide: APP_INTERCEPTOR, useClass: HoatDongInterceptor },
  ],
  exports: [HoatDongService],
})
export class HoatDongModule {}
