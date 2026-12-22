import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ngayVN } from '../gia-dinh/gio-vn';

/* Theo dõi ai ĐANG DÙNG: mỗi ngày (giờ VN) một dòng cho mỗi bé / mỗi tài khoản có hoạt động.
 *
 * Vì sao cần bảng riêng: `quiz_attempts` ghi đè theo bé + bài + bài tập (làm lại thì đè), còn
 * `users.lastLoginAt` chỉ giữ lần đăng nhập cuối và token sống lâu nên phụ huynh có thể dùng
 * nhiều tuần mà không đăng nhập lại. Không bảng nào trả lời được "hôm qua có bao nhiêu bé học".
 *
 * Quy ước giờ: `ngay` là ngày VN tính ở Node; `lanCuoi` luôn là UTC (UTC_TIMESTAMP()).
 * Lúc tạo bảng, điền lùi từ dữ liệu cũ (coi giờ trong DB là UTC như RDS mặc định) với
 * uocTinh = 1 — chỉ là ước tính vì dữ liệu cũ bị ghi đè. */

export type Loai = 'be' | 'tk';
export type MucHoatDong = 'hom-nay' | '7' | '30' | 'lau' | 'nghi' | 'chua';
export const MUC_HOAT_DONG: MucHoatDong[] = [
  'hom-nay',
  '7',
  '30',
  'lau',
  'nghi',
  'chua',
];

/** Đã từng học mà nay nghỉ quá ngần này ngày thì xếp vào "cần nhắc". */
export const NGAY_NGHI = 14;

/** Bé có hoạt động trong ngần này phút thì tính là "đang dùng ngay lúc này". */
export const PHUT_DANG_DUNG = 15;
/** Cùng một bé / tài khoản chỉ ghi lại sau ngần này mili-giây (đỡ ghi DB mỗi request). */
const GIAN_CACH_GHI_MS = 5 * 60_000;

const NGAY_MS = 86_400_000;

/** Ngày VN cách `ngay` một số ngày (âm = lùi). */
export function congNgay(ngay: string, so: number): string {
  const d = new Date(`${ngay}T00:00:00Z`);
  return new Date(d.getTime() + so * NGAY_MS).toISOString().slice(0, 10);
}

/** Các mốc ngày để lọc: hôm nay, đầu cửa sổ 7 ngày và 30 ngày (tính cả hôm nay). */
export function mocNgay(homNay = ngayVN()) {
  return {
    homNay,
    tu7: congNgay(homNay, -6),
    tu30: congNgay(homNay, -29),
    /** Ngày cuối trước mốc này = nghỉ hơn NGAY_NGHI ngày. */
    moc14: congNgay(homNay, -NGAY_NGHI),
  };
}

/** Điều kiện SQL cho bộ lọc mức hoạt động, dựa trên cột ngày cuối `cot` (NULL = chưa từng). */
export function dieuKienMuc(
  muc: MucHoatDong | undefined,
  cot: string,
): { sql: string; tham: Record<string, string> } | null {
  const m = mocNgay();
  switch (muc) {
    case 'hom-nay':
      return { sql: `${cot} = :mHomNay`, tham: { mHomNay: m.homNay } };
    case '7':
      return { sql: `${cot} >= :mTu7`, tham: { mTu7: m.tu7 } };
    case '30':
      return { sql: `${cot} >= :mTu30`, tham: { mTu30: m.tu30 } };
    case 'lau':
      return { sql: `${cot} < :mTu30`, tham: { mTu30: m.tu30 } };
    case 'nghi':
      return { sql: `${cot} < :mMoc14`, tham: { mMoc14: m.moc14 } };
    case 'chua':
      return { sql: `${cot} IS NULL`, tham: {} };
    default:
      return null;
  }
}

/** `%từ khoá%` an toàn cho LIKE (thoát \ % _). */
export function mauLike(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
}

/** Trang / số dòng hợp lệ. */
export function trang(page?: string, limit?: string) {
  const p = Math.max(1, Math.floor(Number(page)) || 1);
  const l = Math.min(100, Math.max(1, Math.floor(Number(limit)) || 20));
  return { page: p, limit: l, offset: (p - 1) * l };
}

/** UTC trong DB → chuỗi ISO có Z, để trình duyệt tự đổi sang giờ máy. */
const ISO = (cot: string) => `DATE_FORMAT(${cot}, '%Y-%m-%dT%H:%i:%sZ')`;
/** Cột datetime (UTC) → ngày VN. */
const NGAY_VN = (cot: string) => `DATE(${cot} + INTERVAL 7 HOUR)`;

/** Hoạt động gộp theo tài khoản: chính tài khoản đó + các bé của tài khoản đó. */
const HD_THEO_TK = `
  SELECT x.uid, MAX(x.ngay) AS ngayCuoi, MAX(x.lanCuoi) AS lanCuoi,
         COUNT(DISTINCT CASE WHEN x.ngay >= :tu30 THEN x.ngay END) AS soNgay30
  FROM (
    SELECT h.refId AS uid, h.ngay, h.lanCuoi FROM hoat_dong_ngay h WHERE h.loai = 'tk'
    UNION ALL
    SELECT c.userId AS uid, h.ngay, h.lanCuoi
    FROM hoat_dong_ngay h JOIN children_profiles c ON c.id = h.refId
    WHERE h.loai = 'be'
  ) x GROUP BY x.uid`;

const HD_THEO_BE = `
  SELECT h.refId AS cid, MAX(h.ngay) AS ngayCuoi, MAX(h.lanCuoi) AS lanCuoi,
         SUM(h.ngay >= :tu30) AS soNgay30
  FROM hoat_dong_ngay h WHERE h.loai = 'be' GROUP BY h.refId`;

type Dong = Record<string, unknown>;
/** Giá trị từ DB → chuỗi (số giữ nguyên, kiểu khác thành rỗng). */
const chu = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';

const so = (v: unknown) => Number(v ?? 0) || 0;
const chuoiNgay = (v: unknown): string | null => {
  if (v == null) return null;
  if (v instanceof Date) {
    // mysql2 trả DATE thành Date nửa đêm giờ máy → lấy lại đúng ngày đã lưu.
    const p = (n: number) => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}`;
  }
  return typeof v === 'string' ? v.slice(0, 10) : null;
};

@Injectable()
export class HoatDongService implements OnModuleInit {
  private readonly logger = new Logger(HoatDongService.name);
  private readonly daGhi = new Map<string, number>();

  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private q(sql: string, tham?: unknown[]): Promise<Dong[]> {
    return this.db.query<Dong[]>(sql, tham);
  }

  /** DB không bật synchronize: tự tạo bảng (an toàn chạy lại), rồi điền lùi nếu bảng còn trống. */
  async onModuleInit() {
    try {
      await this.db.query(`
        CREATE TABLE IF NOT EXISTS hoat_dong_ngay (
          loai ENUM('be','tk') NOT NULL,
          refId BIGINT UNSIGNED NOT NULL,
          ngay DATE NOT NULL,
          soLan INT UNSIGNED NOT NULL DEFAULT 1,
          lanCuoi DATETIME NOT NULL,
          uocTinh TINYINT(1) NOT NULL DEFAULT 0,
          PRIMARY KEY (loai, refId, ngay),
          KEY idx_hd_ngay (loai, ngay)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      const co = await this.q('SELECT 1 FROM hoat_dong_ngay LIMIT 1');
      if (!co.length) await this.dienLui();
    } catch (e) {
      this.logger.warn(
        `Không tạo được bảng hoat_dong_ngay: ${(e as Error).message}`,
      );
    }
  }

  /** Ước tính quá khứ từ các bảng sẵn có. Mỗi nguồn chạy riêng: bảng nào thiếu thì bỏ qua. */
  private async dienLui() {
    const chen = (loai: Loai, chon: string) =>
      `INSERT IGNORE INTO hoat_dong_ngay (loai, refId, ngay, soLan, lanCuoi, uocTinh)
       SELECT '${loai}', t.refId, t.ngay, 1, t.lanCuoi, 1 FROM (${chon}) t
       WHERE t.refId IS NOT NULL AND t.ngay IS NOT NULL AND t.lanCuoi IS NOT NULL`;
    // Không lấy ngày đăng ký: chỉ tính lúc thật sự dùng (đăng nhập, mở app, bé học), để tài khoản
    // cũ đăng ký xong bỏ đó hiện đúng là "chưa dùng".
    const nguon: [string, string][] = [
      [
        'quiz_attempts (lần làm cuối)',
        chen(
          'be',
          `SELECT childId AS refId, ${NGAY_VN('COALESCE(completedAt, updatedAt)')} AS ngay, COALESCE(completedAt, updatedAt) AS lanCuoi FROM quiz_attempts`,
        ),
      ],
      [
        'quiz_attempts (lần làm đầu)',
        chen(
          'be',
          `SELECT childId AS refId, ${NGAY_VN('createdAt')} AS ngay, createdAt AS lanCuoi FROM quiz_attempts`,
        ),
      ],
      [
        'skill_attempts',
        chen(
          'be',
          `SELECT childId AS refId, ${NGAY_VN('createdAt')} AS ngay, createdAt AS lanCuoi FROM skill_attempts`,
        ),
      ],
      [
        'nhat_ky_be',
        chen(
          'be',
          `SELECT childId AS refId, ngay, createdAt AS lanCuoi FROM nhat_ky_be WHERE loai NOT IN ('bao-cao-toi', 'nhac-nghi', 'bao-cao-tuan')`,
        ),
      ],
      [
        'progress',
        chen(
          'be',
          `SELECT childId AS refId, ${NGAY_VN('lastAccessedAt')} AS ngay, lastAccessedAt AS lanCuoi FROM progress`,
        ),
      ],
      [
        'learning_streaks',
        chen(
          'be',
          `SELECT childId AS refId, lastActiveDate AS ngay, TIMESTAMP(lastActiveDate) AS lanCuoi FROM learning_streaks`,
        ),
      ],
      [
        'users (đăng nhập cuối)',
        chen(
          'tk',
          `SELECT id AS refId, ${NGAY_VN('lastLoginAt')} AS ngay, lastLoginAt AS lanCuoi FROM users`,
        ),
      ],
    ];
    for (const [ten, sql] of nguon) {
      try {
        await this.db.query(sql);
      } catch (e) {
        this.logger.warn(`Điền lùi từ ${ten} lỗi: ${(e as Error).message}`);
      }
    }
    this.logger.log('Đã điền lùi hoat_dong_ngay từ dữ liệu cũ (ước tính)');
  }

  /** Ghi một lượt hoạt động. Không bao giờ ném lỗi: đây chỉ là số liệu, không được chặn việc học. */
  async ghi(loai: Loai, refId: number, bayGio = Date.now()): Promise<void> {
    if (!Number.isInteger(refId) || refId <= 0) return;
    const ngay = ngayVN(new Date(bayGio));
    const khoa = `${loai}:${refId}:${ngay}`;
    const truoc = this.daGhi.get(khoa);
    if (truoc && bayGio - truoc < GIAN_CACH_GHI_MS) return;
    if (this.daGhi.size > 20_000) this.daGhi.clear();
    this.daGhi.set(khoa, bayGio);
    // Chỉ ghi khi bé / tài khoản có thật (khách ở chế độ máy tự sinh id, không có trong DB).
    const bang = loai === 'be' ? 'children_profiles' : 'users';
    try {
      await this.db.query(
        `INSERT INTO hoat_dong_ngay (loai, refId, ngay, soLan, lanCuoi, uocTinh)
         SELECT ?, id, ?, 1, UTC_TIMESTAMP(), 0 FROM ${bang} WHERE id = ?
         ON DUPLICATE KEY UPDATE soLan = soLan + 1, lanCuoi = UTC_TIMESTAMP(), uocTinh = 0`,
        [loai, ngay, refId],
      );
    } catch (e) {
      this.daGhi.delete(khoa);
      this.logger.warn(`Ghi hoạt động ${khoa} lỗi: ${(e as Error).message}`);
    }
  }

  /* ── Admin ────────────────────────────────────────────────────────────── */

  async tongQuan() {
    const { homNay, tu7, tu30, moc14 } = mocNgay();
    const t = { homNay, tu7, tu30 };
    const q = (sql: string, tham: unknown[] = []) => this.q(sql, tham);
    const dem = (loai: Loai, tu: string) =>
      `SELECT COUNT(DISTINCT refId) AS n FROM hoat_dong_ngay WHERE loai = '${loai}' AND ngay >= '${tu}'`;

    const [tk] = await q(
      `SELECT COUNT(*) AS tong,
              SUM(${NGAY_VN('createdAt')} >= ?) AS moi7,
              SUM(${NGAY_VN('createdAt')} >= ?) AS moi30,
              SUM(status <> 'active') AS biKhoa
       FROM users WHERE role = 'parent'`,
      [t.tu7, t.tu30],
    );
    // Tài khoản "đang dùng" = tự đăng nhập / gọi API, HOẶC có bé đang học.
    const tkHd = async (tu: string) => {
      const [r] = await q(
        `SELECT COUNT(DISTINCT x.uid) AS n FROM (
           SELECT h.refId AS uid FROM hoat_dong_ngay h WHERE h.loai = 'tk' AND h.ngay >= ?
           UNION SELECT c.userId FROM hoat_dong_ngay h JOIN children_profiles c ON c.id = h.refId
           WHERE h.loai = 'be' AND h.ngay >= ?
         ) x JOIN users u ON u.id = x.uid AND u.role = 'parent'`,
        [tu, tu],
      );
      return so(r?.n);
    };
    const [tre] = await q(`SELECT COUNT(*) AS tong FROM children_profiles`);
    const beHd = async (tu: string) => so((await q(dem('be', tu)))[0]?.n);
    const [dangDung] = await q(
      `SELECT COUNT(DISTINCT refId) AS n FROM hoat_dong_ngay
       WHERE loai = 'be' AND uocTinh = 0 AND ngay = ? AND lanCuoi >= UTC_TIMESTAMP() - INTERVAL ${PHUT_DANG_DUNG} MINUTE`,
      [homNay],
    );
    const [chuaHoc] = await q(
      `SELECT COUNT(*) AS n FROM children_profiles c
       WHERE NOT EXISTS (SELECT 1 FROM hoat_dong_ngay h WHERE h.loai = 'be' AND h.refId = c.id)`,
    );

    const theoNgayBe = await q(
      `SELECT ngay, COUNT(*) AS n FROM hoat_dong_ngay WHERE loai = 'be' AND ngay >= ? GROUP BY ngay`,
      [tu30],
    );
    const theoNgayTk = await q(
      `SELECT x.ngay, COUNT(DISTINCT x.uid) AS n FROM (
         SELECT h.refId AS uid, h.ngay FROM hoat_dong_ngay h WHERE h.loai = 'tk' AND h.ngay >= ?
         UNION SELECT c.userId, h.ngay FROM hoat_dong_ngay h JOIN children_profiles c ON c.id = h.refId
         WHERE h.loai = 'be' AND h.ngay >= ?
       ) x JOIN users u ON u.id = x.uid AND u.role = 'parent' GROUP BY x.ngay`,
      [tu30, tu30],
    );
    const ban = (rows: Dong[]) =>
      new Map(rows.map((r) => [chuoiNgay(r.ngay)!, so(r.n)]));
    const mBe = ban(theoNgayBe);
    const mTk = ban(theoNgayTk);
    const theoNgay = Array.from({ length: 30 }, (_, i) => {
      const ngay = congNgay(tu30, i);
      return { ngay, tre: mBe.get(ngay) ?? 0, taiKhoan: mTk.get(ngay) ?? 0 };
    });

    const theoLop = (
      await q(
        `SELECT COALESCE(NULLIF(c.currentLevel, ''), '?') AS lop, COUNT(*) AS tong,
                SUM(EXISTS (SELECT 1 FROM hoat_dong_ngay h WHERE h.loai = 'be' AND h.refId = c.id AND h.ngay >= ?)) AS d7
         FROM children_profiles c GROUP BY lop ORDER BY lop`,
        [tu7],
      )
    ).map((r) => ({ lop: String(r.lop), tong: so(r.tong), d7: so(r.d7) }));

    const [them] = await q(
      `SELECT
         (SELECT COUNT(*) FROM users u WHERE u.role = 'parent'
            AND NOT EXISTS (SELECT 1 FROM children_profiles c WHERE c.userId = u.id)) AS chuaCoBe,
         (SELECT COUNT(*) FROM users u WHERE u.role = 'parent'
            AND ${NGAY_VN('u.lastLoginAt')} >= ?) AS dangNhap7,
         (SELECT COUNT(*) FROM (SELECT refId FROM hoat_dong_ngay WHERE loai = 'be'
            GROUP BY refId HAVING MAX(ngay) < ?) x) AS canNhac,
         (SELECT COUNT(*) FROM quiz_attempts a
            WHERE ${NGAY_VN('COALESCE(a.completedAt, a.updatedAt)')} >= ?) AS luotBai7`,
      [tu7, moc14, tu7],
    );
    let luotThi7 = 0;
    try {
      const [r] = await q(
        `SELECT COUNT(*) AS n FROM thi_lam_bai WHERE ${NGAY_VN('createdAt')} >= ?`,
        [tu7],
      );
      luotThi7 = so(r?.n);
    } catch {
      /* bảng chưa tạo */
    }

    const [ghiThat] = await q(
      `SELECT MIN(ngay) AS ngay FROM hoat_dong_ngay WHERE uocTinh = 0`,
    );

    return {
      homNay,
      phutDangDung: PHUT_DANG_DUNG,
      batDauGhi: chuoiNgay(ghiThat?.ngay),
      taiKhoan: {
        tong: so(tk?.tong),
        moi7: so(tk?.moi7),
        moi30: so(tk?.moi30),
        biKhoa: so(tk?.biKhoa),
        chuaCoBe: so(them?.chuaCoBe),
        dangNhap7: so(them?.dangNhap7),
        hoatDong: {
          homNay: await tkHd(homNay),
          d7: await tkHd(tu7),
          d30: await tkHd(tu30),
        },
      },
      tre: {
        tong: so(tre?.tong),
        dangDung: so(dangDung?.n),
        chuaHoc: so(chuaHoc?.n),
        canNhac: so(them?.canNhac),
        ngayNghi: NGAY_NGHI,
        luotLamBai7: so(them?.luotBai7) + luotThi7,
        hoatDong: {
          homNay: await beHd(homNay),
          d7: await beHd(tu7),
          d30: await beHd(tu30),
        },
      },
      theoNgay,
      theoLop,
    };
  }

  async danhSachTre(o: {
    page?: string;
    limit?: string;
    q?: string;
    hd?: string;
    lop?: string;
  }) {
    const { page, limit, offset } = trang(o.page, o.limit);
    const { tu30 } = mocNgay();
    const dk: string[] = [];
    const tham: Record<string, unknown> = { tu30 };
    const q = (o.q ?? '').trim().slice(0, 100);
    if (q) {
      dk.push(
        '(c.fullName LIKE :q OR c.nickname LIKE :q OR u.email LIKE :q OR u.fullName LIKE :q OR u.phone LIKE :q)',
      );
      tham.q = mauLike(q);
    }
    if (o.lop) {
      dk.push(
        o.lop === '?'
          ? "(c.currentLevel IS NULL OR c.currentLevel = '')"
          : 'c.currentLevel = :lop',
      );
      tham.lop = o.lop;
    }
    const muc = dieuKienMuc(o.hd as MucHoatDong, 'hd.ngayCuoi');
    if (muc) {
      dk.push(muc.sql);
      Object.assign(tham, muc.tham);
    }
    const tu = `FROM children_profiles c
      LEFT JOIN users u ON u.id = c.userId
      LEFT JOIN (${HD_THEO_BE}) hd ON hd.cid = c.id
      ${dk.length ? 'WHERE ' + dk.join(' AND ') : ''}`;
    const [sqlDem, thamDem] = this.db.driver.escapeQueryWithParameters(
      `SELECT COUNT(*) AS n ${tu}`,
      tham,
      {},
    );
    const [sql, thamDs] = this.db.driver.escapeQueryWithParameters(
      `SELECT c.id, c.fullName, c.nickname, c.currentLevel, c.gender, c.age, c.birthDate, c.status,
              ${ISO('c.createdAt')} AS createdAt,
              u.id AS phId, u.fullName AS phTen, u.email AS phEmail, u.phone AS phPhone, u.status AS phTrangThai,
              hd.ngayCuoi, ${ISO('hd.lanCuoi')} AS lanCuoi, COALESCE(hd.soNgay30, 0) AS soNgay30,
              (SELECT s.currentStreak FROM learning_streaks s WHERE s.childId = c.id LIMIT 1) AS chuoi,
              (SELECT COUNT(*) FROM quiz_attempts a WHERE a.childId = c.id) AS soBai
       ${tu}
       ORDER BY hd.lanCuoi IS NULL, hd.lanCuoi DESC, c.id DESC
       LIMIT ${limit} OFFSET ${offset}`,
      tham,
      {},
    );
    const [[dem], rows] = await Promise.all([
      this.q(sqlDem, thamDem),
      this.q(sql, thamDs),
    ]);
    return {
      page,
      limit,
      total: so(dem?.n),
      data: rows.map((r) => ({
        id: so(r.id),
        fullName: r.fullName,
        nickname: r.nickname ?? null,
        lop: r.currentLevel ?? null,
        gender: r.gender ?? null,
        age: r.age == null ? null : so(r.age),
        birthDate: chuoiNgay(r.birthDate),
        status: r.status,
        createdAt: r.createdAt,
        phuHuynh: r.phId
          ? {
              id: so(r.phId),
              fullName: r.phTen,
              email: r.phEmail,
              phone: r.phPhone ?? null,
              status: r.phTrangThai,
            }
          : null,
        ngayCuoi: chuoiNgay(r.ngayCuoi),
        lanCuoi: r.lanCuoi ?? null,
        soNgay30: so(r.soNgay30),
        chuoi: so(r.chuoi),
        soBai: so(r.soBai),
      })),
    };
  }

  /** Cho một trang tài khoản: các bé, 7 ngày gần nhất có học, gói đã mua. */
  private async themChoTaiKhoan(ids: number[]) {
    const rong = () => ({
      cacBe: [] as { id: number; ten: string; lop: string | null }[],
      ngay7: [] as boolean[],
      goi: [] as string[],
    });
    if (!ids.length) return () => rong();
    const { homNay, tu7 } = mocNgay();
    const ds = ids.join(',');
    const [be, ngay, don] = await Promise.all([
      this.q(
        `SELECT id, userId, fullName, nickname, currentLevel FROM children_profiles
         WHERE userId IN (${ds}) ORDER BY id`,
      ),
      this.q(
        `SELECT x.uid, x.ngay FROM (
           SELECT h.refId AS uid, h.ngay FROM hoat_dong_ngay h
           WHERE h.loai = 'tk' AND h.ngay >= ? AND h.refId IN (${ds})
           UNION SELECT c.userId, h.ngay FROM hoat_dong_ngay h
           JOIN children_profiles c ON c.id = h.refId
           WHERE h.loai = 'be' AND h.ngay >= ? AND c.userId IN (${ds})
         ) x`,
        [tu7, tu7],
      ),
      this.q(
        `SELECT userId, title FROM iq_orders
         WHERE status = 'approved' AND userId IN (${ds}) ORDER BY id DESC`,
      ).catch(() => [] as Dong[]),
    ]);
    const m = new Map<number, ReturnType<typeof rong>>();
    const lay = (id: number) => {
      let v = m.get(id);
      if (!v) m.set(id, (v = rong()));
      return v;
    };
    for (const r of be)
      lay(so(r.userId)).cacBe.push({
        id: so(r.id),
        ten: chu(r.nickname) || chu(r.fullName),
        lop: (r.currentLevel as string) || null,
      });
    const coNgay = new Set(
      ngay.map((r) => `${so(r.uid)}:${chuoiNgay(r.ngay)}`),
    );
    for (const id of ids)
      lay(id).ngay7 = Array.from({ length: 7 }, (_, i) =>
        coNgay.has(`${id}:${congNgay(homNay, i - 6)}`),
      );
    for (const r of don) {
      const g = lay(so(r.userId)).goi;
      const t = chu(r.title);
      if (t && !g.includes(t)) g.push(t);
    }
    return (id: number) => m.get(id) ?? rong();
  }

  async danhSachTaiKhoan(o: {
    page?: string;
    limit?: string;
    q?: string;
    hd?: string;
    trangThai?: string;
    vaiTro?: string;
    /** chua-be: chưa tạo hồ sơ bé; da-mua: có đơn đã duyệt. */
    loc?: string;
  }) {
    const { page, limit, offset } = trang(o.page, o.limit);
    const { tu30 } = mocNgay();
    const dk: string[] = [];
    const tham: Record<string, unknown> = { tu30 };
    const q = (o.q ?? '').trim().slice(0, 100);
    if (q) {
      dk.push('(u.email LIKE :q OR u.fullName LIKE :q OR u.phone LIKE :q)');
      tham.q = mauLike(q);
    }
    if (o.trangThai && ['active', 'inactive', 'banned'].includes(o.trangThai)) {
      dk.push('u.status = :trangThai');
      tham.trangThai = o.trangThai;
    }
    if (o.loc === 'chua-be') {
      dk.push(
        'NOT EXISTS (SELECT 1 FROM children_profiles c0 WHERE c0.userId = u.id)',
      );
    } else if (o.loc === 'da-mua') {
      dk.push(
        "EXISTS (SELECT 1 FROM iq_orders o0 WHERE o0.userId = u.id AND o0.status = 'approved')",
      );
    }
    if (o.vaiTro && ['parent', 'admin'].includes(o.vaiTro)) {
      dk.push('u.role = :vaiTro');
      tham.vaiTro = o.vaiTro;
    }
    const muc = dieuKienMuc(o.hd as MucHoatDong, 'hd.ngayCuoi');
    if (muc) {
      dk.push(muc.sql);
      Object.assign(tham, muc.tham);
    }
    const tu = `FROM users u
      LEFT JOIN (${HD_THEO_TK}) hd ON hd.uid = u.id
      ${dk.length ? 'WHERE ' + dk.join(' AND ') : ''}`;
    const [sqlDem, thamDem] = this.db.driver.escapeQueryWithParameters(
      `SELECT COUNT(*) AS n ${tu}`,
      tham,
      {},
    );
    const [sql, thamDs] = this.db.driver.escapeQueryWithParameters(
      `SELECT u.id, u.fullName, u.email, u.phone, u.role, u.status,
              ${ISO('u.createdAt')} AS createdAt, ${ISO('u.lastLoginAt')} AS lastLoginAt,
              hd.ngayCuoi, ${ISO('hd.lanCuoi')} AS lanCuoi, COALESCE(hd.soNgay30, 0) AS soNgay30,
              (SELECT COUNT(*) FROM children_profiles c WHERE c.userId = u.id) AS soBe
       ${tu}
       ORDER BY hd.lanCuoi IS NULL, hd.lanCuoi DESC, u.id DESC
       LIMIT ${limit} OFFSET ${offset}`,
      tham,
      {},
    );
    const [[dem], rows] = await Promise.all([
      this.q(sqlDem, thamDem),
      this.q(sql, thamDs),
    ]);
    const them = await this.themChoTaiKhoan(rows.map((r) => so(r.id)));
    return {
      page,
      limit,
      total: so(dem?.n),
      data: rows.map((r) => ({
        ...them(so(r.id)),
        id: so(r.id),
        fullName: r.fullName,
        email: r.email,
        phone: r.phone ?? null,
        role: r.role,
        status: r.status,
        createdAt: r.createdAt,
        lastLoginAt: r.lastLoginAt ?? null,
        ngayCuoi: chuoiNgay(r.ngayCuoi),
        lanCuoi: r.lanCuoi ?? null,
        soNgay30: so(r.soNgay30),
        soBe: so(r.soBe),
      })),
    };
  }
}
