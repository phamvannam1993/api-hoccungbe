/* Seed khoá Tiếng Việt lớp 5 — Kết nối tri thức (2 tập, 8 chủ điểm, 66 bài; mỗi bài 3 bài tập × 10 câu).
 *
 *   npx tsx src/database/seed-tieng-viet-lop5.ts                    # CHẠY KHÔ: kiểm câu hỏi — không ghi DB
 *   npx tsx src/database/seed-tieng-viet-lop5.ts --that --cong-khai  # ghi + bật khoá
 */
import { seedKhoaTV } from './seed-tieng-viet-chung';
import { LESSONS, TOPICS, VOLUMES } from './tv5/khung';
import { CHU_DE_1 } from './tv5/chu-de-1';
import { CHU_DE_2 } from './tv5/chu-de-2';
import { CHU_DE_3 } from './tv5/chu-de-3';
import { CHU_DE_4 } from './tv5/chu-de-4';
import { CHU_DE_5 } from './tv5/chu-de-5';
import { CHU_DE_6 } from './tv5/chu-de-6';
import { CHU_DE_7 } from './tv5/chu-de-7';
import { CHU_DE_8 } from './tv5/chu-de-8';

seedKhoaTV({
  slug: 'tieng-viet-lop-5', ten: 'Tiếng Việt lớp 5', tuoi: [10, 11],
  moTaNgan: 'Đọc hiểu, luyện từ và câu Tiếng Việt lớp 5 - Kết nối tri thức',
  LESSONS, VOLUMES, TOPICS,
  QUIZZES: { ...CHU_DE_1, ...CHU_DE_2, ...CHU_DE_3, ...CHU_DE_4, ...CHU_DE_5, ...CHU_DE_6, ...CHU_DE_7, ...CHU_DE_8 },
});
