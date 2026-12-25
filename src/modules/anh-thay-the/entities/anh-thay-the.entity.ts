import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm';

export type LoaiAnh = 'cu' | 've';

/**
 * Một cặp ảnh cho cùng một chỗ trong nội dung: ảnh cũ (ảnh gốc trên S3) và ảnh tự vẽ thay thế.
 * `dangDung` cho biết nội dung đang trỏ vào ảnh nào; đổi lựa chọn thì service thay URL trong
 * mọi cột chứa ảnh (từ vựng, câu hỏi, đề thi, icon IQ, bài viết, puzzle).
 * `id` = md5 của URL ảnh cũ (trùng tên file ảnh vẽ trên S3: anh-tu-ve/<id>-v1.png).
 */
@Entity('anh_thay_the')
export class AnhThayThe {
  @PrimaryColumn({ type: 'char', length: 32 })
  id: string;

  /** 1 = đợt ảnh nghi bản quyền, 2 = đợt ảnh chụp lấy từ mạng. */
  @Column({ type: 'tinyint' })
  nhom: number;

  @Column({ type: 'varchar', length: 120 })
  nhan: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  dungO: string;

  @Column({ type: 'text' })
  urlCu: string;

  @Column({ type: 'text' })
  urlVe: string;

  @Column({ type: 'varchar', length: 2, default: 'cu' })
  dangDung: LoaiAnh;

  @UpdateDateColumn()
  updatedAt: Date;
}
