import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Đơn mua đã được nhắc thanh toán — mỗi đơn nhắc đúng một lần. */
@Entity('nhac_don_treo')
export class NhacDonTreo {
  @PrimaryColumn({ type: 'int', unsigned: true })
  orderId: number;

  @Column({ type: 'datetime' })
  luc: Date;
}
