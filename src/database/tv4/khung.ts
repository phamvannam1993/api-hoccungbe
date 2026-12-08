/* Tiếng Việt lớp 4 — Kết nối tri thức với cuộc sống: khung khoá học (2 tập, 8 chủ điểm, 66 bài) + hàm soạn câu hỏi.
 * Danh sách bài theo mục lục SGK (ảnh người dùng gửi 07/12/2026). Câu hỏi soạn theo từng chủ điểm ở tv4/chu-de-*.ts.
 * Mỗi bài: bài tập 1 = Dễ, 2 = Trung bình, 3 = Khó; 10 câu mỗi bài tập (như Tiếng Việt lớp 3). */

export type Diff = 'easy' | 'medium' | 'hard';
export type QSeed = { ex: number; type: 'single_choice' | 'true_false' | 'fill_blank'; text: string; opts: unknown; ans: unknown; diff: Diff; expl?: string };
export type LessonSeed = { title: string; slug: string; lessonType: 'story' | 'quiz'; sortOrder: number; durationMinutes: number; content: string };

const MUC: Record<number, Diff> = { 1: 'easy', 2: 'medium', 3: 'hard' };
/** Băm chuỗi → số (vị trí đáp án đúng cố định giữa các lần chạy seed). */
const bam = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
/** Vị trí (0-based) đặt đáp án đúng cho câu `text` có `n` lựa chọn — dùng chung cho seed lớp 3, lớp 4. */
export const viTriDapAn = (text: string, n: number) => bam(text) % n;

/**
 * Trắc nghiệm một đáp án: `lc[0]` là đáp án ĐÚNG, còn lại là nhiễu. Trang làm bài KHÔNG xáo lựa chọn — nên đặt đáp án đúng ở vị trí
 * khác nhau theo câu (băm nội dung câu), không để luôn ở A như khoá lớp 3.
 */
export const sc = (ex: number, text: string, lc: string[], expl?: string): QSeed => {
  const n = lc.length;
  const vt = viTriDapAn(text, n);
  const ds = [...lc.slice(1)];
  ds.splice(vt, 0, lc[0]);
  return { ex, diff: MUC[ex], type: 'single_choice', text, opts: ds.map((t, i) => ({ key: String.fromCharCode(65 + i), text: t })), ans: String.fromCharCode(65 + vt), expl };
};
/** Đúng / sai. */
export const tf = (ex: number, text: string, dung: boolean, expl?: string): QSeed => ({ ex, diff: MUC[ex], type: 'true_false', text: `${text} Đúng hay sai?`, opts: null, ans: dung, expl });
/** Điền một chỗ trống [b1]. */
export const fb = (ex: number, text: string, dapAn: string, expl?: string): QSeed => ({ ex, diff: MUC[ex], type: 'fill_blank', text, opts: [{ key: 'b1', text: '' }], ans: { b1: dapAn }, expl });

export const bai = (sortOrder: number, so: number | null, ten: string, slug: string, content: string, loai: 'story' | 'quiz' = 'story'): LessonSeed => ({
  title: so ? `Bài ${so}: ${ten}` : ten, slug, lessonType: loai, sortOrder, durationMinutes: loai === 'quiz' ? 30 : 20, content,
});

// sortOrder liên tục toàn khoá. Tập 1: 1–34 (32 bài + 2 ôn tập), Tập 2: 35–66 (30 bài + 2 ôn tập).
export const LESSONS: LessonSeed[] = [
  // ═══ TẬP 1 — Chủ điểm: Mỗi người một vẻ (Bài 1–8) ═══
  bai(1, 1, 'Điều kì diệu', 't1-dieu-ki-dieu', 'Bé đọc bài thơ "Điều kì diệu": mỗi bạn một vẻ, chính sự khác nhau làm nên điều kì diệu. Luyện từ và câu: danh từ.'),
  bai(2, 2, 'Thi nhạc', 't1-thi-nhac', 'Bé đọc bài "Thi nhạc" (chủ điểm Mỗi người một vẻ). Luyện từ và câu: luyện tập về danh từ.'),
  bai(3, 3, 'Anh em sinh đôi', 't1-anh-em-sinh-doi', 'Bé đọc bài "Anh em sinh đôi": hai anh em giống nhau như đúc nhưng mỗi người có nét riêng. Luyện từ và câu: danh từ chung, danh từ riêng.'),
  bai(4, 4, 'Công chúa và người dẫn chuyện', 't1-cong-chua-va-nguoi-dan-chuyen', 'Bé đọc bài "Công chúa và người dẫn chuyện": vai nào trong vở kịch cũng quan trọng. Luyện từ và câu: luyện tập về danh từ.'),
  bai(5, 5, 'Thằn lằn xanh và tắc kè', 't1-than-lan-xanh-va-tac-ke', 'Bé đọc truyện "Thằn lằn xanh và tắc kè": mỗi loài có cách sống riêng. Luyện từ và câu: động từ.'),
  bai(6, 6, 'Nghệ sĩ trống', 't1-nghe-si-trong', 'Bé đọc bài "Nghệ sĩ trống" (chủ điểm Mỗi người một vẻ). Luyện từ và câu: luyện tập về động từ.'),
  bai(7, 7, 'Những bức chân dung', 't1-nhung-buc-chan-dung', 'Bé đọc bài "Những bức chân dung" (chủ điểm Mỗi người một vẻ). Luyện từ và câu: luyện tập về động từ.'),
  bai(8, 8, 'Đò ngang', 't1-do-ngang', 'Bé đọc bài "Đò ngang" (chủ điểm Mỗi người một vẻ). Ôn danh từ, động từ, biện pháp nhân hoá.'),
  // ═══ Chủ điểm: Trải nghiệm và khám phá (Bài 9–16 + ôn tập giữa kì I) ═══
  bai(9, 9, 'Bầu trời trong quả trứng', 't1-bau-troi-trong-qua-trung', 'Bé đọc bài thơ "Bầu trời trong quả trứng" (chủ điểm Trải nghiệm và khám phá).'),
  bai(10, 10, 'Tiếng nói của cỏ cây', 't1-tieng-noi-cua-co-cay', 'Bé đọc bài "Tiếng nói của cỏ cây" (chủ điểm Trải nghiệm và khám phá).'),
  bai(11, 11, 'Tập làm văn', 't1-tap-lam-van', 'Bé đọc bài "Tập làm văn" (chủ điểm Trải nghiệm và khám phá).'),
  bai(12, 12, 'Nhà phát minh 6 tuổi', 't1-nha-phat-minh-6-tuoi', 'Bé đọc bài "Nhà phát minh 6 tuổi" (chủ điểm Trải nghiệm và khám phá).'),
  bai(13, 13, 'Con vẹt xanh', 't1-con-vet-xanh', 'Bé đọc bài "Con vẹt xanh" (chủ điểm Trải nghiệm và khám phá).'),
  bai(14, 14, 'Chân trời cuối phố', 't1-chan-troi-cuoi-pho', 'Bé đọc bài "Chân trời cuối phố" (chủ điểm Trải nghiệm và khám phá).'),
  bai(15, 15, 'Gặt chữ trên non', 't1-gat-chu-tren-non', 'Bé đọc bài thơ "Gặt chữ trên non" (chủ điểm Trải nghiệm và khám phá).'),
  bai(16, 16, 'Trước ngày xa quê', 't1-truoc-ngay-xa-que', 'Bé đọc bài "Trước ngày xa quê" (chủ điểm Trải nghiệm và khám phá).'),
  bai(17, null, 'Ôn tập và đánh giá giữa học kì I', 't1-on-tap-giua-hoc-ki-1', 'Bé ôn tập và tự đánh giá kiến thức Tiếng Việt lớp 4 nửa đầu học kì I.', 'quiz'),
  // ═══ Chủ điểm: Niềm vui sáng tạo (Bài 17–24) ═══
  bai(18, 17, 'Vẽ màu', 't1-ve-mau', 'Bé đọc bài thơ "Vẽ màu" (chủ điểm Niềm vui sáng tạo).'),
  bai(19, 18, 'Đồng cỏ nở hoa', 't1-dong-co-no-hoa', 'Bé đọc bài "Đồng cỏ nở hoa" (chủ điểm Niềm vui sáng tạo).'),
  bai(20, 19, 'Thanh âm của núi', 't1-thanh-am-cua-nui', 'Bé đọc bài "Thanh âm của núi" (chủ điểm Niềm vui sáng tạo).'),
  bai(21, 20, 'Bầu trời mùa thu', 't1-bau-troi-mua-thu', 'Bé đọc bài "Bầu trời mùa thu" (chủ điểm Niềm vui sáng tạo).'),
  bai(22, 21, 'Làm thỏ con bằng giấy', 't1-lam-tho-con-bang-giay', 'Bé đọc bài "Làm thỏ con bằng giấy" (chủ điểm Niềm vui sáng tạo).'),
  bai(23, 22, 'Bức tường có nhiều phép lạ', 't1-buc-tuong-co-nhieu-phep-la', 'Bé đọc bài "Bức tường có nhiều phép lạ" (chủ điểm Niềm vui sáng tạo).'),
  bai(24, 23, 'Bét-tô-ven và bản xô-nát Ánh trăng', 't1-bet-to-ven-va-ban-xo-nat-anh-trang', 'Bé đọc bài "Bét-tô-ven và bản xô-nát Ánh trăng" (chủ điểm Niềm vui sáng tạo).'),
  bai(25, 24, 'Người tìm đường lên các vì sao', 't1-nguoi-tim-duong-len-cac-vi-sao', 'Bé đọc bài "Người tìm đường lên các vì sao" về nhà khoa học Xi-ôn-cốp-xki (chủ điểm Niềm vui sáng tạo).'),
  // ═══ Chủ điểm: Chắp cánh ước mơ (Bài 25–32 + ôn tập cuối kì I) ═══
  bai(26, 25, 'Bay cùng ước mơ', 't1-bay-cung-uoc-mo', 'Bé đọc bài "Bay cùng ước mơ" (chủ điểm Chắp cánh ước mơ).'),
  bai(27, 26, 'Con trai người làm vườn', 't1-con-trai-nguoi-lam-vuon', 'Bé đọc bài "Con trai người làm vườn" (chủ điểm Chắp cánh ước mơ).'),
  bai(28, 27, 'Nếu em có một khu vườn', 't1-neu-em-co-mot-khu-vuon', 'Bé đọc bài "Nếu em có một khu vườn" (chủ điểm Chắp cánh ước mơ).'),
  bai(29, 28, 'Bốn mùa mơ ước', 't1-bon-mua-mo-uoc', 'Bé đọc bài thơ "Bốn mùa mơ ước" (chủ điểm Chắp cánh ước mơ).'),
  bai(30, 29, 'Ở vương quốc tương lai', 't1-o-vuong-quoc-tuong-lai', 'Bé đọc bài "Ở vương quốc tương lai" (chủ điểm Chắp cánh ước mơ).'),
  bai(31, 30, 'Cánh chim nhỏ', 't1-canh-chim-nho', 'Bé đọc bài "Cánh chim nhỏ" (chủ điểm Chắp cánh ước mơ).'),
  bai(32, 31, 'Nếu chúng mình có phép lạ', 't1-neu-chung-minh-co-phep-la', 'Bé đọc bài thơ "Nếu chúng mình có phép lạ" (chủ điểm Chắp cánh ước mơ).'),
  bai(33, 32, 'Anh Ba', 't1-anh-ba', 'Bé đọc bài "Anh Ba" (chủ điểm Chắp cánh ước mơ).'),
  bai(34, null, 'Ôn tập và đánh giá cuối học kì I', 't1-on-tap-cuoi-hoc-ki-1', 'Bé ôn tập và tự đánh giá kiến thức Tiếng Việt lớp 4 học kì I.', 'quiz'),
  // ═══ TẬP 2 — Chủ điểm: Sống để yêu thương (Bài 1–8) ═══
  bai(35, 1, 'Hải Thượng Lãn Ông', 't2-hai-thuong-lan-ong', 'Bé đọc bài "Hải Thượng Lãn Ông" về danh y Lê Hữu Trác (chủ điểm Sống để yêu thương).'),
  bai(36, 2, 'Vệt phấn trên mặt bàn', 't2-vet-phan-tren-mat-ban', 'Bé đọc bài "Vệt phấn trên mặt bàn" (chủ điểm Sống để yêu thương).'),
  bai(37, 3, 'Ông Bụt đã đến', 't2-ong-but-da-den', 'Bé đọc bài "Ông Bụt đã đến" (chủ điểm Sống để yêu thương).'),
  bai(38, 4, 'Quả ngọt cuối mùa', 't2-qua-ngot-cuoi-mua', 'Bé đọc bài thơ "Quả ngọt cuối mùa" (chủ điểm Sống để yêu thương).'),
  bai(39, 5, 'Tờ báo tường của tôi', 't2-to-bao-tuong-cua-toi', 'Bé đọc bài "Tờ báo tường của tôi" (chủ điểm Sống để yêu thương).'),
  bai(40, 6, 'Tiếng ru', 't2-tieng-ru', 'Bé đọc bài thơ "Tiếng ru" (chủ điểm Sống để yêu thương).'),
  bai(41, 7, 'Con muốn làm một cái cây', 't2-con-muon-lam-mot-cai-cay', 'Bé đọc bài "Con muốn làm một cái cây" (chủ điểm Sống để yêu thương).'),
  bai(42, 8, 'Trên khóm tre đầu ngõ', 't2-tren-khom-tre-dau-ngo', 'Bé đọc bài "Trên khóm tre đầu ngõ" (chủ điểm Sống để yêu thương).'),
  // ═══ Chủ điểm: Uống nước nhớ nguồn (Bài 9–16 + ôn tập giữa kì II) ═══
  bai(43, 9, 'Sự tích Con Rồng cháu Tiên', 't2-su-tich-con-rong-chau-tien', 'Bé đọc truyện "Sự tích Con Rồng cháu Tiên": Lạc Long Quân, Âu Cơ và nguồn gốc dân tộc Việt (chủ điểm Uống nước nhớ nguồn).'),
  bai(44, 10, 'Cảm xúc Trường Sa', 't2-cam-xuc-truong-sa', 'Bé đọc bài thơ "Cảm xúc Trường Sa" (chủ điểm Uống nước nhớ nguồn).'),
  bai(45, 11, 'Sáng tháng Năm', 't2-sang-thang-nam', 'Bé đọc bài thơ "Sáng tháng Năm" (chủ điểm Uống nước nhớ nguồn).'),
  bai(46, 12, 'Chàng trai làng Phù Ủng', 't2-chang-trai-lang-phu-ung', 'Bé đọc bài "Chàng trai làng Phù Ủng" về Phạm Ngũ Lão (chủ điểm Uống nước nhớ nguồn).'),
  bai(47, 13, 'Vườn của ông tôi', 't2-vuon-cua-ong-toi', 'Bé đọc bài "Vườn của ông tôi" (chủ điểm Uống nước nhớ nguồn).'),
  bai(48, 14, 'Trong lời mẹ hát', 't2-trong-loi-me-hat', 'Bé đọc bài thơ "Trong lời mẹ hát" (chủ điểm Uống nước nhớ nguồn).'),
  bai(49, 15, 'Người thầy đầu tiên của bố tôi', 't2-nguoi-thay-dau-tien-cua-bo-toi', 'Bé đọc bài "Người thầy đầu tiên của bố tôi" (chủ điểm Uống nước nhớ nguồn).'),
  bai(50, 16, 'Ngựa biên phòng', 't2-ngua-bien-phong', 'Bé đọc bài thơ "Ngựa biên phòng" (chủ điểm Uống nước nhớ nguồn).'),
  bai(51, null, 'Ôn tập và đánh giá giữa học kì II', 't2-on-tap-giua-hoc-ki-2', 'Bé ôn tập và tự đánh giá kiến thức Tiếng Việt lớp 4 nửa đầu học kì II.', 'quiz'),
  // ═══ Chủ điểm: Quê hương trong tôi (Bài 17–24) ═══
  bai(52, 17, 'Cây đa quê hương', 't2-cay-da-que-huong', 'Bé đọc bài "Cây đa quê hương" (chủ điểm Quê hương trong tôi).'),
  bai(53, 18, 'Bước mùa xuân', 't2-buoc-mua-xuan', 'Bé đọc bài thơ "Bước mùa xuân" (chủ điểm Quê hương trong tôi).'),
  bai(54, 19, 'Đi hội Chùa Hương', 't2-di-hoi-chua-huong', 'Bé đọc bài "Đi hội Chùa Hương" (chủ điểm Quê hương trong tôi).'),
  bai(55, 20, 'Chiều ngoại ô', 't2-chieu-ngoai-o', 'Bé đọc bài "Chiều ngoại ô" (chủ điểm Quê hương trong tôi).'),
  bai(56, 21, 'Những cánh buồm', 't2-nhung-canh-buom', 'Bé đọc bài thơ "Những cánh buồm" (chủ điểm Quê hương trong tôi).'),
  bai(57, 22, 'Cái cầu', 't2-cai-cau', 'Bé đọc bài thơ "Cái cầu" (chủ điểm Quê hương trong tôi).'),
  bai(58, 23, 'Đường đi Sa Pa', 't2-duong-di-sa-pa', 'Bé đọc bài "Đường đi Sa Pa": vẻ đẹp của Sa Pa, "món quà tặng diệu kì của thiên nhiên" (chủ điểm Quê hương trong tôi).'),
  bai(59, 24, 'Quê ngoại', 't2-que-ngoai', 'Bé đọc bài "Quê ngoại" (chủ điểm Quê hương trong tôi).'),
  // ═══ Chủ điểm: Vì một thế giới bình yên (Bài 25–30 + ôn tập cuối năm) ═══
  bai(60, 25, 'Khu bảo tồn động vật hoang dã Ngô-rông-gô-rô', 't2-khu-bao-ton-ngo-rong-go-ro', 'Bé đọc bài "Khu bảo tồn động vật hoang dã Ngô-rông-gô-rô" (chủ điểm Vì một thế giới bình yên).'),
  bai(61, 26, 'Ngôi nhà của yêu thương', 't2-ngoi-nha-cua-yeu-thuong', 'Bé đọc bài "Ngôi nhà của yêu thương" (chủ điểm Vì một thế giới bình yên).'),
  bai(62, 27, 'Băng tan', 't2-bang-tan', 'Bé đọc bài "Băng tan" (chủ điểm Vì một thế giới bình yên).'),
  bai(63, 28, 'Chuyến du lịch thú vị', 't2-chuyen-du-lich-thu-vi', 'Bé đọc bài "Chuyến du lịch thú vị" (chủ điểm Vì một thế giới bình yên).'),
  bai(64, 29, 'Lễ hội ở Nhật Bản', 't2-le-hoi-o-nhat-ban', 'Bé đọc bài "Lễ hội ở Nhật Bản" (chủ điểm Vì một thế giới bình yên).'),
  bai(65, 30, 'Ngày hội', 't2-ngay-hoi', 'Bé đọc bài thơ "Ngày hội" (chủ điểm Vì một thế giới bình yên).'),
  bai(66, null, 'Ôn tập và đánh giá cuối năm học', 't2-on-tap-cuoi-nam-hoc', 'Bé ôn tập và tự đánh giá toàn bộ kiến thức Tiếng Việt lớp 4.', 'quiz'),
];

export const VOLUMES = [
  { name: 'TIẾNG VIỆT LỚP 4 - TẬP 1', sortOrder: 1, minOrder: 1, maxOrder: 34 },
  { name: 'TIẾNG VIỆT LỚP 4 - TẬP 2', sortOrder: 2, minOrder: 35, maxOrder: 66 },
];
export const TOPICS = [
  { name: 'Mỗi người một vẻ', vol: 0, sortOrder: 1, minOrder: 1, maxOrder: 8 },
  { name: 'Trải nghiệm và khám phá', vol: 0, sortOrder: 2, minOrder: 9, maxOrder: 17 },
  { name: 'Niềm vui sáng tạo', vol: 0, sortOrder: 3, minOrder: 18, maxOrder: 25 },
  { name: 'Chắp cánh ước mơ', vol: 0, sortOrder: 4, minOrder: 26, maxOrder: 34 },
  { name: 'Sống để yêu thương', vol: 1, sortOrder: 1, minOrder: 35, maxOrder: 42 },
  { name: 'Uống nước nhớ nguồn', vol: 1, sortOrder: 2, minOrder: 43, maxOrder: 51 },
  { name: 'Quê hương trong tôi', vol: 1, sortOrder: 3, minOrder: 52, maxOrder: 59 },
  { name: 'Vì một thế giới bình yên', vol: 1, sortOrder: 4, minOrder: 60, maxOrder: 66 },
];

/** Kiểm câu hỏi của một bài: đủ 3 bài tập × 10 câu, đáp án hợp lệ, lựa chọn không trùng, chỗ trống có [b1]. Trả danh sách lỗi. */
export function kiemBai(slug: string, qs: QSeed[]): string[] {
  const loi: string[] = [];
  for (const ex of [1, 2, 3]) {
    const n = qs.filter((q) => q.ex === ex).length;
    if (n !== 10) loi.push(`${slug}: bài tập ${ex} có ${n} câu (cần 10)`);
  }
  const daCo = new Set<string>();
  for (const q of qs) {
    if (daCo.has(q.text)) loi.push(`${slug}: câu trùng "${q.text}"`);
    daCo.add(q.text);
    if (q.type === 'single_choice') {
      const o = q.opts as { key: string; text: string }[];
      if (o.length < 3) loi.push(`${slug}: ít lựa chọn "${q.text}"`);
      if (new Set(o.map((x) => x.text.trim())).size !== o.length) loi.push(`${slug}: lựa chọn trùng "${q.text}"`);
      if (!o.some((x) => x.key === q.ans)) loi.push(`${slug}: đáp án không có trong lựa chọn "${q.text}"`);
    }
    if (q.type === 'fill_blank' && !q.text.includes('[b1]')) loi.push(`${slug}: thiếu [b1] "${q.text}"`);
    if (q.type === 'fill_blank' && !String((q.ans as { b1: string }).b1).trim()) loi.push(`${slug}: đáp án trống "${q.text}"`);
  }
  return loi;
}
