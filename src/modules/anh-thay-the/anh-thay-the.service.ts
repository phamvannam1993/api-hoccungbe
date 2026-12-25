import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AnhThayThe, LoaiAnh } from './entities/anh-thay-the.entity';

/** Các cột nội dung có thể chứa URL ảnh (chuỗi URL hoặc JSON có URL bên trong). */
const COT_ANH: [bang: string, cot: string][] = [
  ['vocab_images', 'imageUrl'],
  ['quizzes', 'questionImageUrl'],
  ['quizzes', 'optionsJson'],
  ['quizzes', 'correctAnswerJson'],
  ['exam_questions', 'questionImageUrl'],
  ['exam_questions', 'optionsJson'],
  ['iq_icons', 'imageUrl'],
  ['articles', 'thumbnailUrl'],
  ['puzzles', 'imageUrl'],
];

export interface LocAnh {
  q?: string;
  nhom?: number;
  dangDung?: LoaiAnh;
}

@Injectable()
export class AnhThayTheService {
  constructor(
    @InjectRepository(AnhThayThe)
    private readonly repo: Repository<AnhThayThe>,
    private readonly dataSource: DataSource,
  ) {}

  async danhSach(loc: LocAnh) {
    const qb = this.repo
      .createQueryBuilder('a')
      .orderBy('a.nhom')
      .addOrderBy('a.nhan');
    if (loc.nhom) qb.andWhere('a.nhom = :nhom', { nhom: loc.nhom });
    if (loc.dangDung) qb.andWhere('a.dangDung = :d', { d: loc.dangDung });
    if (loc.q?.trim())
      qb.andWhere('(a.nhan LIKE :q OR a.dungO LIKE :q)', {
        q: `%${loc.q.trim()}%`,
      });
    const items = await qb.getMany();
    const dem = await this.repo
      .createQueryBuilder('a')
      .select('a.dangDung', 'dangDung')
      .addSelect('COUNT(*)', 'so')
      .groupBy('a.dangDung')
      .getRawMany<{ dangDung: LoaiAnh; so: string }>();
    const tong = { cu: 0, ve: 0 };
    for (const d of dem) tong[d.dangDung] = Number(d.so);
    return { items, tong };
  }

  /** Đổi một ảnh sang 'cu' hoặc 've': thay URL trong nội dung rồi ghi lựa chọn, cùng một giao dịch. */
  async chon(id: string, loai: LoaiAnh) {
    const r = await this.chonNhieu([id], loai);
    if (r.doi === 0 && r.giuNguyen === 0)
      throw new NotFoundException('Không có ảnh này');
    return r;
  }

  async chonNhieu(ids: string[], loai: LoaiAnh) {
    if (loai !== 'cu' && loai !== 've')
      throw new BadRequestException('Chỉ chọn "cu" hoặc "ve"');
    if (!ids.length) return { doi: 0, giuNguyen: 0, dongNoiDung: 0 };
    const ds = await this.repo.find({ where: { id: In(ids) } });
    const canDoi = ds.filter((a) => a.dangDung !== loai);
    let dongNoiDung = 0;
    await this.dataSource.transaction(async (m) => {
      for (const a of canDoi) {
        const [tu, toi] =
          loai === 've' ? [a.urlCu, a.urlVe] : [a.urlVe, a.urlCu];
        dongNoiDung += await this.thayUrl(m, tu, toi);
        await m.update(AnhThayThe, { id: a.id }, { dangDung: loai });
      }
    });
    return {
      doi: canDoi.length,
      giuNguyen: ds.length - canDoi.length,
      dongNoiDung,
    };
  }

  /** Thay một URL ảnh bằng URL khác trong mọi cột chứa ảnh; trả về số dòng nội dung đã đổi. */
  private async thayUrl(
    m: EntityManager,
    tu: string,
    toi: string,
  ): Promise<number> {
    let n = 0;
    for (const [bang, cot] of COT_ANH) {
      const res: { affectedRows?: number } = await m.query(
        `UPDATE \`${bang}\` SET \`${cot}\` = REPLACE(\`${cot}\`, ?, ?) WHERE \`${cot}\` LIKE CONCAT('%', ?, '%')`,
        [tu, toi, tu],
      );
      n += res?.affectedRows ?? 0;
    }
    return n;
  }
}
