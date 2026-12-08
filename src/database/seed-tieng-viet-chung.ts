/* Seed khoá Tiếng Việt (lớp 4, lớp 5 — sách Kết nối tri thức) dùng chung: chạy khô mặc định, --that ghi, --ghi-de thay câu cũ,
 * --cong-khai bật khoá. Bài học thêm / cập nhật THEO SLUG, không xoá — id bài giữ nguyên, tiến độ của bé không mất. */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { kiemBai, type LessonSeed, type QSeed } from './tv4/khung';

dotenv.config({ path: path.join(__dirname, '../../.env') });

type Vol = {
  name: string;
  sortOrder: number;
  minOrder: number;
  maxOrder: number;
};
type Topic = Vol & { vol: number };
export type KhoaTV = {
  slug: string;
  ten: string;
  moTaNgan: string;
  tuoi: [number, number];
  LESSONS: LessonSeed[];
  VOLUMES: Vol[];
  TOPICS: Topic[];
  QUIZZES: Record<string, QSeed[]>;
};

export function seedKhoaTV(k: KhoaTV) {
  const { slug: COURSE_SLUG, ten: TEN, LESSONS, VOLUMES, TOPICS, QUIZZES } = k;
  const that = process.argv.includes('--that');
  const ghiDe = process.argv.includes('--ghi-de');
  const congKhai = process.argv.includes('--cong-khai');

  function kiem(): number {
    const slugs = new Set(LESSONS.map((l) => l.slug));
    const loi: string[] = [];
    if (slugs.size !== LESSONS.length) loi.push('slug bài trùng');
    if (new Set(LESSONS.map((l) => l.sortOrder)).size !== LESSONS.length)
      loi.push('sortOrder trùng');
    for (const [slug, qs] of Object.entries(QUIZZES)) {
      if (!slugs.has(slug)) loi.push(`câu hỏi cho slug không có: ${slug}`);
      loi.push(...kiemBai(slug, qs));
    }
    for (const l of loi) console.log('  ✗', l);
    return loi.length;
  }

  async function seed() {
    const soBaiCo = Object.keys(QUIZZES).length;
    const soCau = Object.values(QUIZZES).reduce((s, q) => s + q.length, 0);
    console.log(
      `${TEN}: ${LESSONS.length} bài · ${VOLUMES.length} tập · ${TOPICS.length} chủ điểm · câu hỏi đã soạn: ${soBaiCo} bài / ${soCau} câu`,
    );
    const dapAn: Record<string, number> = {};
    for (const q of Object.values(QUIZZES).flat())
      if (q.type === 'single_choice')
        dapAn[String(q.ans)] = (dapAn[String(q.ans)] ?? 0) + 1;
    console.log('  đáp án đúng theo vị trí:', JSON.stringify(dapAn));
    const soLoi = kiem();
    if (soLoi) {
      console.log(`\n  ${soLoi} lỗi — sửa rồi chạy lại.`);
      process.exit(1);
    }
    console.log('  ✓ câu hỏi hợp lệ');
    if (!that) {
      console.log('\n  (CHẠY KHÔ — chưa ghi gì. Thêm --that để ghi DB.)');
      return;
    }

    const ds = new DataSource({
      type: 'mysql',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      entities: [],
      synchronize: false,
    });
    await ds.initialize();
    const qr = ds.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();
    try {
      const adminId: number =
        (await qr.query('SELECT id FROM users LIMIT 1'))[0]?.id ?? 1;
      const moTa = `Khóa học ${TEN} bám sát SGK Kết nối tri thức: 2 tập, 8 chủ điểm, ${LESSONS.length} bài học. Mỗi bài có bài tập Dễ, Trung bình, Khó (10 câu mỗi mức).`;
      const co = await qr.query('SELECT id FROM courses WHERE slug = ?', [
        COURSE_SLUG,
      ]);
      let courseId: number;
      if (co.length) {
        courseId = co[0].id;
        await qr.query(
          `UPDATE courses SET title=?, description=?, totalLessons=?, estimatedMinutes=?${congKhai ? ', isPublished=1' : ''}, updatedAt=NOW() WHERE id=?`,
          [TEN, moTa, LESSONS.length, LESSONS.length * 20, courseId],
        );
      } else {
        const r = await qr.query(
          `INSERT INTO courses (title, slug, shortDescription, description, courseType, difficultyLevel, targetAgeMin, targetAgeMax, totalLessons, estimatedMinutes, isPublished, isFree, price, createdById, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, 'language', 'intermediate', ?, ?, ?, ?, ?, 0, 99000, ?, NOW(), NOW())`,
          [
            TEN,
            COURSE_SLUG,
            k.moTaNgan,
            moTa,
            k.tuoi[0],
            k.tuoi[1],
            LESSONS.length,
            LESSONS.length * 20,
            congKhai ? 1 : 0,
            adminId,
          ],
        );
        courseId = r.insertId;
      }
      console.log(`  khoá id=${courseId}`);

      // Tập, chủ điểm: thêm nếu chưa có (theo tên), không xoá.
      const volIds: number[] = [];
      for (const v of VOLUMES) {
        const r = await qr.query(
          'SELECT id FROM volumes WHERE courseId=? AND name=?',
          [courseId, v.name],
        );
        volIds.push(
          r[0]?.id ??
            (
              await qr.query(
                'INSERT INTO volumes (courseId, name, sortOrder, createdAt, updatedAt) VALUES (?, ?, ?, NOW(), NOW())',
                [courseId, v.name, v.sortOrder],
              )
            ).insertId,
        );
      }
      const topicIds: number[] = [];
      for (const t of TOPICS) {
        const r = await qr.query(
          'SELECT id FROM topics WHERE courseId=? AND name=?',
          [courseId, t.name],
        );
        topicIds.push(
          r[0]?.id ??
            (
              await qr.query(
                'INSERT INTO topics (courseId, volumeId, name, sortOrder, createdAt, updatedAt) VALUES (?, ?, ?, ?, NOW(), NOW())',
                [courseId, volIds[t.vol], t.name, t.sortOrder],
              )
            ).insertId,
        );
      }

      // Bài học: theo slug — có thì cập nhật, chưa có thì thêm.
      const idBai: Record<string, number> = {};
      for (const l of LESSONS) {
        const vol =
          volIds[
            VOLUMES.findIndex(
              (v) => l.sortOrder >= v.minOrder && l.sortOrder <= v.maxOrder,
            )
          ];
        const top =
          topicIds[
            TOPICS.findIndex(
              (t) => l.sortOrder >= t.minOrder && l.sortOrder <= t.maxOrder,
            )
          ];
        const r = await qr.query(
          'SELECT id FROM lessons WHERE courseId=? AND slug=?',
          [courseId, l.slug],
        );
        if (r.length) {
          idBai[l.slug] = r[0].id;
          await qr.query(
            'UPDATE lessons SET volumeId=?, topicId=?, title=?, content=?, lessonType=?, sortOrder=?, durationMinutes=?, updatedAt=NOW() WHERE id=?',
            [
              vol,
              top,
              l.title,
              l.content,
              l.lessonType,
              l.sortOrder,
              l.durationMinutes,
              r[0].id,
            ],
          );
        } else {
          idBai[l.slug] = (
            await qr.query(
              `INSERT INTO lessons (courseId, volumeId, topicId, title, slug, content, lessonType, sortOrder, durationMinutes, isPreview, isPublished, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW())`,
              [
                courseId,
                vol,
                top,
                l.title,
                l.slug,
                l.content,
                l.lessonType,
                l.sortOrder,
                l.durationMinutes,
                l.sortOrder <= 2 ? 1 : 0,
              ],
            )
          ).insertId;
        }
      }

      let them = 0,
        boQua = 0;
      for (const [slug, qs] of Object.entries(QUIZZES)) {
        const lessonId = idBai[slug];
        const dem = (
          await qr.query('SELECT COUNT(*) n FROM quizzes WHERE lessonId=?', [
            lessonId,
          ])
        )[0].n;
        if (Number(dem) && !ghiDe) {
          boQua++;
          continue;
        }
        if (Number(dem))
          await qr.query('DELETE FROM quizzes WHERE lessonId=?', [lessonId]);
        const thuTu: Record<number, number> = {};
        for (const q of qs) {
          thuTu[q.ex] = (thuTu[q.ex] ?? 0) + 1;
          await qr.query(
            `INSERT INTO quizzes (lessonId, exerciseNumber, questionType, questionText, optionsJson, correctAnswerJson, difficultyLevel, explanation, points, sortOrder, isActive, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 10, ?, 1, NOW(), NOW())`,
            [
              lessonId,
              q.ex,
              q.type,
              q.text,
              q.opts != null ? JSON.stringify(q.opts) : null,
              JSON.stringify(q.ans),
              q.diff,
              q.expl ?? null,
              thuTu[q.ex],
            ],
          );
          them++;
        }
      }
      await qr.commitTransaction();
      console.log(
        `  ✓ ${LESSONS.length} bài học · thêm ${them} câu hỏi · bỏ qua ${boQua} bài đã có câu hỏi${boQua ? ' (--ghi-de để thay)' : ''}`,
      );
    } catch (e) {
      await qr.rollbackTransaction();
      throw e;
    } finally {
      await qr.release();
      await ds.destroy();
    }
  }

  return seed().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
