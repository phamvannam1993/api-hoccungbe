/* Tiếng Việt lớp 5 — Kết nối tri thức với cuộc sống: khung khoá học (2 tập, 8 chủ điểm, 66 bài).
 * Danh sách bài theo mục lục SGK (ảnh người dùng gửi 07/12/2026). Câu hỏi soạn theo chủ điểm ở tv5/chu-de-*.ts; hàm soạn câu dùng chung tv4/khung. */
import { bai, type LessonSeed } from '../tv4/khung';

export const LESSONS: LessonSeed[] = [
  // ═══ Tập 1 — Chủ điểm: Thế giới tuổi thơ ═══
  bai(1, 1, 'Thanh âm của gió', 't1-thanh-am-cua-gio', 'Bé đọc bài "Thanh âm của gió" (chủ điểm Thế giới tuổi thơ).'),
  bai(2, 2, 'Cánh đồng hoa', 't1-canh-dong-hoa', 'Bé đọc bài "Cánh đồng hoa" (chủ điểm Thế giới tuổi thơ).'),
  bai(3, 3, 'Tuổi Ngựa', 't1-tuoi-ngua', 'Bé đọc bài "Tuổi Ngựa" (chủ điểm Thế giới tuổi thơ).'),
  bai(4, 4, 'Bến sông tuổi thơ', 't1-ben-song-tuoi-tho', 'Bé đọc bài "Bến sông tuổi thơ" (chủ điểm Thế giới tuổi thơ).'),
  bai(5, 5, 'Tiếng hạt nảy mầm', 't1-tieng-hat-nay-mam', 'Bé đọc bài "Tiếng hạt nảy mầm" (chủ điểm Thế giới tuổi thơ).'),
  bai(6, 6, 'Ngôi sao sân cỏ', 't1-ngoi-sao-san-co', 'Bé đọc bài "Ngôi sao sân cỏ" (chủ điểm Thế giới tuổi thơ).'),
  bai(7, 7, 'Bộ sưu tập độc đáo', 't1-bo-suu-tap-doc-dao', 'Bé đọc bài "Bộ sưu tập độc đáo" (chủ điểm Thế giới tuổi thơ).'),
  bai(8, 8, 'Hành tinh kì lạ', 't1-hanh-tinh-ki-la', 'Bé đọc bài "Hành tinh kì lạ" (chủ điểm Thế giới tuổi thơ).'),
  // ═══ Tập 1 — Chủ điểm: Thiên nhiên kì thú ═══
  bai(9, 9, 'Trước cổng trời', 't1-truoc-cong-troi', 'Bé đọc bài "Trước cổng trời" (chủ điểm Thiên nhiên kì thú).'),
  bai(10, 10, 'Kì diệu rừng xanh', 't1-ki-dieu-rung-xanh', 'Bé đọc bài "Kì diệu rừng xanh" (chủ điểm Thiên nhiên kì thú).'),
  bai(11, 11, 'Hang Sơn Đoòng - Những điều kì thú', 't1-hang-son-doong-nhung-dieu-ki-thu', 'Bé đọc bài "Hang Sơn Đoòng - Những điều kì thú" (chủ điểm Thiên nhiên kì thú).'),
  bai(12, 12, 'Những hòn đảo trên vịnh Hạ Long', 't1-nhung-hon-dao-tren-vinh-ha-long', 'Bé đọc bài "Những hòn đảo trên vịnh Hạ Long" (chủ điểm Thiên nhiên kì thú).'),
  bai(13, 13, 'Mầm non', 't1-mam-non', 'Bé đọc bài "Mầm non" (chủ điểm Thiên nhiên kì thú).'),
  bai(14, 14, 'Những ngọn núi nóng rẫy', 't1-nhung-ngon-nui-nong-ray', 'Bé đọc bài "Những ngọn núi nóng rẫy" (chủ điểm Thiên nhiên kì thú).'),
  bai(15, 15, 'Bài ca về mặt trời', 't1-bai-ca-ve-mat-troi', 'Bé đọc bài "Bài ca về mặt trời" (chủ điểm Thiên nhiên kì thú).'),
  bai(16, 16, 'Xin chào, Xa-ha-ra', 't1-xin-chao-xa-ha-ra', 'Bé đọc bài "Xin chào, Xa-ha-ra" (chủ điểm Thiên nhiên kì thú).'),
  bai(17, null, 'Ôn tập và đánh giá giữa học kì I', 't1-on-tap-giua-hoc-ki-1', 'Bé ôn tập và tự đánh giá kiến thức nửa đầu học kì I.', 'quiz'),
  // ═══ Tập 1 — Chủ điểm: Trên con đường học tập ═══
  bai(18, 17, 'Thư gửi các học sinh', 't1-thu-gui-cac-hoc-sinh', 'Bé đọc bài "Thư gửi các học sinh" (chủ điểm Trên con đường học tập).'),
  bai(19, 18, 'Tấm gương tự học', 't1-tam-guong-tu-hoc', 'Bé đọc bài "Tấm gương tự học" (chủ điểm Trên con đường học tập).'),
  bai(20, 19, 'Trải nghiệm để sáng tạo', 't1-trai-nghiem-de-sang-tao', 'Bé đọc bài "Trải nghiệm để sáng tạo" (chủ điểm Trên con đường học tập).'),
  bai(21, 20, 'Khổ luyện thành tài', 't1-kho-luyen-thanh-tai', 'Bé đọc bài "Khổ luyện thành tài" (chủ điểm Trên con đường học tập).'),
  bai(22, 21, 'Thế giới trong trang sách', 't1-the-gioi-trong-trang-sach', 'Bé đọc bài "Thế giới trong trang sách" (chủ điểm Trên con đường học tập).'),
  bai(23, 22, 'Từ những câu chuyện ấu thơ', 't1-tu-nhung-cau-chuyen-au-tho', 'Bé đọc bài "Từ những câu chuyện ấu thơ" (chủ điểm Trên con đường học tập).'),
  bai(24, 23, 'Giới thiệu sách Dế Mèn phiêu lưu kí', 't1-gioi-thieu-sach-de-men-phieu-luu-ki', 'Bé đọc bài "Giới thiệu sách Dế Mèn phiêu lưu kí" (chủ điểm Trên con đường học tập).'),
  bai(25, 24, 'Tinh thần học tập của nhà Phi-lít', 't1-tinh-than-hoc-tap-cua-nha-phi-lit', 'Bé đọc bài "Tinh thần học tập của nhà Phi-lít" (chủ điểm Trên con đường học tập).'),
  // ═══ Tập 1 — Chủ điểm: Nghệ thuật muôn màu ═══
  bai(26, 25, 'Tiếng đàn ba-la-lai-ca trên sông Đà', 't1-tieng-dan-ba-la-lai-ca-tren-song-da', 'Bé đọc bài "Tiếng đàn ba-la-lai-ca trên sông Đà" (chủ điểm Nghệ thuật muôn màu).'),
  bai(27, 26, 'Trí tưởng tượng phong phú', 't1-tri-tuong-tuong-phong-phu', 'Bé đọc bài "Trí tưởng tượng phong phú" (chủ điểm Nghệ thuật muôn màu).'),
  bai(28, 27, 'Tranh làng Hồ', 't1-tranh-lang-ho', 'Bé đọc bài "Tranh làng Hồ" (chủ điểm Nghệ thuật muôn màu).'),
  bai(29, 28, 'Tập hát quan họ', 't1-tap-hat-quan-ho', 'Bé đọc bài "Tập hát quan họ" (chủ điểm Nghệ thuật muôn màu).'),
  bai(30, 29, 'Phim hoạt hình Chú ốc sên bay', 't1-phim-hoat-hinh-chu-oc-sen-bay', 'Bé đọc bài "Phim hoạt hình Chú ốc sên bay" (chủ điểm Nghệ thuật muôn màu).'),
  bai(31, 30, 'Nghệ thuật múa ba lê', 't1-nghe-thuat-mua-ba-le', 'Bé đọc bài "Nghệ thuật múa ba lê" (chủ điểm Nghệ thuật muôn màu).'),
  bai(32, 31, 'Một ngôi chùa độc đáo', 't1-mot-ngoi-chua-doc-dao', 'Bé đọc bài "Một ngôi chùa độc đáo" (chủ điểm Nghệ thuật muôn màu).'),
  bai(33, 32, 'Sự tích chú Tễu', 't1-su-tich-chu-teu', 'Bé đọc bài "Sự tích chú Tễu" (chủ điểm Nghệ thuật muôn màu).'),
  bai(34, null, 'Ôn tập và đánh giá cuối học kì I', 't1-on-tap-cuoi-hoc-ki-1', 'Bé ôn tập và tự đánh giá kiến thức học kì I.', 'quiz'),
  // ═══ Tập 2 — Chủ điểm: Vẻ đẹp cuộc sống ═══
  bai(35, 1, 'Tiếng hát của người đá', 't2-tieng-hat-cua-nguoi-da', 'Bé đọc bài "Tiếng hát của người đá" (chủ điểm Vẻ đẹp cuộc sống).'),
  bai(36, 2, 'Khúc hát ru những em bé lớn trên lưng mẹ', 't2-khuc-hat-ru-nhung-em-be-lon-tren-lung-me', 'Bé đọc bài "Khúc hát ru những em bé lớn trên lưng mẹ" (chủ điểm Vẻ đẹp cuộc sống).'),
  bai(37, 3, 'Hạt gạo làng ta', 't2-hat-gao-lang-ta', 'Bé đọc bài "Hạt gạo làng ta" (chủ điểm Vẻ đẹp cuộc sống).'),
  bai(38, 4, 'Hộp quà màu thiên thanh', 't2-hop-qua-mau-thien-thanh', 'Bé đọc bài "Hộp quà màu thiên thanh" (chủ điểm Vẻ đẹp cuộc sống).'),
  bai(39, 5, 'Giỏ hoa tháng Năm', 't2-gio-hoa-thang-nam', 'Bé đọc bài "Giỏ hoa tháng Năm" (chủ điểm Vẻ đẹp cuộc sống).'),
  bai(40, 6, 'Thư của bố', 't2-thu-cua-bo', 'Bé đọc bài "Thư của bố" (chủ điểm Vẻ đẹp cuộc sống).'),
  bai(41, 7, 'Đoàn thuyền đánh cá', 't2-doan-thuyen-danh-ca', 'Bé đọc bài "Đoàn thuyền đánh cá" (chủ điểm Vẻ đẹp cuộc sống).'),
  bai(42, 8, 'Khu rừng của Mát', 't2-khu-rung-cua-mat', 'Bé đọc bài "Khu rừng của Mát" (chủ điểm Vẻ đẹp cuộc sống).'),
  // ═══ Tập 2 — Chủ điểm: Hương sắc trăm miền ═══
  bai(43, 9, 'Hội thổi cơm thi ở Đồng Vân', 't2-hoi-thoi-com-thi-o-dong-van', 'Bé đọc bài "Hội thổi cơm thi ở Đồng Vân" (chủ điểm Hương sắc trăm miền).'),
  bai(44, 10, 'Những búp chè trên cây cổ thụ', 't2-nhung-bup-che-tren-cay-co-thu', 'Bé đọc bài "Những búp chè trên cây cổ thụ" (chủ điểm Hương sắc trăm miền).'),
  bai(45, 11, 'Hương cốm mùa thu', 't2-huong-com-mua-thu', 'Bé đọc bài "Hương cốm mùa thu" (chủ điểm Hương sắc trăm miền).'),
  bai(46, 12, 'Vũ điệu trên nền thổ cẩm', 't2-vu-dieu-tren-nen-tho-cam', 'Bé đọc bài "Vũ điệu trên nền thổ cẩm" (chủ điểm Hương sắc trăm miền).'),
  bai(47, 13, 'Đàn t\'rưng - tiếng ca đại ngàn', 't2-dan-t-rung-tieng-ca-dai-ngan', 'Bé đọc bài "Đàn t\'rưng - tiếng ca đại ngàn" (chủ điểm Hương sắc trăm miền).'),
  bai(48, 14, 'Đường quê Đồng Tháp Mười', 't2-duong-que-dong-thap-muoi', 'Bé đọc bài "Đường quê Đồng Tháp Mười" (chủ điểm Hương sắc trăm miền).'),
  bai(49, 15, 'Xuồng ba lá quê tôi', 't2-xuong-ba-la-que-toi', 'Bé đọc bài "Xuồng ba lá quê tôi" (chủ điểm Hương sắc trăm miền).'),
  bai(50, 16, 'Về thăm Đất Mũi', 't2-ve-tham-dat-mui', 'Bé đọc bài "Về thăm Đất Mũi" (chủ điểm Hương sắc trăm miền).'),
  bai(51, null, 'Ôn tập và đánh giá giữa học kì II', 't2-on-tap-giua-hoc-ki-2', 'Bé ôn tập và tự đánh giá kiến thức nửa đầu học kì II.', 'quiz'),
  // ═══ Tập 2 — Chủ điểm: Tiếp bước cha ông ═══
  bai(52, 17, 'Nghìn năm văn hiến', 't2-nghin-nam-van-hien', 'Bé đọc bài "Nghìn năm văn hiến" (chủ điểm Tiếp bước cha ông).'),
  bai(53, 18, 'Người thầy của muôn đời', 't2-nguoi-thay-cua-muon-doi', 'Bé đọc bài "Người thầy của muôn đời" (chủ điểm Tiếp bước cha ông).'),
  bai(54, 19, 'Danh y Tuệ Tĩnh', 't2-danh-y-tue-tinh', 'Bé đọc bài "Danh y Tuệ Tĩnh" (chủ điểm Tiếp bước cha ông).'),
  bai(55, 20, 'Cụ Đồ Chiểu', 't2-cu-do-chieu', 'Bé đọc bài "Cụ Đồ Chiểu" (chủ điểm Tiếp bước cha ông).'),
  bai(56, 21, 'Anh hùng Lao động Trần Đại Nghĩa', 't2-anh-hung-lao-dong-tran-dai-nghia', 'Bé đọc bài "Anh hùng Lao động Trần Đại Nghĩa" (chủ điểm Tiếp bước cha ông).'),
  bai(57, 22, 'Bộ đội về làng', 't2-bo-doi-ve-lang', 'Bé đọc bài "Bộ đội về làng" (chủ điểm Tiếp bước cha ông).'),
  bai(58, 23, 'Về ngôi nhà đang xây', 't2-ve-ngoi-nha-dang-xay', 'Bé đọc bài "Về ngôi nhà đang xây" (chủ điểm Tiếp bước cha ông).'),
  bai(59, 24, 'Việt Nam quê hương ta', 't2-viet-nam-que-huong-ta', 'Bé đọc bài "Việt Nam quê hương ta" (chủ điểm Tiếp bước cha ông).'),
  // ═══ Tập 2 — Chủ điểm: Thế giới của chúng ta ═══
  bai(60, 25, 'Bài ca trái đất', 't2-bai-ca-trai-dat', 'Bé đọc bài "Bài ca trái đất" (chủ điểm Thế giới của chúng ta).'),
  bai(61, 26, 'Những con hạc giấy', 't2-nhung-con-hac-giay', 'Bé đọc bài "Những con hạc giấy" (chủ điểm Thế giới của chúng ta).'),
  bai(62, 27, 'Một người hùng thầm lặng', 't2-mot-nguoi-hung-tham-lang', 'Bé đọc bài "Một người hùng thầm lặng" (chủ điểm Thế giới của chúng ta).'),
  bai(63, 28, 'Giờ Trái Đất', 't2-gio-trai-dat', 'Bé đọc bài "Giờ Trái Đất" (chủ điểm Thế giới của chúng ta).'),
  bai(64, 29, 'Điện thoại di động', 't2-dien-thoai-di-dong', 'Bé đọc bài "Điện thoại di động" (chủ điểm Thế giới của chúng ta).'),
  bai(65, 30, 'Thành phố thông minh Mát-xđa', 't2-thanh-pho-thong-minh-mat-xda', 'Bé đọc bài "Thành phố thông minh Mát-xđa" (chủ điểm Thế giới của chúng ta).'),
  bai(66, null, 'Ôn tập và đánh giá cuối năm học', 't2-on-tap-cuoi-nam-hoc', 'Bé ôn tập và tự đánh giá toàn bộ kiến thức Tiếng Việt lớp 5.', 'quiz'),
];

export const VOLUMES = [
  { name: 'TIẾNG VIỆT LỚP 5 - TẬP 1', sortOrder: 1, minOrder: 1, maxOrder: 34 },
  { name: 'TIẾNG VIỆT LỚP 5 - TẬP 2', sortOrder: 2, minOrder: 35, maxOrder: 66 },
];
export const TOPICS = [
  { name: 'Thế giới tuổi thơ', vol: 0, sortOrder: 1, minOrder: 1, maxOrder: 8 },
  { name: 'Thiên nhiên kì thú', vol: 0, sortOrder: 2, minOrder: 9, maxOrder: 17 },
  { name: 'Trên con đường học tập', vol: 0, sortOrder: 3, minOrder: 18, maxOrder: 25 },
  { name: 'Nghệ thuật muôn màu', vol: 0, sortOrder: 4, minOrder: 26, maxOrder: 34 },
  { name: 'Vẻ đẹp cuộc sống', vol: 1, sortOrder: 1, minOrder: 35, maxOrder: 42 },
  { name: 'Hương sắc trăm miền', vol: 1, sortOrder: 2, minOrder: 43, maxOrder: 51 },
  { name: 'Tiếp bước cha ông', vol: 1, sortOrder: 3, minOrder: 52, maxOrder: 59 },
  { name: 'Thế giới của chúng ta', vol: 1, sortOrder: 4, minOrder: 60, maxOrder: 66 },
];
