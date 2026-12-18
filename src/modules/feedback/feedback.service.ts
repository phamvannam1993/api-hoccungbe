import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { MailService } from '../mail/mail.service';
import { Feedback } from './feedback.entity';
import { FeedbackReply } from './feedback-reply.entity';

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );

@Injectable()
export class FeedbackService implements OnModuleInit {
  private readonly logger = new Logger(FeedbackService.name);

  constructor(
    @InjectRepository(Feedback)
    private readonly repo: Repository<Feedback>,
    @InjectRepository(FeedbackReply)
    private readonly replies: Repository<FeedbackReply>,
    private readonly mail: MailService,
  ) {}

  /** DB không bật synchronize: tự tạo bảng trả lời (an toàn chạy lại). */
  async onModuleInit() {
    try {
      await this.replies.query(`
        CREATE TABLE IF NOT EXISTS feedback_replies (
          id INT UNSIGNED NOT NULL AUTO_INCREMENT,
          feedbackId INT UNSIGNED NOT NULL,
          message TEXT NOT NULL,
          sentBy VARCHAR(150) NULL,
          createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (id),
          KEY IDX_feedback_replies_feedback (feedbackId)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    } catch (e) {
      this.logger.warn(
        `Không tạo được bảng feedback_replies: ${(e as Error).message}`,
      );
    }
  }

  create(data: {
    name: string;
    email: string;
    message: string;
    topic?: string;
  }) {
    return this.repo.save(this.repo.create(data));
  }

  async findAll(page = 1, limit = 20) {
    const [items, total] = await this.repo.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    // Kèm các lần đã trả lời; bảng trả lời lỗi thì vẫn trả danh sách góp ý.
    let rep: FeedbackReply[] = [];
    if (items.length) {
      rep = await this.replies
        .find({
          where: { feedbackId: In(items.map((i) => i.id)) },
          order: { createdAt: 'ASC' },
        })
        .catch(() => []);
    }
    const unread = await this.repo.count({ where: { isRead: false } });
    return {
      items: items.map((i) => ({
        ...i,
        replies: rep.filter((r) => r.feedbackId === i.id),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      unread,
    };
  }

  markRead(id: number) {
    return this.repo.update(id, { isRead: true });
  }

  delete(id: number) {
    return this.repo.delete(id);
  }

  /** Gửi thư trả lời phụ huynh, lưu lại và đánh dấu đã đọc. */
  async reply(id: number, message: string, sentBy: string | undefined) {
    const fb = await this.repo.findOne({ where: { id } });
    if (!fb) throw new NotFoundException('Không có góp ý này');
    if (!this.mail.configured())
      throw new ServiceUnavailableException(
        'Máy chủ chưa cấu hình gửi email (RESEND_API_KEY / EMAIL_FROM)',
      );

    const html = escapeHtml(message).replace(/\n/g, '<br>');
    const ok = await this.mail.send({
      to: fb.email,
      subject: 'Bé Hay Học trả lời góp ý của bố mẹ',
      text: `Xin chào ${fb.name},\n\n${message}\n\n— Góp ý của bố mẹ:\n${fb.message}\n\nBé Hay Học`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
  <p>Xin chào ${escapeHtml(fb.name)},</p>
  <p>${html}</p>
  <div style="margin-top:20px;padding:12px 14px;border-left:3px solid #9fd6ea;background:#f7fafc;color:#475569">
    <div style="font-size:12px;font-weight:bold;margin-bottom:4px">Góp ý của bố mẹ</div>
    ${escapeHtml(fb.message).replace(/\n/g, '<br>')}
  </div>
  <p style="margin-top:28px">Bé Hay Học</p>
</div>`,
    });
    if (!ok)
      throw new ServiceUnavailableException(
        'Gửi email không thành công, thử lại sau',
      );

    const saved = await this.replies.save(
      this.replies.create({ feedbackId: id, message, sentBy: sentBy ?? null }),
    );
    await this.repo.update(id, { isRead: true });
    return saved;
  }
}
