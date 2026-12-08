/* Thi đấu theo khoá học: bảng xếp hạng (tuần / tháng / mọi lúc) và trận Đấu trường với "bóng" — lượt làm thật của một bạn
 * khác trên cùng bài tập. Chỉ ĐỌC DB, không ghi gì. Số bé hiện còn ít (vài chục mỗi khoá) nên tính thẳng bằng truy vấn,
 * nhớ tạm 60 giây. */
import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { chuanHoaLuaChon } from '../../common/luaChon';
import { anhHopLe, anXepHang, batDauKy, giayMoiCau, KY_HOP_LE, tenHienThi, xepHang, type Ky } from './thi-dau.core';

type Khoa = { id: number; slug: string; title: string };
type HoSo = { id: number; nickname: string | null; fullName: string | null; avatarUrl: string | null; prefsJson: unknown };
export type CauDau = { id: number; text: string; imageUrl: string | null; options: { key: string; text: string }[]; correct: string };

const NHO_MS = 60_000;

@Injectable()
export class ThiDauService {
  private readonly nho = new Map<string, { het: number; v: unknown }>();

  constructor(private readonly ds: DataSource) {}

  private async khoa(slug: string): Promise<Khoa> {
    const r = await this.ds.query('SELECT id, slug, title FROM courses WHERE slug = ? AND isPublished = 1 LIMIT 1', [slug]);
    if (!r.length) throw new NotFoundException('Không có khoá học này');
    return { id: Number(r[0].id), slug: r[0].slug, title: r[0].title };
  }

  private async hoSo(ids: number[]): Promise<Map<number, HoSo>> {
    if (!ids.length) return new Map();
    const rows: HoSo[] = await this.ds.query(`SELECT id, nickname, fullName, avatarUrl, prefsJson FROM children_profiles WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
    return new Map(rows.map((r) => [Number(r.id), r]));
  }

  /** Bảng xếp hạng một khoá: điểm = tổng điểm các bài tập đã làm (mỗi bài tập một bản ghi, làm lại ghi đè) trong kỳ. */
  async xepHangKhoa(slug: string, kyRaw: unknown, childIdRaw: unknown, limitRaw: unknown) {
    const ky: Ky = KY_HOP_LE.includes(kyRaw as Ky) ? (kyRaw as Ky) : 'tuan';
    const limit = Math.min(50, Math.max(3, Number(limitRaw) || 20));
    const childId = Number(childIdRaw) || 0;
    const tu = batDauKy(ky);
    const k = await this.khoa(slug);

    const khoaNho = `xh:${k.id}:${ky}`;
    let bang = this.nho.get(khoaNho);
    if (!bang || bang.het < Date.now()) {
      const rows: { childId: string; diem: string; soBaiTap: string; giay: string; moiNhat: Date | null }[] = await this.ds.query(
        `SELECT a.childId, SUM(a.score) diem, COUNT(*) soBaiTap, SUM(a.timeSpentSec) giay, MAX(a.completedAt) moiNhat
           FROM quiz_attempts a JOIN lessons l ON l.id = a.lessonId
          WHERE l.courseId = ? AND a.status = 'completed' ${tu ? 'AND a.completedAt >= ?' : ''}
          GROUP BY a.childId`,
        tu ? [k.id, tu] : [k.id],
      );
      const hs = await this.hoSo(rows.map((r) => Number(r.childId)));
      const hien = rows.filter((r) => { const h = hs.get(Number(r.childId)); return h && !anXepHang(h.prefsJson); });
      const xh = xepHang(hien.map((r) => ({ childId: Number(r.childId), diem: Math.round(Number(r.diem)), soBaiTap: Number(r.soBaiTap), giay: Number(r.giay) || 0, moiNhat: r.moiNhat ? new Date(r.moiNhat) : null })));
      const dong = xh.map((d) => { const h = hs.get(d.childId)!; return { ...d, ten: tenHienThi(h.nickname, h.fullName), avatarUrl: anhHopLe(h.avatarUrl) }; });
      bang = { het: Date.now() + NHO_MS, v: dong };
      this.nho.set(khoaNho, bang);
    }
    const dong = bang.v as (ReturnType<typeof xepHang>[number] & { ten: string; avatarUrl: string | null })[];
    const boId = ({ childId: _c, ...d }: (typeof dong)[number]) => d;
    const viTri = childId ? dong.findIndex((d) => d.childId === childId) : -1;
    const toi = viTri >= 0
      ? { ...boId(dong[viTri]), conThieu: viTri > 0 ? Math.max(1, dong[viTri - 1].diem - dong[viTri].diem) : 0, banTren: viTri > 0 ? dong[viTri - 1].ten : null }
      : null;
    return {
      khoa: { slug: k.slug, title: k.title },
      ky,
      tu: tu?.toISOString() ?? null,
      tong: dong.length,
      // Không trả childId của bé khác ra ngoài; dòng của chính bé đánh dấu laToi.
      items: dong.slice(0, limit).map((d) => ({ ...boId(d), laToi: d.childId === childId && childId > 0 })),
      toi,
    };
  }

  /** Lấy câu trắc nghiệm / đúng-sai của một bài tập (tối đa 10) ở dạng chơi nhanh được. */
  private async cauHoi(lessonId: number, ex: number): Promise<CauDau[]> {
    const rows = await this.ds.query(
      `SELECT id, questionType, questionText, questionImageUrl, optionsJson, correctAnswerJson FROM quizzes
        WHERE lessonId = ? AND exerciseNumber = ? AND isActive = 1 AND questionType IN ('single_choice', 'true_false')
        ORDER BY sortOrder, id LIMIT 10`,
      [lessonId, ex],
    );
    const out: CauDau[] = [];
    for (const q of rows) {
      let dung: unknown = q.correctAnswerJson;
      if (typeof dung === 'string') { try { dung = JSON.parse(dung); } catch { /* giữ chuỗi */ } }
      if (q.questionType === 'true_false') {
        out.push({ id: Number(q.id), text: q.questionText, imageUrl: q.questionImageUrl ?? null, options: [{ key: 'true', text: 'Đúng' }, { key: 'false', text: 'Sai' }], correct: String(dung === true || dung === 'true') });
        continue;
      }
      const opts = (chuanHoaLuaChon(q.optionsJson) ?? []).map((o) => ({ key: String(o.key ?? ''), text: String(o.text ?? '') })).filter((o) => o.key && o.text);
      const key = typeof dung === 'string' ? dung : Array.isArray(dung) ? String(dung[0] ?? '') : '';
      if (opts.length >= 2 && opts.some((o) => o.key === key)) out.push({ id: Number(q.id), text: q.questionText, imageUrl: q.questionImageUrl ?? null, options: opts, correct: key });
    }
    return out;
  }

  /** Ghép một trận: ưu tiên "bóng" là lượt làm thật của bạn khác trong khoá; không có thì đấu với Bạn Robot. */
  async tran(slug: string, childIdRaw: unknown) {
    const childId = Number(childIdRaw) || 0;
    const k = await this.khoa(slug);
    const ung: { id: string; childId: string; lessonId: string; exerciseNumber: number; correctCount: number; totalQuestions: number; timeSpentSec: number }[] = await this.ds.query(
      `SELECT a.id, a.childId, a.lessonId, a.exerciseNumber, a.correctCount, a.totalQuestions, a.timeSpentSec
         FROM quiz_attempts a JOIN lessons l ON l.id = a.lessonId
        WHERE l.courseId = ? AND a.status = 'completed' AND a.totalQuestions >= 5 AND a.childId <> ?
        ORDER BY a.completedAt DESC LIMIT 200`,
      [k.id, childId],
    );
    // Thử vài lượt ngẫu nhiên tới khi gặp bài tập có đủ câu chơi nhanh.
    const tron = ung.sort(() => Math.random() - 0.5).slice(0, 8);
    const hs = await this.hoSo([...new Set(tron.map((a) => Number(a.childId)))]);
    for (const a of tron) {
      const h = hs.get(Number(a.childId));
      if (!h || anXepHang(h.prefsJson)) continue;
      const cau = await this.cauHoi(Number(a.lessonId), a.exerciseNumber);
      if (cau.length < 4) continue;
      const tl: { quizId: string; isCorrect: number }[] = await this.ds.query('SELECT quizId, isCorrect FROM attempt_answers WHERE attemptId = ?', [a.id]);
      const lesson = (await this.ds.query('SELECT title FROM lessons WHERE id = ?', [a.lessonId]))[0];
      return {
        khoa: { slug: k.slug, title: k.title },
        bai: { lessonId: Number(a.lessonId), title: lesson?.title ?? '', exerciseNumber: a.exerciseNumber },
        cau,
        doiThu: {
          loai: 'bong' as const,
          ten: tenHienThi(h.nickname, h.fullName),
          avatarUrl: anhHopLe(h.avatarUrl),
          tiLeDung: a.totalQuestions ? a.correctCount / a.totalQuestions : 0.7,
          giayMoiCau: giayMoiCau(a.timeSpentSec, a.totalQuestions),
          dungSai: Object.fromEntries(tl.map((x) => [String(x.quizId), !!Number(x.isCorrect)])),
        },
      };
    }
    // Không có lượt nào dùng được → Bạn Robot trên một bài tập ngẫu nhiên đủ câu.
    const bt = await this.ds.query(
      `SELECT q.lessonId, q.exerciseNumber, MAX(l.title) title FROM quizzes q JOIN lessons l ON l.id = q.lessonId
        WHERE l.courseId = ? AND q.isActive = 1 AND q.questionType IN ('single_choice', 'true_false')
        GROUP BY q.lessonId, q.exerciseNumber HAVING COUNT(*) >= 4 ORDER BY RAND() LIMIT 5`,
      [k.id],
    );
    for (const b of bt) {
      const cau = await this.cauHoi(Number(b.lessonId), Number(b.exerciseNumber));
      if (cau.length < 4) continue;
      return {
        khoa: { slug: k.slug, title: k.title },
        bai: { lessonId: Number(b.lessonId), title: b.title, exerciseNumber: Number(b.exerciseNumber) },
        cau,
        doiThu: { loai: 'robot' as const, ten: 'Bạn Robot', avatarUrl: null, tiLeDung: 0.7, giayMoiCau: 6, dungSai: {} as Record<string, boolean> },
      };
    }
    throw new NotFoundException('Khoá này chưa có câu hỏi trắc nghiệm để thi đấu');
  }
}
