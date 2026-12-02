import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IqActivationCode } from './entities/iq-activation-code.entity';
import { IqEntitlement } from './entities/iq-entitlement.entity';
import { IqOrder } from './entities/iq-order.entity';
import { Subscription } from '../subscriptions/entities/subscription.entity';
import { IqOrdersService } from './iq-orders.service';
import { IqOrdersController } from './iq-orders.controller';
import { PayosService } from './payos.service';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';
import { IqCodesService } from './iq-codes.service';
import { IqCodesController } from './iq-codes.controller';
import { NhacDonTreoService } from './nhac-don-treo.service';
import { NhacDonTreo } from '../nhac/entities/nhac-don-treo.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { NhacModule } from '../nhac/nhac.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      IqActivationCode,
      IqEntitlement,
      IqOrder,
      Subscription,
      NhacDonTreo,
    ]),
    ConfigModule,
    MailModule,
    UsersModule,
    NotificationsModule,
    NhacModule,
  ],
  providers: [IqCodesService, IqOrdersService, PayosService, NhacDonTreoService],
  controllers: [IqCodesController, IqOrdersController],
})
export class IqCodesModule {}
