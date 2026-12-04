import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** Một trình duyệt/máy đã cho phép nhận thông báo đẩy (Web Push) của một tài khoản. */
@Entity('dang_ky_day')
export class DangKyDay {
  @PrimaryGeneratedColumn({ unsigned: true })
  id: number;

  @Index()
  @Column({ type: 'bigint', unsigned: true })
  userId: number;

  /** sha256(endpoint) — endpoint dài tới ~500 ký tự nên khoá duy nhất theo băm. */
  @Index({ unique: true })
  @Column({ type: 'char', length: 64 })
  ma: string;

  @Column({ type: 'varchar', length: 600 })
  endpoint: string;

  @Column({ type: 'varchar', length: 200 })
  p256dh: string;

  @Column({ type: 'varchar', length: 100 })
  auth: string;

  /** Giờ nhắc học (giờ VN), "19:00". */
  @Column({ type: 'varchar', length: 5, default: '19:00' })
  gioNhac: string;

  /** Ngày đã nhắc gần nhất (YYYY-MM-DD) — mỗi ngày nhắc tối đa một lần. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  nhacNgay: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;
}
