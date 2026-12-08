/* Seed khoá Tiếng Việt lớp 4 — Kết nối tri thức (2 tập, 8 chủ điểm, 66 bài; mỗi bài 3 bài tập × 10 câu).
 *
 *   npx tsx src/database/seed-tieng-viet-lop4.ts              # CHẠY KHÔ: kiểm câu hỏi, in số lượng — không ghi DB
 *   npx tsx src/database/seed-tieng-viet-lop4.ts --that       # GHI: khoá, tập, chủ điểm, bài học; câu hỏi cho bài CHƯA có câu hỏi
 *   npx tsx src/database/seed-tieng-viet-lop4.ts --that --ghi-de   # … và thay câu hỏi của các bài đã có (mất id câu cũ)
 *
 * Khác seed lớp 3 (xoá rồi tạo lại mọi bài): bài học thêm / cập nhật THEO SLUG, không xoá — id bài giữ nguyên khi soạn thêm chủ
 * điểm sau, tiến độ của bé không mất. Câu hỏi soạn từng chủ điểm ở tv4/chu-de-*.ts; chủ điểm chưa soạn thì bài vẫn hiện (chưa có
 * bài tập). Khoá mới tạo để isPublished = 0 cho tới khi soạn đủ (bật bằng --cong-khai).
 */
import { seedKhoaTV } from './seed-tieng-viet-chung';
import { LESSONS, TOPICS, VOLUMES } from './tv4/khung';
import { CHU_DE_1 } from './tv4/chu-de-1';
import { CHU_DE_2 } from './tv4/chu-de-2';
import { CHU_DE_3 } from './tv4/chu-de-3';
import { CHU_DE_4 } from './tv4/chu-de-4';
import { CHU_DE_5 } from './tv4/chu-de-5';
import { CHU_DE_6 } from './tv4/chu-de-6';
import { CHU_DE_7 } from './tv4/chu-de-7';
import { CHU_DE_8 } from './tv4/chu-de-8';

seedKhoaTV({
  slug: 'tieng-viet-lop-4', ten: 'Tiếng Việt lớp 4', tuoi: [9, 10],
  moTaNgan: 'Đọc hiểu, luyện từ và câu Tiếng Việt lớp 4 - Kết nối tri thức',
  LESSONS, VOLUMES, TOPICS,
  QUIZZES: { ...CHU_DE_1, ...CHU_DE_2, ...CHU_DE_3, ...CHU_DE_4, ...CHU_DE_5, ...CHU_DE_6, ...CHU_DE_7, ...CHU_DE_8 },
});
