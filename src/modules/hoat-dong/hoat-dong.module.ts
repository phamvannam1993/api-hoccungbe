import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { HoatDongController } from './hoat-dong.controller';
import { HoatDongInterceptor } from './hoat-dong.interceptor';
import { HoatDongService } from './hoat-dong.service';

@Global()
@Module({
  controllers: [HoatDongController],
  providers: [
    HoatDongService,
    { provide: APP_INTERCEPTOR, useClass: HoatDongInterceptor },
  ],
  exports: [HoatDongService],
})
export class HoatDongModule {}
