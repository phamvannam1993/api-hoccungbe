import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Ví sao + bộ sưu tập + nhiệm vụ tuần của một bé — trước đây chỉ nằm trong
 * localStorage nên đổi máy là mất. Một bé một dòng; máy khách gộp (không ghi đè).
 */
@Entity('vi_cua_be')
export class ViCuaBe {
  @PrimaryColumn({ type: 'bigint', unsigned: true })
  childId: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  earned: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  spent: number;

  /** Các bài đã thưởng sao: "lessonId:exerciseNumber" (chống cày). */
  @Column({ type: 'json', nullable: true })
  awarded?: string[];

  /** Vật phẩm bộ sưu tập đã mở. */
  @Column({ type: 'json', nullable: true })
  owned?: string[];

  /** Nhiệm vụ tuần đã nhận: { "2026-W49": ["q1"] }. */
  @Column({ type: 'json', nullable: true })
  claimed?: Record<string, string[]>;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;
}
