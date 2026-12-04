import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Not, Repository } from 'typeorm';
import { IqOrder } from './entities/iq-order.entity';
import { DOWNLOAD_PREFIX } from './iq-codes.service';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { DayService } from '../nhac/day.service';
import { NhacDonTreo } from '../nhac/entities/nhac-don-treo.entity';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

/**
 * Nhắc đơn bỏ dở: 25/25 người có đơn "chờ" chưa từng trả tiền (02/12/2026) — bấm Mua rồi đi mất,
 * không có gì gọi họ quay lại. Đơn chờ 30 phút – 20 giờ (link payOS còn hạn 24h) → nhắc ĐÚNG MỘT LẦN
 * qua email + thông báo trong app + thông báo đẩy. TẮT mặc định; bật bằng NHAC_DON_BAT=true.
 */
@Injectable()
export class NhacDonTreoService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(NhacDonTreoService.name);
  private hen?: NodeJS.Timeout;

  constructor(
    @InjectRepository(IqOrder) private readonly orders: Repository<IqOrder>,
    @InjectRepository(NhacDonTreo)
    private readonly daNhac: Repository<NhacDonTreo>,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
    private readonly day: DayService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    if (this.config.get<string>('NHAC_DON_BAT') !== 'true') return;
    this.hen = setInterval(
      () => void this.quet().catch((e) => this.log.error(e)),
      10 * 60_000,
    );
    this.log.log('Đã bật nhắc đơn chờ thanh toán.');
  }

  onModuleDestroy() {
    if (this.hen) clearInterval(this.hen);
  }

  async quet(bay = Date.now()): Promise<number> {
    const tu = new Date(bay - 20 * 3600_000);
    const den = new Date(bay - 30 * 60_000);
    const cho = await this.orders.find({
      where: { status: 'pending', createdAt: Between(tu, den) },
    });
    if (!cho.length) return 0;
    const da = new Set(
      (
        await this.daNhac.find({ where: { orderId: In(cho.map((o) => o.id)) } })
      ).map((x) => x.orderId),
    );
    let n = 0;
    for (const o of cho.filter((x) => !da.has(x.id))) {
      // Khoá trước khi gửi: chèn trùng khoá = máy chủ khác đã nhắc đơn này.
      try {
        await this.daNhac.insert({ orderId: o.id, luc: new Date(bay) });
      } catch {
        continue;
      }
      // Cùng tài khoản đã có đơn khác được duyệt sau đó (vd mua lại) → thôi nhắc.
      const daMua = await this.orders.count({
        where: {
          userId: o.userId,
          prefix: o.prefix,
          status: 'approved',
          id: Not(o.id),
        },
      });
      if (daMua) continue;
      await this.nhac(o);
      n++;
    }
    if (n) this.log.log(`Đã nhắc ${n} đơn chờ thanh toán.`);
    return n;
  }

  private async nhac(o: IqOrder) {
    const site = (
      this.config.get<string>('FRONTEND_URL') || 'https://behayhoc.com'
    ).replace(/\/+$/, '');
    const trang = DOWNLOAD_PREFIX.test(o.prefix)
      ? `${site}/goi-tai-lieu`
      : `${site}/khoa-hoc-iq`;
    const link = o.checkoutUrl || trang;
    const tieuDe = `Đơn "${o.title}" còn chờ thanh toán`;
    const than = `Bố mẹ đã chọn ${o.title} (${vnd(o.amount)}) nhưng chưa thanh toán xong. Quét QR hoặc bấm link để hoàn tất — trả xong là mở khoá ngay, không cần chờ duyệt.`;
    await this.notifications.create({
      userId: o.userId,
      type: 'system',
      title: tieuDe,
      body: than,
      data: {
        href: DOWNLOAD_PREFIX.test(o.prefix) ? '/goi-tai-lieu' : '/khoa-hoc-iq',
        code: o.code,
      },
    });
    await this.day.guiChoNguoi(o.userId, {
      title: tieuDe,
      body: 'Trả xong là mở khoá ngay. Bấm để thanh toán.',
      url: DOWNLOAD_PREFIX.test(o.prefix) ? '/goi-tai-lieu' : '/khoa-hoc-iq',
    });
    if (!o.userEmail || !this.mail.configured()) return;
    const ok = await this.mail.send({
      to: o.userEmail,
      subject: tieuDe,
      text: `Xin chào ${o.userName || 'bố mẹ'},\n\n${than}\n\nThanh toán: ${link}\nMã đơn: ${o.code}\n\nKhông muốn mua nữa thì bỏ qua thư này — đơn tự hết hạn.\n\nBé Hay Học`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1e293b">
  <h2 style="margin:0 0 12px;color:#c81e5b">Đơn của bố mẹ còn chờ thanh toán</h2>
  <p>Xin chào ${esc(o.userName || 'bố mẹ')},</p>
  <p>Bố mẹ đã chọn <b>${esc(o.title)}</b> (${vnd(o.amount)}) nhưng chưa thanh toán xong.</p>
  <p><b>Trả xong là mở khoá ngay</b>, không cần chờ duyệt.</p>
  <p><a href="${esc(link)}" style="display:inline-block;background:#c81e5b;color:#fff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:12px">Thanh toán ngay</a></p>
  <p style="font-size:13px;color:#64748b">Mã đơn: ${esc(o.code)}. Không muốn mua nữa thì bỏ qua thư này — đơn tự hết hạn.</p>
</div>`,
    });
    if (!ok) this.log.warn(`Không gửi được thư nhắc đơn ${o.code}`);
  }
}
