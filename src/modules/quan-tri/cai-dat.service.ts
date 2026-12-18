import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppSetting } from './app-setting.entity';

/**
 * Các cờ admin bật/tắt được. `congKhai` là tên trường web đọc qua GET /settings/public.
 * `macDinh` dùng khi chưa ai bật/tắt lần nào (hoặc bảng chưa có) — giữ đúng hành vi hiện tại của web.
 */
export const CO = {
  BAN_TREN_WEB: {
    congKhai: 'banTrenWeb',
    macDinh: false,
    ten: 'Bán trên web',
    moTa: 'Tạo đơn, QR thanh toán ngay trên web. Chỉ bật khi Bộ Công Thương đã xác nhận thông báo TMĐT.',
  },
  GHI_DON_LIEN_HE: {
    congKhai: 'ghiDonLienHe',
    macDinh: false,
    ten: 'Ghi đơn từ Liên hệ mua',
    moTa: 'Khi chưa bán trên web: phụ huynh đã đăng nhập bấm Liên hệ mua thì ghi một đơn chờ duyệt.',
  },
  QUANG_CAO: {
    congKhai: 'quangCao',
    macDinh: true,
    ten: 'Quảng cáo AdSense',
    moTa: 'Nạp mã Google AdSense trên các trang của web.',
  },
} as const;

export type KhoaCo = keyof typeof CO;
export type CaiDatCongKhai = Record<(typeof CO)[KhoaCo]['congKhai'], boolean>;

const CACHE_MS = 10_000;

@Injectable()
export class CaiDatService implements OnModuleInit {
  private readonly logger = new Logger(CaiDatService.name);
  private cache: { at: number; rows: AppSetting[] } | null = null;

  constructor(
    @InjectRepository(AppSetting)
    private readonly repo: Repository<AppSetting>,
  ) {}

  /** DB không bật synchronize: tự tạo bảng (an toàn chạy lại) để deploy không cần bước tay. */
  async onModuleInit() {
    try {
      await this.repo.query(`
        CREATE TABLE IF NOT EXISTS app_settings (
          \`key\` VARCHAR(64) NOT NULL,
          value VARCHAR(255) NOT NULL,
          updatedBy VARCHAR(150) NULL,
          updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (\`key\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    } catch (e) {
      this.logger.warn(
        `Không tạo được bảng app_settings: ${(e as Error).message}`,
      );
    }
  }

  private async rows(): Promise<AppSetting[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS)
      return this.cache.rows;
    try {
      const rows = await this.repo.find();
      this.cache = { at: Date.now(), rows };
      return rows;
    } catch (e) {
      // Bảng chưa có / DB lỗi: trả mặc định, web vẫn chạy như cũ.
      this.logger.warn(`Đọc app_settings lỗi: ${(e as Error).message}`);
      return [];
    }
  }

  async layCo(khoa: KhoaCo): Promise<boolean> {
    const r = (await this.rows()).find((x) => x.key === khoa);
    return r ? r.value === '1' : CO[khoa].macDinh;
  }

  /** Các cờ web cần biết — không có gì bí mật. */
  async congKhai(): Promise<CaiDatCongKhai> {
    const rows = await this.rows();
    const out = {} as CaiDatCongKhai;
    for (const [khoa, co] of Object.entries(CO)) {
      const r = rows.find((x) => x.key === khoa);
      out[co.congKhai] = r ? r.value === '1' : co.macDinh;
    }
    return out;
  }

  /** Cho trang admin: cả nhãn, mô tả, ai đổi lần cuối. */
  async danhSach() {
    const rows = await this.rows();
    return Object.entries(CO).map(([khoa, co]) => {
      const r = rows.find((x) => x.key === khoa);
      return {
        key: khoa,
        label: co.ten,
        description: co.moTa,
        value: r ? r.value === '1' : co.macDinh,
        isDefault: !r,
        updatedBy: r?.updatedBy ?? null,
        updatedAt: r?.updatedAt ?? null,
      };
    });
  }

  async dat(khoa: string, value: boolean, nguoi: string | undefined) {
    if (!(khoa in CO))
      throw new BadRequestException(`Không có cài đặt ${khoa}`);
    await this.repo.save({
      key: khoa,
      value: value ? '1' : '0',
      updatedBy: nguoi ?? null,
    });
    this.cache = null;
    this.logger.log(`${nguoi ?? '?'} đặt ${khoa} = ${value ? 'bật' : 'tắt'}`);
    return this.danhSach();
  }
}
