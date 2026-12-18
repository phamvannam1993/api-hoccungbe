import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** Thư admin trả lời một góp ý (gửi qua email). Bảng feedback_replies tự tạo khi API khởi động. */
@Entity('feedback_replies')
export class FeedbackReply {
  @PrimaryGeneratedColumn({ unsigned: true })
  id: number;

  @Column({ unsigned: true })
  feedbackId: number;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  sentBy: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;
}
