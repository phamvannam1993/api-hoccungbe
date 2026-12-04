import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildProfile } from '../children/entities/child-profile.entity';
import { QuizAttempt } from '../attempts/entities/quiz-attempt.entity';
import { DangKyDay } from './entities/dang-ky-day.entity';
import { DayService } from './day.service';
import { NhacController } from './nhac.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DangKyDay, ChildProfile, QuizAttempt])],
  controllers: [NhacController],
  providers: [DayService],
  exports: [DayService],
})
export class NhacModule {}
