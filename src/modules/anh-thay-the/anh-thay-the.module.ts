import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { AnhThayThe } from './entities/anh-thay-the.entity';
import { AnhThayTheService } from './anh-thay-the.service';
import { AnhThayTheController } from './anh-thay-the.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AnhThayThe]), AuthModule],
  providers: [AnhThayTheService],
  controllers: [AnhThayTheController],
})
export class AnhThayTheModule {}
