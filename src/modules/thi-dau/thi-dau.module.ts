import { Module } from '@nestjs/common';
import { ThiDauController } from './thi-dau.controller';
import { ThiDauService } from './thi-dau.service';

@Module({
  controllers: [ThiDauController],
  providers: [ThiDauService],
})
export class ThiDauModule {}
