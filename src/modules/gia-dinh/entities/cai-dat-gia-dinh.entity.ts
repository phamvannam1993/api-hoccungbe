import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type BaiGiao = {
  lessonId: number;
  title: string;
  href?: string;
  doneAt?: string;
};
export type QuaBoMe = {
  id: string;
  title: string;
  stars: number;
  baoDuAt?: string;
  traoAt?: string;
};

/** Cài đặt bố mẹ đặt cho từng bé: giờ học, giờ ngủ, báo cáo tối, giao bài, quà thật, đồng ý dữ liệu. */
@Entity('cai_dat_gia_dinh')
export class CaiDatGiaDinh {
  @PrimaryColumn({ type: 'bigint', unsigned: true })
  childId: number;

  @Column({ type: 'bigint', unsigned: true })
  userId: number;

  /** Mỗi lần học tối đa (phút); 0 = không giới hạn. */
  @Column({ type: 'smallint', unsigned: true, default: 20 })
  phutMoiLan: number;

  /** "21:00"; rỗng = không đặt. */
  @Column({ type: 'varchar', length: 5, nullable: true })
  gioDiNgu?: string | null;

  @Column({ type: 'boolean', default: true })
  baoCaoToi: boolean;

  /** Lớp học nhanh/chậm hơn lịch trường bao nhiêu tuần (-4..4). */
  @Column({ type: 'tinyint', default: 0 })
  lechTuan: number;

  @Column({ type: 'json', nullable: true })
  baiGiao?: BaiGiao[];

  @Column({ type: 'json', nullable: true })
  qua?: QuaBoMe[];

  @Column({ type: 'datetime', nullable: true })
  dongYAt?: Date | null;

  /** Bé từ 7 tuổi cũng đồng ý (đọc cho bé nghe rồi bé bấm). */
  @Column({ type: 'boolean', default: false })
  beDongY: boolean;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;
}
