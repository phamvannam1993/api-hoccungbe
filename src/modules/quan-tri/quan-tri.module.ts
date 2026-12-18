import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppSetting } from './app-setting.entity';
import { CaiDatService } from './cai-dat.service';
import { CaiDatController, TimKiemController } from './quan-tri.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AppSetting])],
  controllers: [CaiDatController, TimKiemController],
  providers: [CaiDatService],
  exports: [CaiDatService],
})
export class QuanTriModule {}
