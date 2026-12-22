import { Column, Entity, Index } from 'typeorm';
import { BaseEntityCommon } from '../../../common/entities/base.entity';

/**
 * Nhật ký hoạt động ngoài bài trắc nghiệm: chấm đọc, chơi cùng bố mẹ, phiên tập trung, gửi báo cáo tối.
 * `ngay` (YYYY-MM-DD giờ VN) + UNIQUE (childId, loai, ngay, ma) để chống cộng sao hai lần
 * và để báo cáo tối chỉ gửi một lần dù chạy nhiều máy chủ.
 */
@Entity('nhat_ky_be')
@Index(['childId', 'loai', 'ngay'])
export class NhatKyBe extends BaseEntityCommon {
  @Column({ type: 'bigint', unsigned: true })
  childId: number;

  @Column({ type: 'varchar', length: 20 })
  loai:
    | 'doc'
    | 'choi-cung'
    | 'bao-cao-toi'
    | 'tap-trung'
    | 'nhac-nghi'
    | 'bao-cao-tuan';

  @Column({ type: 'varchar', length: 10 })
  ngay: string;

  /** Mã bài đọc / mã trò chơi / '' với báo cáo. */
  @Column({ type: 'varchar', length: 80, default: '' })
  ma: string;

  /** Điểm đọc (0–100) hoặc kết quả chơi: 1 tốt, 2 hơi khó, 3 chưa chơi. */
  @Column({ type: 'smallint', unsigned: true, default: 0 })
  diem: number;

  @Column({ type: 'json', nullable: true })
  chiTiet?: unknown;
}
