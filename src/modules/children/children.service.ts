import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChildProfile } from './entities/child-profile.entity';
import { CreateChildDto } from './dto/create-child.dto';
import { UpdateChildDto } from './dto/update-child.dto';

/** Người gọi lấy từ token (JwtStrategy.validate). */
export type NguoiGoi = { userId: number; role?: string };

const laAdmin = (ai: NguoiGoi) => ai.role === 'admin';

/** Quan hệ `user` nạp cả băm mật khẩu — không bao giờ để nó rời máy chủ. */
export function boMatKhau<T extends { user?: unknown }>(c: T): T {
  const u = c.user as Record<string, unknown> | undefined;
  if (u && 'passwordHash' in u) delete u.passwordHash;
  return c;
}

@Injectable()
export class ChildrenService {
  constructor(
    @InjectRepository(ChildProfile)
    private readonly childrenRepository: Repository<ChildProfile>,
  ) {}

  /** Phụ huynh luôn tạo bé cho CHÍNH MÌNH; admin được chỉ định userId. */
  create(dto: CreateChildDto, ai: NguoiGoi) {
    const userId =
      laAdmin(ai) && dto.userId ? Number(dto.userId) : Number(ai.userId);
    const entity = this.childrenRepository.create({ ...dto, userId });
    return this.childrenRepository.save(entity);
  }

  /** Phụ huynh: chỉ bé của mình (bỏ qua userId gửi lên). Admin: tất cả hoặc theo userId. */
  async findAll(userId: number | undefined, ai: NguoiGoi) {
    const loc = laAdmin(ai) ? userId : Number(ai.userId);
    const ds = await this.childrenRepository.find({
      where: loc ? { userId: loc } : {},
      relations: ['user', 'progressRecords', 'rewards'],
    });
    return ds.map(boMatKhau);
  }

  /** Bé không có hoặc không thuộc người gọi → 404 như nhau (không lộ id nào có thật). */
  async findOne(id: number, ai: NguoiGoi) {
    const child = await this.childrenRepository.findOne({
      where: { id },
      relations: ['user', 'progressRecords', 'rewards'],
    });
    if (!child || (!laAdmin(ai) && Number(child.userId) !== Number(ai.userId)))
      throw new NotFoundException('Child profile not found');
    return boMatKhau(child);
  }

  async update(id: number, dto: UpdateChildDto, ai: NguoiGoi) {
    const child = await this.findOne(id, ai);
    const doi: UpdateChildDto = { ...dto };
    // Không cho phụ huynh chuyển bé sang tài khoản khác.
    if (!laAdmin(ai)) delete doi.userId;
    Object.assign(child, doi);
    return boMatKhau(await this.childrenRepository.save(child));
  }

  async remove(id: number, ai: NguoiGoi) {
    const child = await this.findOne(id, ai);
    await this.childrenRepository.remove(child);
    return { message: 'Child profile deleted successfully' };
  }
}
