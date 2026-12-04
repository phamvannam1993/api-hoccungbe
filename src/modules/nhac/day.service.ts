import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { Between, In, Repository } from 'typeorm';
import * as webpush from 'web-push';
import { ChildProfile } from '../children/entities/child-profile.entity';
import { QuizAttempt } from '../attempts/entities/quiz-attempt.entity';
import { gioVN, khoangNgayVN, ngayVN } from '../gia-dinh/gio-vn';
import { DangKyDay } from './entities/dang-ky-day.entity';

export type TinDay = { title: string; body: string; url?: string };
type DangKyVao = {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
};

/**
 * Thông báo đẩy (Web Push) — tới phụ huynh qua trình duyệt/app đã cài, kể cả khi không mở web.
 * Lý do: chỉ 7% thông báo TRONG app được mở (02/12/2026), còn 57% lượt học dồn vào 19–22h.
 * Cần VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY (tạo: npx web-push generate-vapid-keys).
 * Hẹn giờ nhắc học TẮT mặc định (API máy dev nối DB thật) — bật bằng NHAC_HOC_BAT=true.
 */
@Injectable()
export class DayService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(DayService.name);
  private hen?: NodeJS.Timeout;
  private coKhoa = false;

  constructor(
    @InjectRepository(DangKyDay) private readonly dk: Repository<DangKyDay>,
    @InjectRepository(ChildProfile)
    private readonly children: Repository<ChildProfile>,
    @InjectRepository(QuizAttempt)
    private readonly attempts: Repository<QuizAttempt>,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    const pub = this.config.get<string>('VAPID_PUBLIC_KEY');
    const priv = this.config.get<string>('VAPID_PRIVATE_KEY');
    if (pub && priv) {
      webpush.setVapidDetails(
        this.config.get<string>('VAPID_SUBJECT') || 'mailto:behayhoc@gmail.com',
        pub,
        priv,
      );
      this.coKhoa = true;
    }
    if (this.config.get<string>('NHAC_HOC_BAT') === 'true' && this.coKhoa) {
      this.hen = setInterval(
        () => void this.quetNhacHoc().catch((e) => this.log.error(e)),
        5 * 60_000,
      );
      this.log.log('Đã bật nhắc học bằng thông báo đẩy.');
    }
  }

  onModuleDestroy() {
    if (this.hen) clearInterval(this.hen);
  }

  khoaCongKhai() {
    return {
      publicKey: this.coKhoa
        ? this.config.get<string>('VAPID_PUBLIC_KEY')
        : null,
    };
  }

  async dangKy(
    userId: number,
    body: { subscription?: DangKyVao; gioNhac?: unknown },
  ) {
    const s = body.subscription;
    const endpoint = typeof s?.endpoint === 'string' ? s.endpoint : '';
    const p256dh = typeof s?.keys?.p256dh === 'string' ? s.keys.p256dh : '';
    const auth = typeof s?.keys?.auth === 'string' ? s.keys.auth : '';
    if (
      !/^https:\/\//.test(endpoint) ||
      endpoint.length > 600 ||
      !p256dh ||
      !auth
    )
      return { ok: false };
    const gio =
      typeof body.gioNhac === 'string' &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(body.gioNhac)
        ? body.gioNhac
        : '19:00';
    const ma = createHash('sha256').update(endpoint).digest('hex');
    await this.dk.upsert(
      {
        userId,
        ma,
        endpoint,
        p256dh: p256dh.slice(0, 200),
        auth: auth.slice(0, 100),
        gioNhac: gio,
      },
      ['ma'],
    );
    return { ok: true, gioNhac: gio };
  }

  async huy(userId: number, endpoint: unknown) {
    if (typeof endpoint !== 'string') return { ok: false };
    await this.dk.delete({
      userId,
      ma: createHash('sha256').update(endpoint).digest('hex'),
    });
    return { ok: true };
  }

  async cuaToi(userId: number) {
    return (await this.dk.find({ where: { userId } })).map((d) => ({
      gioNhac: d.gioNhac,
      ma: d.ma.slice(0, 8),
    }));
  }

  /** Gửi tới mọi máy của một tài khoản. Máy đã gỡ quyền (404/410) thì xoá đăng ký. Trả về số máy nhận. */
  async guiChoNguoi(userId: number, tin: TinDay): Promise<number> {
    if (!this.coKhoa) return 0;
    const ds = await this.dk.find({ where: { userId } });
    let n = 0;
    for (const d of ds) {
      try {
        await webpush.sendNotification(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          JSON.stringify(tin),
          { TTL: 6 * 3600 },
        );
        n++;
      } catch (e) {
        const ma = (e as { statusCode?: number }).statusCode;
        if (ma === 404 || ma === 410) await this.dk.delete({ id: d.id });
        else this.log.warn(`Gửi đẩy lỗi ${ma ?? ''} cho user ${userId}`);
      }
    }
    return n;
  }

  /** Tới giờ nhắc mà hôm nay chưa bé nào của tài khoản học → nhắc một lần. */
  async quetNhacHoc() {
    const gio = gioVN();
    const ngay = ngayVN();
    const ds = await this.dk.find();
    const toiGio = ds.filter(
      (d) =>
        d.nhacNgay !== ngay &&
        gio >= d.gioNhac &&
        gio < congPhut(d.gioNhac, 60),
    );
    if (!toiGio.length) return 0;
    const users = [...new Set(toiGio.map((d) => Number(d.userId)))];
    const kids = await this.children.find({
      where: { userId: In(users) },
      select: ['id', 'userId', 'fullName', 'nickname'],
    });
    const [dau, cuoi] = khoangNgayVN(ngay);
    const daHoc = kids.length
      ? await this.attempts
          .createQueryBuilder('a')
          .select('DISTINCT a.childId', 'childId')
          .where({
            childId: In(kids.map((k) => k.id)),
            createdAt: Between(dau, cuoi),
          })
          .getRawMany<{ childId: number }>()
      : [];
    const hoc = new Set(daHoc.map((x) => Number(x.childId)));
    let n = 0;
    for (const u of users) {
      const cuaU = kids.filter((k) => Number(k.userId) === u);
      const chuaHoc = cuaU.filter((k) => !hoc.has(k.id));
      await this.dk.update({ userId: u }, { nhacNgay: ngay });
      if (!cuaU.length || !chuaHoc.length) continue;
      const ten = chuaHoc.map((k) => k.nickname || k.fullName).join(', ');
      n += await this.guiChoNguoi(u, {
        title: `Tối nay ${ten} học 10 phút nhé`,
        body: 'Có sẵn bài đúng tuần trên lớp và một trò chơi ôn tập. Bấm để mở.',
        url: '/hoc-hom-nay',
      });
    }
    return n;
  }
}

function congPhut(hhmm: string, phut: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const t = Math.min(23 * 60 + 59, h * 60 + m + phut);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
