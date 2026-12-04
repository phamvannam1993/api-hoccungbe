import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildProfile } from '../children/entities/child-profile.entity';
import { User } from '../users/entities/user.entity';
import { QuizAttempt } from '../attempts/entities/quiz-attempt.entity';
import { AttemptAnswer } from '../attempts/entities/attempt-answer.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { MailModule } from '../mail/mail.module';
import { NhacModule } from '../nhac/nhac.module';
import { ViCuaBe } from './entities/vi-cua-be.entity';
import { CaiDatGiaDinh } from './entities/cai-dat-gia-dinh.entity';
import { NhatKyBe } from './entities/nhat-ky-be.entity';
import { GiaDinhService } from './gia-dinh.service';
import {
  GiaDinhController,
  KetQuaCongKhaiController,
} from './gia-dinh.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChildProfile,
      User,
      QuizAttempt,
      AttemptAnswer,
      ViCuaBe,
      CaiDatGiaDinh,
      NhatKyBe,
    ]),
    NotificationsModule,
    MailModule,
    NhacModule,
  ],
  controllers: [GiaDinhController, KetQuaCongKhaiController],
  providers: [GiaDinhService],
  exports: [GiaDinhService],
})
export class GiaDinhModule {}
