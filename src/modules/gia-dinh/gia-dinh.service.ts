import { createHmac, timingSafeEqual } from 'crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { ChildProfile } from '../children/entities/child-profile.entity';
import { User } from '../users/entities/user.entity';
import { QuizAttempt } from '../attempts/entities/quiz-attempt.entity';
import { AttemptAnswer } from '../attempts/entities/attempt-answer.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { DayService } from '../nhac/day.service';
import { ViCuaBe } from './entities/vi-cua-be.entity';
import {
  BaiGiao,
  CaiDatGiaDinh,
  QuaBoMe,
} from './entities/cai-dat-gia-dinh.entity';
import { NhatKyBe } from './entities/nhat-ky-be.entity';
import { congNgay, gioVN, khoangNgayVN, ngayVN, thuCuaNgay } from './gio-vn';
import {
  thuBaoCaoTuan,
  thuNhacNghi,
  type BaoCaoTuan,
  type Thu,
} from './thu-nhac';
import {
  duongBaoCaoToi,
  thuBaoCaoToi,
  type BaoCaoToi,
} from './thu-bao-cao-toi';

export type NguoiGoi = { userId: number; role?: string };

const SAO_CHOI_CUNG = 5;
const TOI_DA_MANG = 5000; // chặn mảng phình vô hạn từ máy khách
const GIO_GUI = '20:30';
const GIO_HET = '22:30';
// Nhắc khi bé nghỉ: gửi trước giờ học buổi tối để bố mẹ kịp nhắc con.
const GIO_NHAC = '18:30';
const GIO_NHAC_HET = '20:30';
/** Nghỉ đúng bấy nhiêu ngày thì nhắc (mỗi mốc một lần) — không nhắc dồn dập mỗi ngày. */
const MOC_NGHI = [3, 7];

function hopMang(a: string[] | undefined | null, b: unknown): string[] {
  const s = new Set(a ?? []);
  if (Array.isArray(b))
    for (const x of b) if (typeof x === 'string' && x.length <= 80) s.add(x);
  return [...s].slice(-TOI_DA_MANG);
}

function soNguyen(v: unknown, min: number, max: number): number | undefined {
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, Math.round(n)));
}

@Injectable()
export class GiaDinhService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(GiaDinhService.name);
  private hen?: NodeJS.Timeout;
  private readonly lanGuiThu = new Map<number, number>();

  constructor(
    @InjectRepository(ChildProfile)
    private readonly children: Repository<ChildProfile>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(QuizAttempt)
    private readonly attempts: Repository<QuizAttempt>,
    @InjectRepository(AttemptAnswer)
    private readonly answers: Repository<AttemptAnswer>,
    @InjectRepository(ViCuaBe) private readonly vi: Repository<ViCuaBe>,
    @InjectRepository(CaiDatGiaDinh)
    private readonly caiDat: Repository<CaiDatGiaDinh>,
    @InjectRepository(NhatKyBe) private readonly nhatKy: Repository<NhatKyBe>,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly day: DayService,
  ) {}

  /* ── Quyền ─────────────────────────────────────────────────────────────── */

  /** Bé phải thuộc tài khoản đang gọi (admin thì được). Không nói rõ "không có" hay "của người khác". */
  async beCuaToi(childId: number, ai: NguoiGoi): Promise<ChildProfile> {
    const be = await this.children.findOne({ where: { id: childId } });
    if (
      !be ||
      (ai.role !== 'admin' && Number(be.userId) !== Number(ai.userId))
    ) {
      throw new NotFoundException('Không tìm thấy hồ sơ bé');
    }
    return be;
  }

  /* ── Ví sao ────────────────────────────────────────────────────────────── */

  private async layVi(childId: number): Promise<ViCuaBe> {
    return (
      (await this.vi.findOne({ where: { childId } })) ??
      this.vi.create({
        childId,
        earned: 0,
        spent: 0,
        awarded: [],
        owned: [],
        claimed: {},
      })
    );
  }

  private hienVi(v: ViCuaBe) {
    return {
      balance: Math.max(0, v.earned - v.spent),
      earned: v.earned,
      spent: v.spent,
      awarded: v.awarded ?? [],
      owned: v.owned ?? [],
      claimed: v.claimed ?? {},
    };
  }

  async docVi(childId: number) {
    return this.hienVi(await this.layVi(childId));
  }

  /**
   * GỘP ví máy khách vào ví máy chủ — không ghi đè: số lấy lớn hơn, danh sách lấy hợp.
   * Nhờ vậy hai máy học song song không làm mất sao của nhau, và gửi lại nhiều lần vẫn vậy.
   */
  async gopVi(childId: number, body: Record<string, unknown>) {
    const v = await this.layVi(childId);
    const earned = soNguyen(body.earned, 0, 10_000_000) ?? 0;
    const spent = soNguyen(body.spent, 0, 10_000_000) ?? 0;
    v.earned = Math.max(v.earned, earned);
    v.spent = Math.min(v.earned, Math.max(v.spent, spent));
    v.awarded = hopMang(v.awarded, body.awarded);
    v.owned = hopMang(v.owned, body.owned);
    const claimed = { ...(v.claimed ?? {}) };
    if (body.claimed && typeof body.claimed === 'object') {
      for (const [tuan, ds] of Object.entries(
        body.claimed as Record<string, unknown>,
      )) {
        if (/^\d{4}-W\d{1,2}$/.test(tuan))
          claimed[tuan] = hopMang(claimed[tuan], ds);
      }
    }
    v.claimed = claimed;
    return this.hienVi(await this.vi.save(v));
  }

  private async congSao(childId: number, so: number, the: string) {
    const v = await this.layVi(childId);
    if ((v.awarded ?? []).includes(the)) return this.hienVi(v);
    v.earned += so;
    v.awarded = hopMang(v.awarded, [the]);
    return this.hienVi(await this.vi.save(v));
  }

  /* ── Cài đặt gia đình ──────────────────────────────────────────────────── */

  private async layCaiDat(be: ChildProfile): Promise<CaiDatGiaDinh> {
    return (
      (await this.caiDat.findOne({ where: { childId: be.id } })) ??
      this.caiDat.create({
        childId: be.id,
        userId: be.userId,
        phutMoiLan: 20,
        gioDiNgu: null,
        baoCaoToi: true,
        lechTuan: 0,
        baiGiao: [],
        qua: [],
        dongYAt: null,
        beDongY: false,
      })
    );
  }

  async docCaiDat(be: ChildProfile) {
    return this.layCaiDat(be);
  }

  async suaCaiDat(be: ChildProfile, body: Record<string, unknown>) {
    const c = await this.layCaiDat(be);
    const phut = soNguyen(body.phutMoiLan, 0, 120);
    if (phut !== undefined) c.phutMoiLan = phut;
    if ('gioDiNgu' in body) {
      const g = body.gioDiNgu;
      if (g === null || g === '') c.gioDiNgu = null;
      else if (typeof g === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(g))
        c.gioDiNgu = g;
      else throw new BadRequestException('Giờ đi ngủ phải dạng HH:MM');
    }
    if (typeof body.baoCaoToi === 'boolean') c.baoCaoToi = body.baoCaoToi;
    const lech = soNguyen(body.lechTuan, -4, 4);
    if (lech !== undefined) c.lechTuan = lech;
    if (Array.isArray(body.baiGiao)) c.baiGiao = this.locBaiGiao(body.baiGiao);
    if (Array.isArray(body.qua)) c.qua = this.locQua(body.qua, c.qua ?? []);
    if (body.dongY === true && !c.dongYAt) c.dongYAt = new Date();
    if (typeof body.beDongY === 'boolean') c.beDongY = body.beDongY;
    return this.caiDat.save(c);
  }

  private locBaiGiao(ds: unknown[]): BaiGiao[] {
    return ds.slice(0, 20).flatMap((x) => {
      const o = x as Record<string, unknown>;
      const lessonId = soNguyen(o?.lessonId, 0, Number.MAX_SAFE_INTEGER) ?? 0;
      const title =
        typeof o?.title === 'string' ? o.title.trim().slice(0, 120) : '';
      if (!title) return [];
      const href =
        typeof o.href === 'string' && o.href.startsWith('/')
          ? o.href.slice(0, 200)
          : undefined;
      const doneAt =
        typeof o.doneAt === 'string' ? o.doneAt.slice(0, 30) : undefined;
      return [{ lessonId, title, href, doneAt }];
    });
  }

  /** Quà thật: bố mẹ đặt tên + số sao. Giữ mốc "báo đủ"/"đã trao" của quà cũ cùng id. */
  private locQua(ds: unknown[], cu: QuaBoMe[]): QuaBoMe[] {
    return ds.slice(0, 10).flatMap((x) => {
      const o = x as Record<string, unknown>;
      const title =
        typeof o?.title === 'string' ? o.title.trim().slice(0, 80) : '';
      const stars = soNguyen(o?.stars, 1, 100_000);
      if (!title || !stars) return [];
      const id =
        typeof o.id === 'string' && /^[\w-]{1,40}$/.test(o.id)
          ? o.id
          : `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const truoc = cu.find((q) => q.id === id);
      const traoAt =
        o.traoAt === true
          ? new Date().toISOString()
          : typeof o.traoAt === 'string'
            ? truoc?.traoAt
            : undefined;
      return [{ id, title, stars, baoDuAt: truoc?.baoDuAt, traoAt }];
    });
  }

  /** Bé bấm "Báo bố mẹ: con đã đủ sao" — chỉ khi đủ thật, và mỗi quà báo một lần. */
  async baoDuSao(be: ChildProfile, quaId: string) {
    const c = await this.layCaiDat(be);
    const q = (c.qua ?? []).find((x) => x.id === quaId);
    if (!q) throw new NotFoundException('Không tìm thấy quà');
    const v = await this.layVi(be.id);
    if (v.earned < q.stars) throw new BadRequestException('Chưa đủ sao');
    if (!q.baoDuAt) {
      q.baoDuAt = new Date().toISOString();
      c.qua = [...(c.qua ?? [])];
      await this.caiDat.save(c);
      const ten = be.nickname || be.fullName;
      await this.notifications.create({
        userId: be.userId,
        childId: be.id,
        type: 'achievement',
        title: `${ten} đã đủ ${q.stars} sao!`,
        body: `Con đã đủ sao cho quà "${q.title}". Bố mẹ trao quà rồi bấm "Đã trao" trong Gia đình nhé.`,
        data: { href: '/gia-dinh', quaId },
      });
    }
    return q;
  }

  /* ── Chơi cùng con / Chấm đọc ─────────────────────────────────────────── */

  async ghiChoiCung(be: ChildProfile, body: Record<string, unknown>) {
    const ma = typeof body.ma === 'string' ? body.ma.slice(0, 80) : '';
    const ketQua = soNguyen(body.ketQua, 1, 3);
    if (!ma || !ketQua)
      throw new BadRequestException('Thiếu trò chơi hoặc kết quả');
    const ngay = ngayVN();
    await this.nhatKy.upsert(
      { childId: be.id, loai: 'choi-cung', ngay, ma, diem: ketQua },
      ['childId', 'loai', 'ngay', 'ma'],
    );
    // +5 sao "cùng bố mẹ", tối đa một lần mỗi ngày, chỉ khi đã chơi thật.
    const vi =
      ketQua < 3
        ? await this.congSao(be.id, SAO_CHOI_CUNG, `choi:${ngay}`)
        : await this.docVi(be.id);
    return { ok: true, vi };
  }

  lichSuChoiCung(childId: number) {
    return this.nhatKy.find({
      where: { childId, loai: 'choi-cung' },
      order: { createdAt: 'DESC' },
      take: 30,
    });
  }

  /** Lưu điểm đọc — cùng bài cùng ngày thì giữ lần cao nhất. */
  async ghiDoc(be: ChildProfile, body: Record<string, unknown>) {
    const ma = typeof body.ma === 'string' ? body.ma.slice(0, 80) : '';
    const diem = soNguyen(body.diem, 0, 100);
    if (!ma || diem === undefined)
      throw new BadRequestException('Thiếu bài đọc hoặc điểm');
    const ngay = ngayVN();
    const cu = await this.nhatKy.findOne({
      where: { childId: be.id, loai: 'doc', ngay, ma },
    });
    const chiTiet = {
      ten: typeof body.ten === 'string' ? body.ten.slice(0, 120) : ma,
      tuSai: Array.isArray(body.tuSai)
        ? body.tuSai.filter((x) => typeof x === 'string').slice(0, 20)
        : [],
      giay: soNguyen(body.giay, 0, 3600) ?? 0,
    };
    if (cu && cu.diem >= diem) return cu;
    if (cu) {
      cu.diem = diem;
      cu.chiTiet = chiTiet;
      return this.nhatKy.save(cu);
    }
    return this.nhatKy.save(
      this.nhatKy.create({
        childId: be.id,
        loai: 'doc',
        ngay,
        ma,
        diem,
        chiTiet,
      }),
    );
  }

  lichSuDoc(childId: number) {
    return this.nhatKy.find({
      where: { childId, loai: 'doc' },
      order: { createdAt: 'DESC' },
      take: 30,
    });
  }

  /* ── Phiên tập trung ──────────────────────────────────────────────────── */

  /**
   * Ghi một phiên tập trung: số giây con ở lại màn hình, số lần rời màn hình, kết quả trò chú ý.
   * "Tập trung" là điểm yếu phụ huynh chọn nhiều nhất (42/128 hồ sơ, 02/12/2026).
   * `diem` = phút tập trung (làm tròn); mỗi phiên một dòng (ma = mốc bắt đầu).
   */
  async ghiTapTrung(be: ChildProfile, body: Record<string, unknown>) {
    const giay = soNguyen(body.giay, 0, 3600) ?? 0;
    const roiMan = soNguyen(body.roiMan, 0, 999) ?? 0;
    const batDau =
      soNguyen(body.batDau, 0, Number.MAX_SAFE_INTEGER) ?? Date.now();
    if (giay < 30) throw new BadRequestException('Phiên quá ngắn');
    const chiTiet = {
      giay,
      roiMan,
      vong: soNguyen(body.vong, 0, 999) ?? 0,
      schulteGiay: soNguyen(body.schulteGiay, 0, 3600) ?? null,
      nghePhanTram: soNguyen(body.nghePhanTram, 0, 100) ?? null,
    };
    await this.nhatKy.upsert(
      {
        childId: be.id,
        loai: 'tap-trung',
        ngay: ngayVN(new Date(batDau)),
        ma: String(batDau),
        diem: Math.round(giay / 60),
        chiTiet,
      },
      ['childId', 'loai', 'ngay', 'ma'],
    );
    // +2 sao cho phiên đủ 10 phút, tối đa một lần mỗi ngày.
    const vi =
      giay >= 540
        ? await this.congSao(be.id, 2, `tap-trung:${ngayVN()}`)
        : await this.docVi(be.id);
    return { ok: true, vi };
  }

  lichSuTapTrung(childId: number) {
    return this.nhatKy.find({
      where: { childId, loai: 'tap-trung' },
      order: { createdAt: 'DESC' },
      take: 30,
    });
  }

  /* ── Bằng chứng tiến bộ ───────────────────────────────────────────────── */

  /**
   * So 30 ngày gần nhất với 30 ngày trước đó — tiến bộ của CHÍNH bé, không so với bạn khác.
   * Theo môn: tỉ lệ câu đúng, số bài, số lượt làm mức khó; bài tiến bộ nhiều nhất (lần đầu → tốt nhất);
   * tập trung: phút trung bình 5 phiên gần nhất so với 5 phiên trước.
   */
  async tienBo(childId: number, bay = new Date()) {
    const ngay = 30 * 86_400_000;
    const moc1 = new Date(bay.getTime() - ngay);
    const moc0 = new Date(bay.getTime() - 2 * ngay);
    const ds = await this.attempts
      .createQueryBuilder('a')
      .leftJoin('lessons', 'l', 'l.id = a.lessonId')
      .leftJoin('courses', 'c', 'c.id = l.courseId')
      .select([
        'a.lessonId AS lessonId',
        'a.score AS score',
        'a.correctCount AS dung',
        'a.totalQuestions AS tong',
        'a.difficultyLevel AS muc',
        'a.createdAt AS luc',
        'l.title AS ten',
        'c.courseType AS mon',
      ])
      .where('a.childId = :id AND a.createdAt >= :tu', {
        id: childId,
        tu: moc0,
      })
      .orderBy('a.createdAt', 'ASC')
      .getRawMany<{
        lessonId: number;
        score: string;
        dung: number;
        tong: number;
        muc: string | null;
        luc: Date | string;
        ten: string | null;
        mon: string | null;
      }>();

    const ky = (d: (typeof ds)[number]) =>
      new Date(d.luc).getTime() >= moc1.getTime() ? 'nay' : 'truoc';
    const theoMon: Record<
      string,
      {
        nay: { dung: number; tong: number; bai: number; kho: number };
        truoc: { dung: number; tong: number; bai: number; kho: number };
      }
    > = {};
    for (const d of ds) {
      const mon = d.mon ?? 'other';
      theoMon[mon] ??= {
        nay: { dung: 0, tong: 0, bai: 0, kho: 0 },
        truoc: { dung: 0, tong: 0, bai: 0, kho: 0 },
      };
      const o = theoMon[mon][ky(d)];
      o.dung += Number(d.dung || 0);
      o.tong += Number(d.tong || 0);
      o.bai += 1;
      if (d.muc === 'hard') o.kho += 1;
    }
    const pct = (o: { dung: number; tong: number }) =>
      o.tong ? Math.round((o.dung / o.tong) * 100) : null;
    const mon = Object.entries(theoMon).map(([k, v]) => ({
      mon: k,
      nay: { dungPct: pct(v.nay), bai: v.nay.bai, kho: v.nay.kho },
      truoc: { dungPct: pct(v.truoc), bai: v.truoc.bai, kho: v.truoc.kho },
    }));

    const theoBai = new Map<
      number,
      { ten: string; dau: number; tot: number; lan: number }
    >();
    for (const d of ds) {
      const sc = Number(d.score);
      const b = theoBai.get(d.lessonId);
      if (!b)
        theoBai.set(d.lessonId, {
          ten: d.ten ?? `Bài #${d.lessonId}`,
          dau: sc,
          tot: sc,
          lan: 1,
        });
      else {
        b.tot = Math.max(b.tot, sc);
        b.lan += 1;
      }
    }
    const baiTienBo = [...theoBai.values()]
      .filter((b) => b.lan >= 2 && b.tot > b.dau)
      .sort((a, b) => b.tot - b.dau - (a.tot - a.dau))
      .slice(0, 5)
      .map((b) => ({
        ten: b.ten,
        dau: Math.round(b.dau),
        tot: Math.round(b.tot),
        lan: b.lan,
      }));

    const tt = await this.nhatKy.find({
      where: { childId, loai: 'tap-trung' },
      order: { createdAt: 'DESC' },
      take: 10,
    });
    const tb = (xs: NhatKyBe[]) =>
      xs.length
        ? Math.round(
            xs.reduce(
              (t, x) => t + Number((x.chiTiet as { giay?: number })?.giay ?? 0),
              0,
            ) /
              xs.length /
              6,
          ) / 10
        : null;
    const roi = (xs: NhatKyBe[]) =>
      xs.length
        ? Math.round(
            (xs.reduce(
              (t, x) =>
                t + Number((x.chiTiet as { roiMan?: number })?.roiMan ?? 0),
              0,
            ) /
              xs.length) *
              10,
          ) / 10
        : null;
    return {
      mon,
      baiTienBo,
      tapTrung: {
        phutNay: tb(tt.slice(0, 5)),
        phutTruoc: tb(tt.slice(5, 10)),
        roiNay: roi(tt.slice(0, 5)),
        roiTruoc: roi(tt.slice(5, 10)),
      },
    };
  }

  /* ── "Gửi cô": link kết quả công khai ─────────────────────────────────── */

  private khoaKy(): string {
    return `gui-co:${this.config.get<string>('JWT_SECRET') || 'supersecretkey'}`;
  }

  /**
   * Link kết quả ôn bài một ngày để phụ huynh gửi vào nhóm lớp (giáo viên hay nêu tên bé chưa làm bài).
   * Không lưu DB: token = base64url(childId.ngay.hetHan) + chữ ký HMAC. Hết hạn sau 7 ngày.
   * Trang công khai chỉ hiện TÊN GỌI + số liệu bài làm của ngày đó — không ảnh, không ngày sinh, không tài khoản.
   */
  taoLinkGuiCo(
    be: ChildProfile,
    ngay = ngayVN(),
  ): { token: string; hetHan: string } {
    const het = Date.now() + 7 * 86_400_000;
    const tho = Buffer.from(`${be.id}.${ngay}.${het}`).toString('base64url');
    const ky = createHmac('sha256', this.khoaKy())
      .update(tho)
      .digest('base64url')
      .slice(0, 22);
    return { token: `${tho}.${ky}`, hetHan: new Date(het).toISOString() };
  }

  async xemKetQuaCongKhai(token: string) {
    const [tho, ky] = String(token).split('.');
    const dung =
      tho && ky
        ? createHmac('sha256', this.khoaKy())
            .update(tho)
            .digest('base64url')
            .slice(0, 22)
        : '';
    if (
      !dung ||
      dung.length !== ky.length ||
      !timingSafeEqual(Buffer.from(dung), Buffer.from(ky))
    ) {
      throw new NotFoundException('Link không đúng hoặc đã hết hạn');
    }
    const [id, ngay, het] = Buffer.from(tho, 'base64url').toString().split('.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || Number(het) < Date.now())
      throw new NotFoundException('Link không đúng hoặc đã hết hạn');
    const be = await this.children.findOne({ where: { id: Number(id) } });
    if (!be) throw new NotFoundException('Link không đúng hoặc đã hết hạn');
    const [dau, cuoi] = khoangNgayVN(ngay);
    const bai = await this.attempts
      .createQueryBuilder('a')
      .leftJoin('lessons', 'l', 'l.id = a.lessonId')
      .leftJoin('courses', 'c', 'c.id = l.courseId')
      .select([
        'l.title AS ten',
        'c.title AS khoa',
        'a.correctCount AS dung',
        'a.totalQuestions AS tong',
        'a.timeSpentSec AS giay',
      ])
      .where(
        'a.childId = :id AND a.createdAt >= :dau AND a.createdAt < :cuoi',
        { id: be.id, dau, cuoi },
      )
      .orderBy('a.createdAt', 'ASC')
      .getRawMany<{
        ten: string | null;
        khoa: string | null;
        dung: number;
        tong: number;
        giay: number;
      }>();
    const doc = await this.nhatKy.find({
      where: { childId: be.id, ngay, loai: 'doc' },
    });
    return {
      ten: be.nickname || be.fullName.split(' ').slice(-1)[0],
      ngay,
      bai: bai.map((b) => ({
        ten: b.ten ?? 'Bài ôn',
        khoa: b.khoa ?? '',
        dung: Number(b.dung),
        tong: Number(b.tong),
        phut: Math.round(Number(b.giay || 0) / 60),
      })),
      doc: doc.map((d) => ({
        ten: (d.chiTiet as { ten?: string })?.ten ?? d.ma,
        diem: d.diem,
      })),
    };
  }

  /* ── Báo cáo tối ──────────────────────────────────────────────────────── */

  async lapBaoCao(be: ChildProfile, ngay = ngayVN()): Promise<BaoCaoToi> {
    const [dau, cuoi] = khoangNgayVN(ngay);
    const bai = await this.attempts
      .createQueryBuilder('a')
      .leftJoin('lessons', 'l', 'l.id = a.lessonId')
      .select([
        'a.id AS id',
        'a.lessonId AS lessonId',
        'a.score AS score',
        'a.correctCount AS dung',
        'a.totalQuestions AS tong',
        'a.timeSpentSec AS giay',
        'l.title AS ten',
      ])
      .where(
        'a.childId = :id AND a.createdAt >= :dau AND a.createdAt < :cuoi',
        { id: be.id, dau, cuoi },
      )
      .getRawMany<{
        id: number;
        lessonId: number;
        score: string;
        dung: number;
        tong: number;
        giay: number;
        ten: string | null;
      }>();

    const sai = bai.length
      ? await this.answers
          .createQueryBuilder('x')
          .leftJoin('quizzes', 'q', 'q.id = x.quizId')
          .select(['q.questionText AS cau'])
          .where('x.attemptId IN (:...ids) AND x.isCorrect = 0', {
            ids: bai.map((b) => b.id),
          })
          .limit(3)
          .getRawMany<{ cau: string | null }>()
      : [];

    const nk = await this.nhatKy.find({
      where: {
        childId: be.id,
        ngay,
        loai: In(['doc', 'choi-cung', 'tap-trung']),
      },
    });
    const doc = nk.filter((x) => x.loai === 'doc');
    const tongCau = bai.reduce((s, b) => s + Number(b.tong || 0), 0);
    const tongDung = bai.reduce((s, b) => s + Number(b.dung || 0), 0);
    // Nhiều bài làm cũ không ghi thời gian (timeSpentSec = 0) → ước ~20 giây/câu.
    const giay =
      bai.reduce(
        (s, b) => s + (Number(b.giay) || Number(b.tong || 0) * 20),
        0,
      ) +
      doc.reduce(
        (s, d) => s + Number((d.chiTiet as { giay?: number })?.giay || 0),
        0,
      );
    const theoBai = [...bai].sort((a, b) => Number(b.score) - Number(a.score));
    const yeu = theoBai.length > 1 ? theoBai[theoBai.length - 1] : undefined;

    return {
      ten: be.nickname || be.fullName,
      ngay,
      soBai: new Set(bai.map((b) => b.lessonId)).size,
      phut: Math.round(giay / 60),
      tongCau,
      tongDung,
      gioi:
        theoBai[0] && Number(theoBai[0].score) >= 80
          ? (theoBai[0].ten ?? undefined)
          : undefined,
      canOn: yeu && Number(yeu.score) < 80 ? (yeu.ten ?? undefined) : undefined,
      cauSai: sai
        .map((s) => (s.cau ?? '').replace(/<[^>]+>/g, '').trim())
        .filter(Boolean)
        .slice(0, 3),
      doc: doc.map((d) => ({
        ten: (d.chiTiet as { ten?: string })?.ten ?? d.ma,
        diem: d.diem,
      })),
      choiCung: nk.some((x) => x.loai === 'choi-cung' && x.diem < 3),
      tapTrung: (() => {
        const ds = nk.filter((x) => x.loai === 'tap-trung');
        if (!ds.length) return null;
        const ct = ds.map(
          (x) => x.chiTiet as { giay?: number; roiMan?: number },
        );
        return {
          phut: Math.round(ct.reduce((t, c) => t + (c.giay ?? 0), 0) / 60),
          roiMan: ct.reduce((t, c) => t + (c.roiMan ?? 0), 0),
          phien: ds.length,
        };
      })(),
    };
  }

  /** Gửi báo cáo tối (mail + thông báo trong app). Trả về đã gửi qua kênh nào. */
  async guiBaoCao(be: ChildProfile, ngay = ngayVN(), boQuaChan = false) {
    // Khoá theo (bé, ngày): chèn trước, trùng khoá = máy khác/lần khác đã gửi.
    if (!boQuaChan) {
      try {
        await this.nhatKy.insert({
          childId: be.id,
          loai: 'bao-cao-toi',
          ngay,
          ma: '',
          diem: 0,
        });
      } catch {
        return { mail: false, app: false, daGui: true };
      }
    }
    const bc = await this.lapBaoCao(be, ngay);
    const web = (
      this.config.get<string>('FRONTEND_URL') || 'https://behayhoc.com'
    ).replace(/\/$/, '');
    const thu = thuBaoCaoToi(bc, web);
    await this.notifications.create({
      userId: be.userId,
      childId: be.id,
      type: 'report',
      title: thu.subject,
      body: thu.tomTat,
      data: { href: duongBaoCaoToi(be.id, ngay), ngay },
    });
    const nguoi = await this.users.findOne({ where: { id: be.userId } });
    const mail = nguoi?.email
      ? await this.mail.send({
          to: nguoi.email,
          subject: thu.subject,
          html: thu.html,
          text: thu.text,
        })
      : false;
    const day = await this.day.guiChoNguoi(be.userId, {
      title: thu.subject,
      body: thu.tomTat.slice(0, 180),
      url: duongBaoCaoToi(be.id, ngay),
    });
    return { mail, app: true, day, daGui: false };
  }

  /** Bố mẹ bấm "Gửi thử": tối đa 1 lần / 10 phút / bé để không thành công cụ spam thư. */
  async guiThu(be: ChildProfile) {
    const truoc = this.lanGuiThu.get(be.id) ?? 0;
    if (Date.now() - truoc < 10 * 60_000)
      throw new BadRequestException('Vừa gửi rồi, 10 phút nữa thử lại nhé');
    this.lanGuiThu.set(be.id, Date.now());
    return this.guiBaoCao(be, ngayVN(), true);
  }

  /**
   * Hẹn giờ gửi báo cáo tối. TẮT mặc định — API chạy trên máy dev cũng nối DB thật,
   * bật nhầm là gửi thư cho phụ huynh thật. Chỉ máy chủ chính đặt BAO_CAO_TOI_BAT=true.
   */
  onModuleInit() {
    if (this.config.get<string>('BAO_CAO_TOI_BAT') !== 'true') return;
    this.hen = setInterval(() => {
      void this.quetGuiBaoCao().catch((e) => this.log.error(e));
      void this.quetNhacNghi().catch((e) => this.log.error(e));
      void this.quetBaoCaoTuan().catch((e) => this.log.error(e));
    }, 5 * 60_000);
    this.log.log(
      'Đã bật hẹn giờ thư cho bố mẹ: báo cáo tối 20:30, nhắc nghỉ 18:30, báo cáo tuần tối Chủ nhật.',
    );
  }

  onModuleDestroy() {
    if (this.hen) clearInterval(this.hen);
  }

  /** Bé có học hôm nay và bố mẹ không tắt báo cáo → gửi một lần trong khung 20:30–22:30. */
  async quetGuiBaoCao() {
    const gio = gioVN();
    if (gio < GIO_GUI || gio >= GIO_HET) return 0;
    const ngay = ngayVN();
    if (thuCuaNgay(ngay) === 0) return 0; // Chủ nhật: báo cáo tuần thay cho báo cáo tối
    const [dau, cuoi] = khoangNgayVN(ngay);
    const coHoc = await this.attempts
      .createQueryBuilder('a')
      .select('DISTINCT a.childId', 'childId')
      .where({ createdAt: Between(dau, cuoi) })
      .getRawMany<{ childId: number }>();
    const ids = coHoc.map((x) => Number(x.childId));
    if (!ids.length) return 0;
    const [tat, daGui] = await Promise.all([
      this.caiDat.find({
        where: { childId: In(ids), baoCaoToi: false },
        select: ['childId'],
      }),
      this.nhatKy.find({
        where: { childId: In(ids), loai: 'bao-cao-toi', ngay },
        select: ['childId'],
      }),
    ]);
    const bo = new Set([...tat, ...daGui].map((x) => Number(x.childId)));
    const can = ids.filter((id) => !bo.has(id));
    let n = 0;
    for (const be of await this.children.find({ where: { id: In(can) } })) {
      const kq = await this.guiBaoCao(be, ngay);
      if (!kq.daGui) n++;
    }
    if (n) this.log.log(`Đã gửi ${n} báo cáo tối.`);
    return n;
  }

  /* ── Nhắc khi bé nghỉ + báo cáo tuần ─────────────────────────────────── */

  /** Chiếm khoá (bé, loại, ngày, mã) trong nhật ký; false = đã gửi rồi (máy khác / lần quét trước). */
  private async chiemKhoa(
    childId: number,
    loai: NhatKyBe['loai'],
    ngay: string,
    ma = '',
  ) {
    try {
      await this.nhatKy.insert({ childId, loai, ngay, ma, diem: 0 });
      return true;
    } catch {
      return false;
    }
  }

  private web() {
    return (
      this.config.get<string>('FRONTEND_URL') || 'https://behayhoc.com'
    ).replace(/\/$/, '');
  }

  /** Gửi một thư cho bố mẹ của bé qua cả ba kênh: thông báo trong app, email, đẩy. */
  private async guiChoBoMe(be: ChildProfile, thu: Thu, href: string) {
    await this.notifications.create({
      userId: be.userId,
      childId: be.id,
      type: 'report',
      title: thu.subject,
      body: thu.tomTat,
      data: { href },
    });
    const nguoi = await this.users.findOne({ where: { id: be.userId } });
    const mail = nguoi?.email
      ? await this.mail.send({
          to: nguoi.email,
          subject: thu.subject,
          html: thu.html,
          text: thu.text,
        })
      : false;
    const day = await this.day.guiChoNguoi(be.userId, {
      title: thu.subject,
      body: thu.tomTat.slice(0, 180),
      url: href,
    });
    return { mail, day };
  }

  /** Bố mẹ đã tắt "Báo cáo tối" thì cũng không nhận nhắc nghỉ / báo cáo tuần. */
  private async boTat(ids: number[]) {
    if (!ids.length) return new Set<number>();
    const tat = await this.caiDat.find({
      where: { childId: In(ids), baoCaoToi: false },
      select: ['childId'],
    });
    return new Set(tat.map((x) => Number(x.childId)));
  }

  /**
   * Bé cần nhắc hôm nay: ngày hoạt động cuối cách đúng 3 hoặc 7 ngày, hoặc tạo hồ sơ 2 ngày trước mà chưa học.
   * Ngày hoạt động lấy từ hoat_dong_ngay (mọi lượt học/chơi có gửi về máy chủ) và lần ví sao đổi gần nhất.
   */
  async beCanNhac(homNay = ngayVN()) {
    const moc = MOC_NGHI.map((n) => congNgay(homNay, -n));
    const nghi = await this.attempts.query<{ cid: string; cuoi: string }[]>(
      `SELECT refId AS cid, DATE_FORMAT(MAX(ngay), '%Y-%m-%d') AS cuoi FROM hoat_dong_ngay
       WHERE loai = 'be' GROUP BY refId HAVING MAX(ngay) IN (${moc.map(() => '?').join(',')})`,
      moc,
    );
    const [dau, cuoi] = khoangNgayVN(congNgay(homNay, -2));
    const moi = await this.attempts.query<{ cid: string }[]>(
      `SELECT c.id AS cid FROM children_profiles c
       WHERE c.createdAt >= ? AND c.createdAt < ?
         AND NOT EXISTS (SELECT 1 FROM hoat_dong_ngay h WHERE h.loai = 'be' AND h.refId = c.id)`,
      [dau, cuoi],
    );
    const ds = new Map<number, number>();
    for (const r of nghi)
      ds.set(
        Number(r.cid),
        Math.round(
          (Date.parse(`${homNay}T00:00:00Z`) -
            Date.parse(`${String(r.cuoi).slice(0, 10)}T00:00:00Z`)) /
            86_400_000,
        ),
      );
    for (const r of moi) ds.set(Number(r.cid), 0);
    // Trò chơi / Triệu phú chỉ đồng bộ ví sao (không qua hoat_dong_ngay): ví đổi sau mốc nghỉ = bé vẫn chơi.
    const vi = ds.size
      ? await this.vi.find({
          where: { childId: In([...ds.keys()]) },
          select: ['childId', 'earned', 'updatedAt'],
        })
      : [];
    const saoCua = new Map<number, number>();
    for (const v of vi) {
      const id = Number(v.childId);
      saoCua.set(id, Number(v.earned) || 0);
      const soNgay = ds.get(id)!;
      if (
        v.updatedAt &&
        ngayVN(v.updatedAt) > congNgay(homNay, -Math.max(1, soNgay))
      )
        ds.delete(id);
    }
    return [...ds].map(([childId, soNgay]) => ({
      childId,
      soNgay,
      saoDaKiem: saoCua.get(childId) ?? 0,
    }));
  }

  async quetNhacNghi() {
    const gio = gioVN();
    if (gio < GIO_NHAC || gio >= GIO_NHAC_HET) return 0;
    const homNay = ngayVN();
    const can = await this.beCanNhac(homNay);
    const tat = await this.boTat(can.map((x) => x.childId));
    let n = 0;
    for (const c of can) {
      if (tat.has(c.childId)) continue;
      if (
        !(await this.chiemKhoa(
          c.childId,
          'nhac-nghi',
          homNay,
          String(c.soNgay),
        ))
      )
        continue;
      const be = await this.children.findOne({ where: { id: c.childId } });
      if (!be) continue;
      const [bai] = await this.attempts
        .createQueryBuilder('a')
        .leftJoin('lessons', 'l', 'l.id = a.lessonId')
        .select('l.title', 'ten')
        .where('a.childId = :id', { id: be.id })
        .orderBy('a.createdAt', 'DESC')
        .limit(1)
        .getRawMany<{ ten: string | null }>();
      const thu = thuNhacNghi(
        {
          ten: be.nickname || be.fullName,
          soNgay: c.soNgay,
          saoDaKiem: c.saoDaKiem,
          baiCuoi: bai?.ten ?? null,
        },
        this.web(),
      );
      await this.guiChoBoMe(be, thu, '/hoc-hom-nay');
      n++;
    }
    if (n) this.log.log(`Đã gửi ${n} thư nhắc bé nghỉ học.`);
    return n;
  }

  /** Số liệu 7 ngày kết thúc ở `ngayCuoi` (tính cả ngày đó). */
  async lapBaoCaoTuan(
    be: ChildProfile,
    ngayCuoi = ngayVN(),
  ): Promise<BaoCaoTuan> {
    const ngay = Array.from({ length: 7 }, (_, i) => congNgay(ngayCuoi, i - 6));
    const [dau] = khoangNgayVN(ngay[0]);
    const [, cuoi] = khoangNgayVN(ngayCuoi);
    const [hd, bai, vi, de] = await Promise.all([
      this.attempts.query<{ ngay: string }[]>(
        `SELECT DATE_FORMAT(ngay, '%Y-%m-%d') AS ngay FROM hoat_dong_ngay WHERE loai = 'be' AND refId = ? AND ngay BETWEEN ? AND ?`,
        [be.id, ngay[0], ngayCuoi],
      ),
      this.attempts
        .createQueryBuilder('a')
        .leftJoin('lessons', 'l', 'l.id = a.lessonId')
        .select([
          'a.lessonId AS lessonId',
          'a.score AS score',
          'a.correctCount AS dung',
          'a.totalQuestions AS tong',
          'a.timeSpentSec AS giay',
          'l.title AS ten',
        ])
        .where(
          'a.childId = :id AND a.createdAt >= :dau AND a.createdAt < :cuoi',
          {
            id: be.id,
            dau,
            cuoi,
          },
        )
        .getRawMany<{
          lessonId: number;
          score: string;
          dung: number;
          tong: number;
          giay: number;
          ten: string | null;
        }>(),
      this.vi.findOne({ where: { childId: be.id } }),
      // Đề thi lưu riêng ở thi_lam_bai (bảng tạo khi có lượt nộp đầu tiên — chưa có thì coi như 0).
      this.attempts
        .query<{ so: string; diem: string | null; max: string | null }[]>(
          `SELECT COUNT(*) AS so, SUM(diem) AS diem, SUM(max) AS max FROM thi_lam_bai
           WHERE childId = ? AND createdAt >= ? AND createdAt < ?`,
          [be.id, dau, cuoi],
        )
        .catch(() => [{ so: '0', diem: null, max: null }]),
    ]);
    const tongCau = bai.reduce((s, b) => s + Number(b.tong || 0), 0);
    const tongDung = bai.reduce((s, b) => s + Number(b.dung || 0), 0);
    const giay = bai.reduce(
      (s, b) => s + (Number(b.giay) || Number(b.tong || 0) * 20),
      0,
    );
    // Điểm cao nhất của mỗi bài trong tuần → bài giỏi nhất / bài cần ôn.
    const theoBai = new Map<number, { ten: string | null; diem: number }>();
    for (const b of bai) {
      const cu = theoBai.get(b.lessonId);
      if (!cu || Number(b.score) > cu.diem)
        theoBai.set(b.lessonId, { ten: b.ten, diem: Number(b.score) });
    }
    const xep = [...theoBai.values()].sort((a, b) => b.diem - a.diem);
    const ngayHoc = new Set(hd.map((h) => String(h.ngay).slice(0, 10)));
    return {
      ten: be.nickname || be.fullName,
      ngay,
      ngayHoc: ngay.filter((n) => ngayHoc.has(n)),
      soBai: theoBai.size,
      phut: Math.round(giay / 60),
      tongCau,
      tongDung,
      saoDaKiem: Number(vi?.earned) || 0,
      soDe: Number(de[0]?.so) || 0,
      diemDe:
        Number(de[0]?.max) > 0
          ? Math.round((Number(de[0].diem) / Number(de[0].max)) * 10)
          : null,
      gioi: xep[0] && xep[0].diem >= 80 ? xep[0].ten : null,
      canOn:
        xep.length > 1 && xep[xep.length - 1].diem < 80
          ? xep[xep.length - 1].ten
          : null,
    };
  }

  /** Tối Chủ nhật (khung giờ báo cáo tối): gửi báo cáo tuần cho bé có hoạt động trong 7 ngày qua. */
  async quetBaoCaoTuan() {
    const gio = gioVN();
    const ngay = ngayVN();
    if (thuCuaNgay(ngay) !== 0 || gio < GIO_GUI || gio >= GIO_HET) return 0;
    const rows = await this.attempts.query<{ cid: string }[]>(
      `SELECT DISTINCT refId AS cid FROM hoat_dong_ngay WHERE loai = 'be' AND ngay BETWEEN ? AND ?`,
      [congNgay(ngay, -6), ngay],
    );
    const ids = rows.map((r) => Number(r.cid));
    const tat = await this.boTat(ids);
    let n = 0;
    for (const id of ids) {
      if (tat.has(id) || !(await this.chiemKhoa(id, 'bao-cao-tuan', ngay)))
        continue;
      const be = await this.children.findOne({ where: { id } });
      if (!be) continue;
      const bc = await this.lapBaoCaoTuan(be, ngay);
      await this.guiChoBoMe(be, thuBaoCaoTuan(bc, this.web()), '/gia-dinh');
      n++;
    }
    if (n) this.log.log(`Đã gửi ${n} báo cáo tuần.`);
    return n;
  }

  /* ── Dữ liệu của bé ───────────────────────────────────────────────────── */

  async xuatDuLieu(be: ChildProfile) {
    const [vi, caiDat, nhatKy, baiLam] = await Promise.all([
      this.docVi(be.id),
      this.caiDat.findOne({ where: { childId: be.id } }),
      this.nhatKy.find({
        where: { childId: be.id },
        order: { createdAt: 'DESC' },
      }),
      this.attempts.find({
        where: { childId: be.id },
        order: { createdAt: 'DESC' },
        take: 5000,
      }),
    ]);
    // Chỉ cột của hồ sơ — không kèm quan hệ (tài khoản bố mẹ, tiến độ, phần thưởng).
    const hoSo = {
      id: be.id,
      fullName: be.fullName,
      nickname: be.nickname,
      gender: be.gender,
      birthDate: be.birthDate,
      currentLevel: be.currentLevel,
      interests: be.interests,
      prefsJson: be.prefsJson,
      placementJson: be.placementJson,
    };
    return {
      xuatLuc: new Date().toISOString(),
      hoSo,
      vi,
      caiDat,
      nhatKy,
      baiLam,
    };
  }

  /** Xoá hẳn bé và mọi dữ liệu học. Bảng cũ có khoá ngoại CASCADE theo childId. */
  async xoaDuLieu(be: ChildProfile) {
    await Promise.all([
      this.vi.delete({ childId: be.id }),
      this.caiDat.delete({ childId: be.id }),
      this.nhatKy.delete({ childId: be.id }),
    ]);
    await this.children.delete({ id: be.id });
    return { ok: true };
  }
}
