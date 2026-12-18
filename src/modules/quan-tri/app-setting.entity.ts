import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** Một cờ cài đặt admin bật/tắt được trên trang /admin/cai-dat (bảng app_settings, tự tạo khi API khởi động). */
@Entity('app_settings')
export class AppSetting {
  @PrimaryColumn({ length: 64 })
  key: string;

  @Column({ length: 255 })
  value: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  updatedBy: string | null;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;
}
