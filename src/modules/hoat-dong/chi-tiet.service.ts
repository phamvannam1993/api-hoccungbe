import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { congNgay, mocNgay } from './hoat-dong.service';

/* Admin xem MỘT nhà / MỘT bé: thông tin, các bé, đơn hàng, nhật ký, lịch học 8 tuần,
 * kết quả theo môn, dạng bài còn sai, các lượt làm bài gần đây.
 *
 * Nguồn: hoat_dong_ngay (ngày có học), quiz_attempts (bài học — ghi đè khi làm lại),
 * thi_lam_bai (đề thi web — mỗi lần nộp một dòng), iq_orders, learning_streaks, child_badges.
 * Giờ trong DB là UTC; trả ISO có Z để trình duyệt tự đổi. */

type Dong = Record<string, unknown>;
/** Giá trị từ DB → chuỗi (số giữ nguyên, kiểu khác thành rỗng). */
const chu = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';

const so = (v: unknown) => Number(v ?? 0) || 0;
const ISO = (cot: string) => `DATE_FORMAT(${cot}, '%Y-%m-%dT%H:%i:%sZ')`;
const NGAY_VN = (cot: string) => `DATE(${cot} + INTERVAL 7 HOUR)`;
const chuoiNgay = (v: unknown): string | null => {
  if (v == null) return null;
  if (v instanceof Date) {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}`;
  }
  return typeof v === 'string' ? v.slice(0, 10) : null;
};
const json = <T>(v: unknown, mac: T): T => {
  if (v == null) return mac;
  if (typeof v === 'string') {
    try {
      return JSON.parse(v) as T;
    } catch {
      return mac;
    }
  }
  return v as T;
};

export const TEN_MON: Record<string, string> = {
  toan: 'Toán',
  math: 'Toán',
  'tieng-viet': 'Tiếng Việt',
  language: 'Tiếng Việt',
  'tieng-anh': 'Tiếng Anh',
  english: 'Tiếng Anh',
  logic: 'Tư duy',
  emotion: 'Cảm xúc',
  creative: 'Sáng tạo',
};
const tenMon = (m: unknown) => TEN_MON[chu(m)] ?? 'Khác';

type BaiCham = { dung: number; tong: number };
/** "Bài 2, Bài 5" — các bài còn ô sai trong một lượt làm đề. */
export function baiSai(theoBai: BaiCham[]): string[] {
  return theoBai
    .map((b, i) => (b.tong > 0 && b.dung < b.tong ? `Bài ${i + 1}` : ''))
    .filter(Boolean);
}

/** Ô đầu tiên của lịch 8 tuần: thứ Hai của tuần cách tuần này 7 tuần. */
export function dauLich(homNay: string): string {
  const thu = (new Date(`${homNay}T00:00:00Z`).getUTCDay() + 6) % 7; // T2 = 0
  return congNgay(homNay, -thu - 49);
}

@Injectable()
export class ChiTietService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private q(sql: string, tham: unknown[] = []): Promise<Dong[]> {
    return this.db.query<Dong[]>(sql, tham);
  }
  /** Bảng thi_lam_bai có thể chưa có (API cũ) → coi như rỗng. */
  private qThi(sql: string, tham: unknown[] = []): Promise<Dong[]> {
    return this.q(sql, tham).catch(() => []);
  }

  async phuHuynh(id: number) {
    const [u] = await this.q(
      `SELECT id, fullName, email, phone, role, status,
              ${ISO('createdAt')} AS createdAt, ${ISO('lastLoginAt')} AS lastLoginAt
       FROM users WHERE id = ?`,
      [id],
    );
    if (!u) throw new NotFoundException('Không tìm thấy tài khoản');
    const { tu7 } = mocNgay();

    const be = await this.q(
      `SELECT c.id, c.fullName, c.nickname, c.currentLevel, c.age, c.gender, c.learningGoal,
              ${ISO('c.createdAt')} AS createdAt,
              (SELECT COUNT(*) FROM hoat_dong_ngay h WHERE h.loai = 'be' AND h.refId = c.id AND h.ngay >= ?) AS ngay7,
              (SELECT MAX(h.ngay) FROM hoat_dong_ngay h WHERE h.loai = 'be' AND h.refId = c.id) AS ngayCuoi,
              (SELECT s.currentStreak FROM learning_streaks s WHERE s.childId = c.id LIMIT 1) AS chuoi,
              (SELECT COUNT(*) FROM quiz_attempts a WHERE a.childId = c.id) AS soBai,
              (SELECT AVG(a.score) FROM quiz_attempts a WHERE a.childId = c.id) AS tbBai
       FROM children_profiles c WHERE c.userId = ? ORDER BY c.id`,
      [tu7, id],
    );
    const ids = be.map((b) => so(b.id));
    const thi = ids.length
      ? await this.qThi(
          `SELECT childId, COUNT(*) AS soDe, SUM(diem) AS diem, SUM(max) AS max
           FROM thi_lam_bai WHERE childId IN (${ids.join(',')}) GROUP BY childId`,
        )
      : [];
    const mThi = new Map(thi.map((r) => [so(r.childId), r]));
    const ganNhat = await Promise.all(ids.map((cid) => this.ganDay(cid, 1)));

    const cacBe = be.map((b, i) => {
      const t = mThi.get(so(b.id));
      const soDe = so(t?.soDe);
      // Điểm trung bình thang 10: ưu tiên đề thi (đúng thang điểm của trường), không có thì lấy bài học.
      const diemTB =
        soDe && so(t?.max) > 0
          ? (so(t?.diem) / so(t?.max)) * 10
          : so(b.soBai)
            ? so(b.tbBai) / 10
            : null;
      return {
        id: so(b.id),
        fullName: b.fullName,
        nickname: b.nickname ?? null,
        lop: b.currentLevel ?? null,
        age: b.age == null ? null : so(b.age),
        gender: b.gender ?? null,
        mucTieu: b.learningGoal ?? null,
        createdAt: b.createdAt,
        ngay7: so(b.ngay7),
        ngayCuoi: chuoiNgay(b.ngayCuoi),
        chuoi: so(b.chuoi),
        soDe,
        soBai: so(b.soBai),
        diemTB: diemTB == null ? null : Math.round(diemTB * 10) / 10,
        ganNhat: ganNhat[i][0] ?? null,
      };
    });

    const donHang = (
      await this.q(
        `SELECT id, code, title, amount, status, ${ISO('createdAt')} AS createdAt,
                ${ISO('paidAt')} AS paidAt, ${ISO('expiresAt')} AS expiresAt, ${ISO('reviewedAt')} AS reviewedAt
         FROM iq_orders WHERE userId = ? ORDER BY id DESC LIMIT 50`,
        [id],
      ).catch(() => [] as Dong[])
    ).map((r) => ({
      id: so(r.id),
      code: r.code,
      title: r.title,
      amount: so(r.amount),
      status: r.status,
      createdAt: r.createdAt,
      paidAt: r.paidAt ?? null,
      expiresAt: r.expiresAt ?? null,
      reviewedAt: r.reviewedAt ?? null,
    }));

    // Nhật ký: gộp các mốc có sẵn, mới nhất trước.
    type Moc = { luc: string; loai: string; tieuDe: string; chiTiet?: string };
    const nk: Moc[] = [];
    if (u.createdAt)
      nk.push({
        luc: chu(u.createdAt),
        loai: 'tai-khoan',
        tieuDe: 'Đăng ký tài khoản',
      });
    if (u.lastLoginAt)
      nk.push({
        luc: chu(u.lastLoginAt),
        loai: 'dang-nhap',
        tieuDe: 'Đăng nhập gần nhất',
      });
    for (const b of cacBe)
      if (b.createdAt)
        nk.push({
          luc: chu(b.createdAt),
          loai: 'be',
          tieuDe: `Tạo hồ sơ bé ${chu(b.nickname) || chu(b.fullName)}`,
        });
    for (const d of donHang) {
      nk.push({
        luc: chu(d.createdAt),
        loai: 'don',
        tieuDe: `Đặt ${chu(d.title)}`,
        chiTiet: `${d.amount.toLocaleString('vi-VN')}đ · mã ${chu(d.code)}`,
      });
      if (d.status !== 'pending' && d.reviewedAt)
        nk.push({
          luc: chu(d.reviewedAt),
          loai: 'don',
          tieuDe: `${d.status === 'approved' ? 'Duyệt' : 'Từ chối'} đơn ${chu(d.code)}`,
        });
    }
    const tenBe = new Map(
      cacBe.map((b) => [b.id, chu(b.nickname) || chu(b.fullName)]),
    );
    for (const cid of ids)
      for (const l of await this.ganDay(cid, 6))
        nk.push({
          luc: l.luc,
          loai: 'hoc',
          tieuDe: `${tenBe.get(cid) ?? ''} ${l.loai === 'de' ? 'làm' : 'học'} ${l.tieuDe}`,
          chiTiet: l.diem,
        });
    nk.sort((a, b) => (a.luc < b.luc ? 1 : -1));

    return {
      taiKhoan: {
        id: so(u.id),
        fullName: u.fullName,
        email: u.email,
        phone: u.phone ?? null,
        role: u.role,
        status: u.status,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt ?? null,
      },
      cacBe,
      donHang,
      nhatKy: nk.slice(0, 20),
    };
  }

  /** Lượt học gần đây của một bé: đề thi (thi_lam_bai) + bài học (quiz_attempts), mới nhất trước. */
  async ganDay(childId: number, gioiHan = 20) {
    const [de, bai] = await Promise.all([
      this.qThi(
        `SELECT id, tieuDe, duongDan, mon, diem, max, thoiGianGiay, theoBai, ${ISO('createdAt')} AS luc
         FROM thi_lam_bai WHERE childId = ? ORDER BY createdAt DESC LIMIT ${gioiHan}`,
        [childId],
      ),
      this.q(
        `SELECT a.id, l.title AS tieuDe, c.courseType AS mon, a.score, a.correctCount, a.totalQuestions,
                a.timeSpentSec, a.exerciseNumber, ${ISO('COALESCE(a.completedAt, a.updatedAt)')} AS luc
         FROM quiz_attempts a
         LEFT JOIN lessons l ON l.id = a.lessonId
         LEFT JOIN courses c ON c.id = l.courseId
         WHERE a.childId = ? ORDER BY COALESCE(a.completedAt, a.updatedAt) DESC LIMIT ${gioiHan}`,
        [childId],
      ),
    ]);
    const viec = [
      ...de.map((r) => ({
        loai: 'de' as const,
        id: so(r.id),
        luc: chu(r.luc),
        tieuDe: chu(r.tieuDe),
        duongDan: (r.duongDan as string) ?? null,
        mon: tenMon(r.mon),
        diem: `${trinhBay(so(r.diem))} / ${trinhBay(so(r.max))}`,
        phanTram:
          so(r.max) > 0 ? Math.round((so(r.diem) / so(r.max)) * 100) : null,
        giay: r.thoiGianGiay == null ? null : so(r.thoiGianGiay),
        sai: baiSai(json<BaiCham[]>(r.theoBai, [])),
      })),
      ...bai.map((r) => ({
        loai: 'bai' as const,
        id: so(r.id),
        luc: chu(r.luc),
        tieuDe: `${chu(r.tieuDe) || 'Bài học'}${so(r.exerciseNumber) > 1 ? ` · bài tập ${so(r.exerciseNumber)}` : ''}`,
        duongDan: null,
        mon: tenMon(r.mon),
        diem: `${so(r.correctCount)}/${so(r.totalQuestions)} câu`,
        phanTram: Math.round(so(r.score)),
        giay: r.timeSpentSec == null ? null : so(r.timeSpentSec),
        sai: [] as string[],
      })),
    ];
    viec.sort((a, b) => (a.luc < b.luc ? 1 : -1));
    return viec.slice(0, gioiHan);
  }

  async be(id: number) {
    const [b] = await this.q(
      `SELECT c.id, c.userId, c.fullName, c.nickname, c.currentLevel, c.age, c.gender, c.birthDate,
              c.learningGoal, ${ISO('c.createdAt')} AS createdAt,
              u.fullName AS phTen, u.email AS phEmail
       FROM children_profiles c LEFT JOIN users u ON u.id = c.userId WHERE c.id = ?`,
      [id],
    );
    if (!b) throw new NotFoundException('Không tìm thấy hồ sơ bé');
    const { homNay, tu7, tu30 } = mocNgay();
    const dau = dauLich(homNay);
    const dauTuan = congNgay(dau, 49);
    const dauTuanTruoc = congNgay(dau, 42);

    const [lich, [streak], [huy], [bd], deThi, baiHoc, ganDay, [demLuot]] =
      await Promise.all([
        this.q(
          `SELECT ngay, soLan FROM hoat_dong_ngay WHERE loai = 'be' AND refId = ? AND ngay >= ?`,
          [id, dau],
        ),
        this.q(
          `SELECT currentStreak, longestStreak FROM learning_streaks WHERE childId = ? LIMIT 1`,
          [id],
        ),
        this.q(
          `SELECT COUNT(*) AS n,
                  (SELECT b.name FROM child_badges cb JOIN badges b ON b.id = cb.badgeId
                   WHERE cb.childId = ? ORDER BY cb.earnedAt DESC LIMIT 1) AS moi
           FROM child_badges WHERE childId = ?`,
          [id, id],
        ).catch(() =>
          this.q(`SELECT COUNT(*) AS n FROM child_badges WHERE childId = ?`, [
            id,
          ]),
        ),
        this.q(
          `SELECT MIN(ngay) AS ngay FROM hoat_dong_ngay WHERE loai = 'be' AND refId = ?`,
          [id],
        ),
        this.qThi(
          `SELECT mon, diem, max, theoBai, thoiGianGiay, ${NGAY_VN('createdAt')} AS ngay
           FROM thi_lam_bai WHERE childId = ? AND ${NGAY_VN('createdAt')} >= ?`,
          [id, congNgay(homNay, -59)],
        ),
        this.q(
          `SELECT c.courseType AS mon, a.score, a.timeSpentSec,
                  ${NGAY_VN('COALESCE(a.completedAt, a.updatedAt)')} AS ngay
           FROM quiz_attempts a LEFT JOIN lessons l ON l.id = a.lessonId LEFT JOIN courses c ON c.id = l.courseId
           WHERE a.childId = ? AND ${NGAY_VN('COALESCE(a.completedAt, a.updatedAt)')} >= ?`,
          [id, congNgay(homNay, -59)],
        ),
        this.ganDay(id, 15),
        Promise.all([
          this.q(`SELECT COUNT(*) AS n FROM quiz_attempts WHERE childId = ?`, [
            id,
          ]),
          this.qThi(`SELECT COUNT(*) AS n FROM thi_lam_bai WHERE childId = ?`, [
            id,
          ]),
        ]).then(([a, t]) => [{ n: so(a[0]?.n) + so(t[0]?.n) }]),
      ]);

    const trong = (ngay: unknown, tu: string, den = homNay) => {
      const n = chuoiNgay(ngay);
      return !!n && n >= tu && n <= den;
    };
    const giay = (r: Dong) => so(r.thoiGianGiay ?? r.timeSpentSec);
    const tat = [...deThi, ...baiHoc];
    const tongGiay = (tu: string, den: string) =>
      tat
        .filter((r) => trong(r.ngay, tu, den))
        .reduce((s, r) => s + giay(r), 0);
    const de30 = deThi.filter((r) => trong(r.ngay, tu30));
    const bai30 = baiHoc.filter((r) => trong(r.ngay, tu30));
    const diem30 = [
      ...de30.map((r) => (so(r.max) > 0 ? (so(r.diem) / so(r.max)) * 10 : 0)),
      ...bai30.map((r) => so(r.score) / 10),
    ];

    // Theo môn (30 ngày): số lượt và tỉ lệ đúng trung bình.
    const mon = new Map<string, { luot: number; tong: number }>();
    for (const r of de30) {
      const m = mon.get(tenMon(r.mon)) ?? { luot: 0, tong: 0 };
      m.luot++;
      m.tong += so(r.max) > 0 ? (so(r.diem) / so(r.max)) * 100 : 0;
      mon.set(tenMon(r.mon), m);
    }
    for (const r of bai30) {
      const m = mon.get(tenMon(r.mon)) ?? { luot: 0, tong: 0 };
      m.luot++;
      m.tong += so(r.score);
      mon.set(tenMon(r.mon), m);
    }

    // Dạng còn yếu: gộp theo môn + số bài trong đề (30 ngày), tỉ lệ ô đúng thấp nhất.
    const dang = new Map<
      string,
      { dung: number; tong: number; luot: number }
    >();
    for (const r of de30)
      json<BaiCham[]>(r.theoBai, []).forEach((x, i) => {
        if (!x.tong) return;
        const k = `${tenMon(r.mon)} · Bài ${i + 1}`;
        const v = dang.get(k) ?? { dung: 0, tong: 0, luot: 0 };
        v.dung += x.dung;
        v.tong += x.tong;
        v.luot++;
        dang.set(k, v);
      });

    const mLich = new Map(lich.map((r) => [chuoiNgay(r.ngay)!, so(r.soLan)]));
    return {
      be: {
        id: so(b.id),
        fullName: b.fullName,
        nickname: b.nickname ?? null,
        lop: b.currentLevel ?? null,
        age: b.age == null ? null : so(b.age),
        gender: b.gender ?? null,
        mucTieu: b.learningGoal ?? null,
        createdAt: b.createdAt,
        batDauHoc: chuoiNgay(bd?.ngay),
        phuHuynh: b.userId
          ? {
              id: so(b.userId),
              fullName: b.phTen ?? null,
              email: b.phEmail ?? null,
            }
          : null,
      },
      kpi: {
        giayTuanNay: tongGiay(dauTuan, homNay),
        giayTuanTruoc: tongGiay(dauTuanTruoc, congNgay(dauTuan, -1)),
        luot7: tat.filter((r) => trong(r.ngay, tu7)).length,
        de7: deThi.filter((r) => trong(r.ngay, tu7)).length,
        bai7: baiHoc.filter((r) => trong(r.ngay, tu7)).length,
        diemTB30: diem30.length
          ? Math.round(
              (diem30.reduce((s, x) => s + x, 0) / diem30.length) * 10,
            ) / 10
          : null,
        chuoi: so(streak?.currentStreak),
        chuoiDaiNhat: so(streak?.longestStreak),
        huyHieu: so(huy?.n),
        huyHieuMoi: (huy?.moi as string) ?? null,
        tongLuot: so(demLuot?.n),
      },
      lich: Array.from({ length: 56 }, (_, i) => {
        const ngay = congNgay(dau, i);
        return { ngay, soLan: ngay > homNay ? null : (mLich.get(ngay) ?? 0) };
      }),
      theoMon: [...mon.entries()]
        .map(([ten, v]) => ({
          mon: ten,
          luot: v.luot,
          phanTram: Math.round(v.tong / v.luot),
        }))
        .sort((a, b) => b.luot - a.luot),
      dangYeu: [...dang.entries()]
        .filter(([, v]) => v.tong >= 3 && v.dung / v.tong < 0.8)
        .map(([ten, v]) => ({
          ten,
          phanTram: Math.round((v.dung / v.tong) * 100),
          luot: v.luot,
        }))
        .sort((a, b) => a.phanTram - b.phanTram)
        .slice(0, 4),
      ganDay,
    };
  }
}

/** 7.5 → "7,5"; 9 → "9". */
function trinhBay(n: number) {
  return (Math.round(n * 100) / 100).toLocaleString('vi-VN');
}
