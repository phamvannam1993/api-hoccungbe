import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { HoatDongService } from './hoat-dong.service';

/* Lượt làm đề thi trên web (/thi-lop-N/...). Trước đây chấm ngay trên trình duyệt rồi bỏ,
 * nên admin không biết bé nào làm đề nào, được bao nhiêu điểm. Mỗi lần bé bấm Nộp bài là
 * một dòng (không ghi đè như quiz_attempts), để xem được lịch sử và dạng bài còn sai. */

export type BaiCham = { diem: number; dat: number; dung: number; tong: number };

export type LamBaiDto = {
  childId?: unknown;
  duongDan?: unknown;
  tieuDe?: unknown;
  diem?: unknown;
  max?: unknown;
  theoBai?: unknown;
  daLam?: unknown;
  soO?: unknown;
  thoiGianGiay?: unknown;
};

/** Giá trị từ DB → chuỗi (số giữ nguyên, kiểu khác thành rỗng). */
const chu = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';

const soAm = (v: unknown, tran: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, tran) : null;
};

/** Môn và lớp đoán từ đường dẫn đề: /thi-lop-2/toan-lop-2-hoc-ki-1-de-3 → toán, lớp 2. */
export function phanTichDuongDan(duongDan: string): {
  lop: number | null;
  mon: string | null;
} {
  const lop =
    duongDan.match(/thi-lop-(\d)/)?.[1] ?? duongDan.match(/lop-(\d)/)?.[1];
  const slug = duongDan.split('/').filter(Boolean).pop() ?? '';
  const mon = /tieng-anh/.test(slug)
    ? 'tieng-anh'
    : /tieng-viet|^tv-/.test(slug)
      ? 'tieng-viet'
      : /toan/.test(slug)
        ? 'toan'
        : null;
  return { lop: lop ? Number(lop) : null, mon };
}

/** Kiểm và làm gọn dữ liệu bé gửi lên. Ném lỗi 400 nếu thiếu phần bắt buộc. */
export function chuanHoa(dto: LamBaiDto) {
  const childId = Number(dto.childId);
  if (!Number.isInteger(childId) || childId <= 0)
    throw new BadRequestException('Thiếu bé');
  const duongDan = chu(dto.duongDan).trim().slice(0, 200);
  if (!/^\/[a-z0-9\-/]+$/.test(duongDan))
    throw new BadRequestException('Đường dẫn đề không hợp lệ');
  const tieuDe = chu(dto.tieuDe).trim().slice(0, 255) || duongDan;
  const max = soAm(dto.max, 1000);
  const diem = soAm(dto.diem, 1000);
  if (max == null || diem == null || max <= 0 || diem > max)
    throw new BadRequestException('Điểm không hợp lệ');
  const theoBai: BaiCham[] = (Array.isArray(dto.theoBai) ? dto.theoBai : [])
    .slice(0, 40)
    .map((b: Record<string, unknown>) => ({
      diem: soAm(b?.diem, 1000) ?? 0,
      dat: soAm(b?.dat, 1000) ?? 0,
      dung: Math.floor(soAm(b?.dung, 1000) ?? 0),
      tong: Math.floor(soAm(b?.tong, 1000) ?? 0),
    }));
  return {
    childId,
    duongDan,
    tieuDe,
    diem: Math.round(diem * 100) / 100,
    max: Math.round(max * 100) / 100,
    theoBai,
    daLam: Math.floor(soAm(dto.daLam, 10_000) ?? 0),
    soO: Math.floor(soAm(dto.soO, 10_000) ?? 0),
    thoiGianGiay: Math.floor(soAm(dto.thoiGianGiay, 6 * 3600) ?? 0) || null,
    ...phanTichDuongDan(duongDan),
  };
}

@Injectable()
export class LamBaiService implements OnModuleInit {
  private readonly logger = new Logger(LamBaiService.name);

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly hd: HoatDongService,
  ) {}

  async onModuleInit() {
    try {
      await this.db.query(`
        CREATE TABLE IF NOT EXISTS thi_lam_bai (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          childId INT NOT NULL,
          userId INT NOT NULL,
          duongDan VARCHAR(200) NOT NULL,
          tieuDe VARCHAR(255) NOT NULL,
          lop TINYINT NULL,
          mon VARCHAR(20) NULL,
          diem DECIMAL(6,2) NOT NULL,
          max DECIMAL(6,2) NOT NULL,
          theoBai JSON NULL,
          daLam INT NOT NULL DEFAULT 0,
          soO INT NOT NULL DEFAULT 0,
          thoiGianGiay INT NULL,
          createdAt DATETIME NOT NULL,
          PRIMARY KEY (id),
          KEY idx_tlb_be (childId, createdAt),
          KEY idx_tlb_tk (userId, createdAt)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    } catch (e) {
      this.logger.warn(
        `Không tạo được bảng thi_lam_bai: ${(e as Error).message}`,
      );
    }
  }

  /** Ghi một lượt nộp bài của bé thuộc tài khoản `userId`. */
  async ghi(userId: number, dto: LamBaiDto) {
    const d = chuanHoa(dto);
    const [be] = await this.db.query<{ userId: number }[]>(
      'SELECT userId FROM children_profiles WHERE id = ?',
      [d.childId],
    );
    if (!be || Number(be.userId) !== Number(userId))
      throw new NotFoundException('Không tìm thấy hồ sơ bé');
    await this.db.query(
      `INSERT INTO thi_lam_bai
         (childId, userId, duongDan, tieuDe, lop, mon, diem, max, theoBai, daLam, soO, thoiGianGiay, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [
        d.childId,
        userId,
        d.duongDan,
        d.tieuDe,
        d.lop,
        d.mon,
        d.diem,
        d.max,
        JSON.stringify(d.theoBai),
        d.daLam,
        d.soO,
        d.thoiGianGiay,
      ],
    );
    void this.hd.ghi('be', d.childId);
    return { ok: true };
  }
}
