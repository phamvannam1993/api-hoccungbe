/**
 * Sinh câu hỏi đúng chủ đề cho các bài Toán lớp 3 bị chép trọn từ bài khác (02/12/2026: 14 bài chủ đề
 * có 30/30 câu là câu ôn số đến 1000). Mỗi bài 3 mức × 10 câu, trộn 6 dạng câu; đáp án do code tính.
 */
import type { CauMoi, Kieu, Rng } from './chung';
import { chon, so, tron, vietSo } from './chung';

export type Cau = {
  questionType: Kieu;
  questionText: string;
  optionsJson: unknown;
  correctAnswerJson: unknown;
  explanation: string;
};

const K = ['A', 'B', 'C', 'D'];

/** Trắc nghiệm 1 đáp án: tự bỏ phương án trùng, trộn vị trí. */
function mc(
  r: Rng,
  text: string,
  dung: string,
  nhieu: string[],
  giai: string,
): Cau | null {
  const sai = [...new Set(nhieu.filter((x) => x !== dung))].slice(0, 3);
  if (sai.length < 2) return null;
  const ds = tron(r, [dung, ...sai]);
  const opts: Record<string, string> = {};
  ds.forEach((x, i) => (opts[K[i]] = x));
  return {
    questionType: 'single_choice',
    questionText: text,
    optionsJson: opts,
    correctAnswerJson: K[ds.indexOf(dung)],
    explanation: giai,
  };
}
const ds = (text: string, dung: boolean, giai: string): Cau => ({
  questionType: 'true_false',
  questionText: `Đúng hay sai? ${text}`,
  optionsJson: null,
  correctAnswerJson: dung,
  explanation: giai,
});
const dien = (text: string, gt: string | number, giai: string): Cau => ({
  questionType: 'fill_blank',
  questionText: text,
  optionsJson: [{ key: 'b1', text: '' }],
  correctAnswerJson: { b1: String(gt).replace(/ /g, '') },
  explanation: giai,
});
function nhieuDung(
  r: Rng,
  text: string,
  dung: string[],
  sai: string[],
  giai: string,
): Cau {
  const ds2 = tron(r, [...dung, ...sai]).slice(0, 5);
  const opts: Record<string, string> = {};
  ds2.forEach((x, i) => (opts[String.fromCharCode(65 + i)] = x));
  return {
    questionType: 'multiple_choice',
    questionText: text,
    optionsJson: opts,
    correctAnswerJson: Object.keys(opts).filter((k) => dung.includes(opts[k])),
    explanation: giai,
  };
}
function noi(r: Rng, text: string, cap: [string, string][], giai: string): Cau {
  const opts: Record<string, string> = {};
  const dung: Record<string, string> = {};
  tron(r, cap).forEach(([a, b], i) => {
    opts[K[i]] = a;
    dung[K[i]] = b;
  });
  return {
    questionType: 'matching',
    questionText: text,
    optionsJson: opts,
    correctAnswerJson: dung,
    explanation: giai,
  };
}
function sapXep(r: Rng, text: string, theoThuTu: string[], giai: string): Cau {
  const ds2 = tron(
    r,
    theoThuTu.map((x, i) => ({ x, i })),
  );
  const opts: Record<string, string> = {};
  ds2.forEach((o, i) => (opts[K[i]] = o.x));
  const dung = theoThuTu.map((x) => K[ds2.findIndex((o) => o.x === x)]);
  return {
    questionType: 'sorting',
    questionText: text,
    optionsJson: opts,
    correctAnswerJson: dung,
    explanation: giai,
  };
}
const lech = (r: Rng, n: number, buoc: number[]) =>
  buoc
    .map((b) => n + b)
    .filter((x) => x > 0 && x !== n)
    .map(String);

type Sinh = (r: Rng, muc: 1 | 2 | 3) => Cau | null;

/* ── Bài 13: Tìm thành phần trong phép nhân, phép chia ── */
const B13: Sinh[] = [
  (r) => {
    const a = so(r, 2, 9),
      x = so(r, 2, 10),
      p = a * x;
    return mc(
      r,
      `? × ${a} = ${p}. Số cần điền là:`,
      String(x),
      lech(r, x, [-1, 1, 2, a - x]),
      `Muốn tìm thừa số chưa biết, lấy tích chia cho thừa số đã biết: ${p} : ${a} = ${x}.`,
    );
  },
  (r) => {
    const a = so(r, 2, 9),
      x = so(r, 2, 10),
      p = a * x;
    return dien(
      `${a} × [b1] = ${p}`,
      x,
      `Thừa số chưa biết = tích : thừa số kia = ${p} : ${a} = ${x}.`,
    );
  },
  (r) => {
    const a = so(r, 2, 9),
      c = so(r, 2, 10),
      x = a * c;
    return dien(
      `[b1] : ${a} = ${c}`,
      x,
      `Muốn tìm số bị chia, lấy thương nhân với số chia: ${c} × ${a} = ${x}.`,
    );
  },
  (r) => {
    const c = so(r, 2, 9),
      x = so(r, 2, 9),
      p = c * x;
    return mc(
      r,
      `${p} : ? = ${c}. Số cần điền là:`,
      String(x),
      lech(r, x, [-1, 1, 2, -2]),
      `Muốn tìm số chia, lấy số bị chia chia cho thương: ${p} : ${c} = ${x}.`,
    );
  },
  (r) => {
    const a = so(r, 3, 9),
      x = so(r, 3, 9),
      dung = r() < 0.5,
      gt = dung ? x : x + 1;
    return ds(
      `Trong phép tính x × ${a} = ${a * x}, x = ${gt}.`,
      dung,
      `x = ${a * x} : ${a} = ${x}.`,
    );
  },
  (r, m) => {
    if (m < 2) return null;
    const a = so(r, 3, 9),
      x = so(r, 3, 9);
    return mc(
      r,
      `Một số nhân với ${a} thì được ${a * x}. Số đó là:`,
      String(x),
      lech(r, x, [-1, 1, a, 2]),
      `Số đó là thừa số chưa biết: ${a * x} : ${a} = ${x}.`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const moi = so(r, 3, 9),
      ban = so(r, 3, 9),
      keo = moi * ban;
    return mc(
      r,
      `Cô chia đều ${keo} cái kẹo cho các bạn, mỗi bạn được ${moi} cái. Có bao nhiêu bạn được chia kẹo?`,
      `${ban} bạn`,
      lech(r, ban, [-1, 1, 2]).map((x) => `${x} bạn`),
      `Số bạn là số chia: ${keo} : ${moi} = ${ban} (bạn).`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const a = so(r, 2, 6),
      x = so(r, 2, 9),
      p = a * x;
    const uoc = [2, 3, 4, 5, 6, 7, 8, 9].filter(
      (b) => p % b === 0 && b !== a && p / b <= 10,
    );
    if (!uoc.length) return null;
    const b = chon(r, uoc);
    return dien(
      `[b1] × ${a} = ${b} × ${p / b}`,
      x,
      `Vế phải: ${b} × ${p / b} = ${p}. Ô trống: ${p} : ${a} = ${x}.`,
    );
  },
  (r) => {
    const cap: [string, string][] = [];
    const da = new Set<number>();
    while (cap.length < 4) {
      const a = so(r, 2, 9),
        x = so(r, 2, 9);
      if (da.has(x)) continue;
      da.add(x);
      cap.push([`x × ${a} = ${a * x}`, `x = ${x}`]);
    }
    return noi(
      r,
      'Nối mỗi phép tính với giá trị đúng của x',
      cap,
      cap.map(([a, b]) => `${a} → ${b}`).join('; '),
    );
  },
];

/* ── Bài 16: Điểm ở giữa, trung điểm của đoạn thẳng ── */
const B16: Sinh[] = [
  (r) => {
    const k = so(r, 2, 12);
    return mc(
      r,
      `Đoạn thẳng AB dài ${2 * k} cm, M là trung điểm của AB. Độ dài đoạn AM là:`,
      `${k} cm`,
      [`${2 * k} cm`, `${k + 1} cm`, `${k * 4} cm`, `${k - 1} cm`],
      `Trung điểm chia đoạn thẳng thành hai phần bằng nhau: ${2 * k} : 2 = ${k} (cm).`,
    );
  },
  (r) => {
    const k = so(r, 2, 15);
    return dien(
      `M là trung điểm của đoạn thẳng AB, AM = ${k} cm. Độ dài AB = [b1] cm`,
      2 * k,
      `AB = AM + MB = ${k} + ${k} = ${2 * k} (cm).`,
    );
  },
  () =>
    ds(
      'Trung điểm của đoạn thẳng chia đoạn thẳng đó thành hai phần dài bằng nhau.',
      true,
      'Đúng: M là trung điểm của AB khi M nằm giữa A, B và AM = MB.',
    ),
  () =>
    ds(
      'Điểm ở giữa hai điểm A và B luôn là trung điểm của đoạn thẳng AB.',
      false,
      'Sai: điểm ở giữa chỉ cần nằm giữa A và B; muốn là trung điểm còn phải có AM = MB.',
    ),
  (r) => {
    const a = so(r, 1, 5) * 10,
      b = a + so(r, 2, 6) * 20;
    return mc(
      r,
      `Trên tia số, trung điểm của đoạn thẳng nối số ${a} và số ${b} ứng với số nào?`,
      String((a + b) / 2),
      lech(r, (a + b) / 2, [-10, 10, b - a]),
      `Trung điểm cách đều hai đầu: (${a} + ${b}) : 2 = ${(a + b) / 2}.`,
    );
  },
  (r, m) => {
    if (m < 2) return null;
    const k = so(r, 3, 9);
    return mc(
      r,
      `Sợi dây dài ${2 * k} dm được cắt đúng ở trung điểm. Mỗi đoạn dây dài:`,
      `${k} dm`,
      [`${2 * k} dm`, `${k + 2} dm`, `${k - 1} dm`],
      `Cắt ở trung điểm được hai đoạn bằng nhau: ${2 * k} : 2 = ${k} (dm).`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const k = so(r, 2, 6);
    return dien(
      `M là trung điểm của AB, N là trung điểm của AM. AB = ${4 * k} cm. Độ dài AN = [b1] cm`,
      k,
      `AM = ${4 * k} : 2 = ${2 * k} (cm); AN = ${2 * k} : 2 = ${k} (cm).`,
    );
  },
  () =>
    ds(
      'Nếu M là trung điểm của AB thì ba điểm A, M, B thẳng hàng.',
      true,
      'Đúng: trung điểm nằm trên đoạn thẳng AB.',
    ),
  (r) =>
    nhieuDung(
      r,
      'Chọn TẤT CẢ câu đúng về trung điểm M của đoạn thẳng AB:',
      ['M nằm giữa A và B', 'AM = MB', 'AB = AM + MB'],
      ['AM dài gấp đôi MB', 'M nằm ngoài đoạn AB'],
      'Trung điểm nằm giữa A, B và chia AB thành hai phần bằng nhau.',
    ),
];

/* ── Bài 17: Hình tròn. Tâm, bán kính, đường kính ── */
const B17: Sinh[] = [
  (r) => {
    const k = so(r, 2, 9);
    return mc(
      r,
      `Hình tròn có bán kính ${k} cm. Đường kính của hình tròn là:`,
      `${2 * k} cm`,
      [`${k} cm`, `${k + 2} cm`, `${4 * k} cm`],
      `Đường kính dài gấp 2 lần bán kính: ${k} × 2 = ${2 * k} (cm).`,
    );
  },
  (r) => {
    const k = so(r, 2, 9);
    return dien(
      `Hình tròn có đường kính ${2 * k} cm. Bán kính = [b1] cm`,
      k,
      `Bán kính bằng một nửa đường kính: ${2 * k} : 2 = ${k} (cm).`,
    );
  },
  () =>
    ds(
      'Trong một hình tròn, tất cả các bán kính đều dài bằng nhau.',
      true,
      'Đúng: mọi điểm trên đường tròn đều cách tâm một khoảng bằng bán kính.',
    ),
  () =>
    ds(
      'Đường kính ngắn hơn bán kính.',
      false,
      'Sai: đường kính dài gấp 2 lần bán kính.',
    ),
  (r) =>
    mc(
      r,
      'Để vẽ hình tròn, ta dùng dụng cụ nào?',
      'Com-pa',
      ['Ê-ke', 'Thước đo góc', 'Bút chì màu'],
      'Com-pa giữ đúng khoảng cách từ tâm nên vẽ được hình tròn.',
    ),
  (r) => {
    const k = so(r, 2, 9);
    return mc(
      r,
      `Hình tròn tâm O, bán kính ${k} cm. Điểm A nằm trên đường tròn. Độ dài OA là:`,
      `${k} cm`,
      [`${2 * k} cm`, `${k + 1} cm`, `${k - 1} cm`],
      `OA là một bán kính nên OA = ${k} cm.`,
    );
  },
  () =>
    ds(
      'Tâm của hình tròn là trung điểm của mỗi đường kính.',
      true,
      'Đúng: đường kính đi qua tâm và tâm chia đường kính thành hai bán kính bằng nhau.',
    ),
  (r, m) => {
    if (m < 2) return null;
    const k = so(r, 2, 6);
    return mc(
      r,
      `Muốn vẽ hình tròn có đường kính ${2 * k} cm, em mở com-pa rộng bao nhiêu?`,
      `${k} cm`,
      [`${2 * k} cm`, `${k + 1} cm`, `${4 * k} cm`],
      `Khẩu độ com-pa bằng bán kính = ${2 * k} : 2 = ${k} (cm).`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const k = so(r, 2, 5);
    return dien(
      `Bán kính hình tròn lớn gấp đôi bán kính hình tròn bé. Hình tròn bé có bán kính ${k} cm. Đường kính hình tròn lớn = [b1] cm`,
      4 * k,
      `Bán kính hình tròn lớn: ${k} × 2 = ${2 * k} (cm); đường kính: ${2 * k} × 2 = ${4 * k} (cm).`,
    );
  },
  (r) =>
    noi(
      r,
      'Nối mỗi từ với ý đúng về hình tròn',
      [
        ['Tâm', 'Điểm chính giữa hình tròn'],
        ['Bán kính', 'Đoạn nối tâm với một điểm trên đường tròn'],
        ['Đường kính', 'Đoạn đi qua tâm, nối hai điểm trên đường tròn'],
        ['Com-pa', 'Dụng cụ để vẽ hình tròn'],
      ],
      'Tâm ở chính giữa; bán kính nối tâm với đường tròn; đường kính đi qua tâm.',
    ),
];

/* ── Bài 18: Góc vuông, góc không vuông ── */
const B18: Sinh[] = [
  (r) =>
    mc(
      r,
      'Lúc mấy giờ thì kim giờ và kim phút của đồng hồ tạo thành góc vuông?',
      chon(r, ['3 giờ', '9 giờ']),
      ['6 giờ', '12 giờ', '7 giờ', '1 giờ'],
      'Lúc 3 giờ và 9 giờ, kim phút chỉ số 12, kim giờ chỉ số 3 (hoặc 9): hai kim tạo thành góc vuông.',
    ),
  (r) =>
    mc(
      r,
      'Dụng cụ dùng để kiểm tra một góc có phải góc vuông hay không là:',
      'Ê-ke',
      ['Com-pa', 'Thước thẳng', 'Bút chì'],
      'Ê-ke có một góc vuông; đặt khít vào góc cần kiểm tra để so.',
    ),
  (r) => {
    const h = chon(r, [
      ['hình vuông', 4],
      ['hình chữ nhật', 4],
    ] as const);
    return dien(
      `Một ${h[0]} có [b1] góc vuông`,
      h[1],
      `${h[0][0].toUpperCase()}${h[0].slice(1)} có 4 góc, cả 4 góc đều là góc vuông.`,
    );
  },
  () =>
    ds(
      'Một góc có hai cạnh và một đỉnh.',
      true,
      'Đúng: góc được tạo bởi hai cạnh xuất phát từ cùng một đỉnh.',
    ),
  () =>
    ds(
      'Lúc 6 giờ, hai kim đồng hồ tạo thành một góc vuông.',
      false,
      'Sai: lúc 6 giờ hai kim nằm thẳng hàng (ngược chiều nhau), không phải góc vuông.',
    ),
  (r) =>
    nhieuDung(
      r,
      'Chọn TẤT CẢ góc trong thực tế thường là góc vuông:',
      ['Góc quyển vở', 'Góc mặt bàn học', 'Góc cửa sổ'],
      ['Mũi kéo đang mở hé', 'Góc tạo bởi hai kim lúc 1 giờ'],
      'Góc vở, góc bàn, góc cửa sổ là góc vuông; kéo mở hé và kim lúc 1 giờ tạo góc nhỏ hơn góc vuông.',
    ),
  (r, m) => {
    if (m < 2) return null;
    return mc(
      r,
      'Góc đỉnh O, cạnh OA, OB. Đỉnh của góc là điểm nào?',
      'O',
      ['A', 'B', 'A và B'],
      'Đỉnh là điểm chung của hai cạnh: điểm O.',
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const vuong = so(r, 1, 3),
      khong = so(r, 1, 3);
    return dien(
      `Một hình có ${vuong} góc vuông và ${khong} góc không vuông. Hình đó có tất cả [b1] góc`,
      vuong + khong,
      `${vuong} + ${khong} = ${vuong + khong} (góc).`,
    );
  },
  () =>
    ds(
      'Hình tam giác có thể có một góc vuông.',
      true,
      'Đúng: đó là hình tam giác vuông.',
    ),
  (r) => {
    const h = so(r, 1, 12);
    const vuong = h === 3 || h === 9;
    return mc(
      r,
      `Đồng hồ chỉ đúng ${h} giờ. Kim giờ và kim phút tạo thành:`,
      vuong ? 'Góc vuông' : 'Góc không vuông',
      vuong
        ? ['Góc không vuông', 'Không tạo thành góc']
        : ['Góc vuông', 'Không tạo thành góc'],
      vuong
        ? `Lúc ${h} giờ kim phút chỉ 12, kim giờ chỉ ${h}: hai kim tạo thành góc vuông.`
        : `Chỉ lúc 3 giờ và 9 giờ hai kim mới tạo thành góc vuông; lúc ${h} giờ ${h === 6 ? 'hai kim thẳng hàng' : h === 12 ? 'hai kim trùng nhau' : 'là góc không vuông'}.`,
    );
  },
  (r) => {
    const n = so(r, 2, 9);
    return dien(
      `${n} hình chữ nhật có tất cả [b1] góc vuông`,
      4 * n,
      `Mỗi hình chữ nhật có 4 góc vuông: 4 × ${n} = ${4 * n}.`,
    );
  },
  (r, m) => {
    if (m < 2) return null;
    const a = so(r, 1, 5),
      b = so(r, 1, 5);
    return dien(
      `Có ${a} hình vuông và ${b} hình tam giác vuông. Tổng số góc vuông là [b1]`,
      4 * a + b,
      `Mỗi hình vuông có 4 góc vuông, mỗi tam giác vuông có 1: 4 × ${a} + ${b} = ${4 * a + b}.`,
    );
  },
];

/* ── Bài 19: Hình tam giác, hình tứ giác, hình chữ nhật, hình vuông ── */
const B19: Sinh[] = [
  (r) => {
    const [h, c] = chon(r, [
      ['hình tam giác', 3],
      ['hình tứ giác', 4],
      ['hình chữ nhật', 4],
      ['hình vuông', 4],
    ] as const);
    return mc(
      r,
      `Một ${h} có mấy cạnh?`,
      String(c),
      ['2', '3', '4', '5', '6'],
      `${h[0].toUpperCase()}${h.slice(1)} có ${c} cạnh và ${c} đỉnh.`,
    );
  },
  (r) =>
    noi(
      r,
      'Nối mỗi hình với đặc điểm đúng',
      [
        ['Hình tam giác', 'Có 3 cạnh, 3 đỉnh'],
        [
          'Hình chữ nhật',
          '4 góc vuông, 2 cạnh dài bằng nhau, 2 cạnh ngắn bằng nhau',
        ],
        ['Hình vuông', '4 góc vuông, 4 cạnh bằng nhau'],
        ['Hình tứ giác', 'Có 4 cạnh, 4 đỉnh'],
      ],
      'Đếm cạnh, đỉnh và xem các góc vuông để nhận ra từng hình.',
    ),
  () =>
    ds(
      'Hình vuông có 4 cạnh dài bằng nhau và 4 góc vuông.',
      true,
      'Đúng: đó là đặc điểm của hình vuông.',
    ),
  () =>
    ds(
      'Hình chữ nhật có 4 cạnh dài bằng nhau.',
      false,
      'Sai: hình chữ nhật có 2 cạnh dài bằng nhau và 2 cạnh ngắn bằng nhau.',
    ),
  (r) => {
    const a = so(r, 1, 4),
      b = so(r, 1, 4);
    return dien(
      `Có ${a} hình tam giác và ${b} hình tứ giác. Tổng số cạnh của tất cả các hình là [b1]`,
      a * 3 + b * 4,
      `${a} × 3 + ${b} × 4 = ${a * 3} + ${b * 4} = ${a * 3 + b * 4} (cạnh).`,
    );
  },
  (r) =>
    nhieuDung(
      r,
      'Chọn TẤT CẢ hình có 4 góc vuông:',
      ['Hình vuông', 'Hình chữ nhật'],
      ['Hình tam giác', 'Hình tròn'],
      'Chỉ hình vuông và hình chữ nhật có 4 góc vuông.',
    ),
  (r, m) => {
    if (m < 2) return null;
    const a = so(r, 2, 9);
    return mc(
      r,
      `Hình vuông có cạnh ${a} cm. Tổng độ dài 4 cạnh là:`,
      `${4 * a} cm`,
      [`${2 * a} cm`, `${a + 4} cm`, `${3 * a} cm`],
      `4 cạnh bằng nhau: ${a} × 4 = ${4 * a} (cm).`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const d = so(r, 5, 12),
      ng = so(r, 2, d - 1);
    return dien(
      `Hình chữ nhật có cạnh dài ${d} cm, cạnh ngắn ${ng} cm. Tổng độ dài 4 cạnh = [b1] cm`,
      2 * (d + ng),
      `(${d} + ${ng}) × 2 = ${2 * (d + ng)} (cm).`,
    );
  },
  (r) =>
    mc(
      r,
      'Hình nào KHÔNG phải là hình tứ giác?',
      'Hình tam giác',
      ['Hình vuông', 'Hình chữ nhật', 'Hình có 4 cạnh'],
      'Hình tam giác chỉ có 3 cạnh.',
    ),
];

/* ── Bài 20: Thực hành vẽ góc vuông, hình tròn, hình vuông, hình chữ nhật ── */
const B20: Sinh[] = [
  (r) =>
    noi(
      r,
      'Nối việc cần vẽ với dụng cụ phù hợp',
      [
        ['Vẽ góc vuông', 'Ê-ke'],
        ['Vẽ hình tròn', 'Com-pa'],
        ['Vẽ đoạn thẳng dài 5 cm', 'Thước có vạch chia'],
        ['Tô màu trang trí', 'Bút màu'],
      ],
      'Ê-ke cho góc vuông, com-pa cho hình tròn, thước đo độ dài.',
    ),
  (r) =>
    sapXep(
      r,
      'Sắp xếp các bước vẽ hình tròn bằng com-pa',
      [
        'Mở com-pa bằng độ dài bán kính',
        'Đặt đầu kim com-pa vào tâm',
        'Giữ chặt đầu kim, quay đầu bút chì một vòng',
      ],
      'Mở com-pa → đặt kim vào tâm → quay một vòng.',
    ),
  (r) => {
    const k = so(r, 2, 6);
    return mc(
      r,
      `Vẽ hình tròn có đường kính ${2 * k} cm thì mở com-pa rộng:`,
      `${k} cm`,
      [`${2 * k} cm`, `${k + 1} cm`, `${k * 3} cm`],
      `Khẩu độ com-pa = bán kính = ${2 * k} : 2 = ${k} (cm).`,
    );
  },
  (r) => {
    const a = so(r, 2, 8);
    return ds(
      `Muốn vẽ hình vuông cạnh ${a} cm, ta vẽ 4 cạnh dài ${a} cm và 4 góc vuông.`,
      true,
      'Đúng: hình vuông có 4 cạnh bằng nhau và 4 góc vuông.',
    );
  },
  () =>
    ds(
      'Dùng com-pa để kiểm tra góc vuông.',
      false,
      'Sai: dùng ê-ke để kiểm tra và vẽ góc vuông; com-pa dùng để vẽ hình tròn.',
    ),
  (r, m) => {
    if (m < 2) return null;
    return sapXep(
      r,
      'Sắp xếp các bước vẽ hình chữ nhật dài 6 cm, rộng 4 cm',
      [
        'Vẽ đoạn thẳng dài 6 cm',
        'Dùng ê-ke vẽ góc vuông ở hai đầu, kẻ hai cạnh dài 4 cm',
        'Nối hai đầu còn lại',
      ],
      'Vẽ cạnh dài → dựng hai cạnh rộng vuông góc → nối lại.',
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const k = so(r, 2, 5);
    return dien(
      `Em vẽ hình vuông cạnh ${2 * k} cm rồi vẽ hình tròn nằm vừa khít bên trong. Em mở com-pa [b1] cm`,
      k,
      `Đường kính hình tròn bằng cạnh hình vuông (${2 * k} cm), nên bán kính = ${k} cm.`,
    );
  },
  (r) => {
    const a = so(r, 2, 9);
    return dien(
      `Vẽ hình vuông cạnh ${a} cm. Tổng độ dài các cạnh em vẽ là [b1] cm`,
      4 * a,
      `4 cạnh, mỗi cạnh ${a} cm: ${a} × 4 = ${4 * a} (cm).`,
    );
  },
  (r) => {
    const d = so(r, 4, 9),
      ng = so(r, 2, d - 1);
    return mc(
      r,
      `Vẽ hình chữ nhật dài ${d} cm, rộng ${ng} cm. Tổng độ dài các cạnh cần vẽ là:`,
      `${2 * (d + ng)} cm`,
      [`${d + ng} cm`, `${d * ng} cm`, `${2 * d + ng} cm`],
      `Hai cạnh dài và hai cạnh rộng: (${d} + ${ng}) × 2 = ${2 * (d + ng)} (cm).`,
    );
  },
  (r) => {
    const k = so(r, 2, 8);
    return dien(
      `Vẽ đường tròn tâm O, bán kính ${k} cm. Điểm M nằm trên đường tròn. OM = [b1] cm`,
      k,
      `OM là bán kính nên OM = ${k} cm.`,
    );
  },
  (r) =>
    mc(
      r,
      'Khi vẽ góc vuông bằng ê-ke, em đặt đỉnh góc vuông của ê-ke trùng với:',
      'Đỉnh của góc cần vẽ',
      ['Giữa cạnh', 'Một điểm bất kỳ', 'Đầu bút chì'],
      'Đỉnh góc vuông của ê-ke đặt đúng vào đỉnh góc, một cạnh ê-ke trùng cạnh đã có.',
    ),
];

/* ── Bài 21: Khối lập phương, khối hộp chữ nhật ── */
const B21: Sinh[] = [
  (r) => {
    const [hoi, gt] = chon(r, [
      ['mặt', 6],
      ['cạnh', 12],
      ['đỉnh', 8],
    ] as const);
    const k = chon(r, ['khối lập phương', 'khối hộp chữ nhật']);
    return mc(
      r,
      `Một ${k} có bao nhiêu ${hoi}?`,
      String(gt),
      ['4', '6', '8', '12'],
      `Khối lập phương và khối hộp chữ nhật đều có 6 mặt, 12 cạnh, 8 đỉnh.`,
    );
  },
  (r) =>
    noi(
      r,
      'Nối đồ vật với hình khối của nó',
      [
        ['Con xúc xắc', 'Khối lập phương'],
        ['Hộp sữa giấy', 'Khối hộp chữ nhật'],
        ['Viên gạch', 'Khối hộp chữ nhật'],
        ['Khối rubik', 'Khối lập phương'],
      ],
      'Các mặt đều là hình vuông bằng nhau → khối lập phương; mặt là hình chữ nhật → khối hộp chữ nhật.',
    ),
  () =>
    ds(
      'Các mặt của khối lập phương đều là hình vuông.',
      true,
      'Đúng: khối lập phương có 6 mặt là 6 hình vuông bằng nhau.',
    ),
  () =>
    ds(
      'Khối hộp chữ nhật có 4 mặt.',
      false,
      'Sai: khối hộp chữ nhật có 6 mặt.',
    ),
  (r) =>
    nhieuDung(
      r,
      'Chọn TẤT CẢ đồ vật có dạng khối hộp chữ nhật:',
      ['Hộp bút', 'Thùng các-tông', 'Bao diêm'],
      ['Quả bóng', 'Lon sữa'],
      'Hộp bút, thùng các-tông, bao diêm có các mặt là hình chữ nhật; quả bóng là khối cầu, lon sữa là khối trụ.',
    ),
  (r) => dien('Khối lập phương có [b1] đỉnh', 8, 'Khối lập phương có 8 đỉnh.'),
  (r, m) => {
    if (m < 3) return null;
    const n = chon(r, [2, 3]);
    return mc(
      r,
      `Xếp các khối lập phương nhỏ thành một khối lập phương lớn, mỗi cạnh gồm ${n} khối nhỏ. Cần bao nhiêu khối nhỏ?`,
      String(n * n * n),
      [String(n * n), String(n * 3), String(n * n * n + n)],
      `Mỗi lớp ${n} × ${n} = ${n * n} khối, có ${n} lớp: ${n * n} × ${n} = ${n * n * n} (khối).`,
    );
  },
  (r) => {
    const n = so(r, 2, 5);
    const [ten, moi] = chon(r, [
      ['mặt', 6],
      ['cạnh', 12],
      ['đỉnh', 8],
    ] as const);
    return dien(
      `${n} khối lập phương có tất cả [b1] ${ten}`,
      moi * n,
      `Mỗi khối lập phương có ${moi} ${ten}: ${moi} × ${n} = ${moi * n}.`,
    );
  },
  (r, m) => {
    if (m < 2) return null;
    return dien(
      'Một khối hộp chữ nhật có 2 mặt là hình vuông, các mặt còn lại là hình chữ nhật. Số mặt là hình chữ nhật là [b1]',
      4,
      'Khối hộp có 6 mặt: 6 − 2 = 4 mặt là hình chữ nhật.',
    );
  },
  (r) => {
    const [vat, khoi] = chon(r, [
      ['Con xúc xắc', 'Khối lập phương'],
      ['Hộp sữa giấy', 'Khối hộp chữ nhật'],
      ['Viên gạch', 'Khối hộp chữ nhật'],
      ['Khối rubik', 'Khối lập phương'],
      ['Bao diêm', 'Khối hộp chữ nhật'],
      ['Hộp quà hình vuông đều các mặt', 'Khối lập phương'],
    ] as const);
    return mc(
      r,
      `${vat} có dạng hình khối nào?`,
      khoi,
      ['Khối lập phương', 'Khối hộp chữ nhật', 'Khối cầu', 'Khối trụ'].filter(
        (x) => x !== khoi,
      ),
      `${vat}: ${khoi === 'Khối lập phương' ? 'các mặt là hình vuông bằng nhau' : 'các mặt là hình chữ nhật'} → ${khoi.toLowerCase()}.`,
    );
  },
];

/* ── Bài 34: Thực hành với mi-li-mét, gam, mi-li-lít, độ C ── */
const B34: Sinh[] = [
  (r) => {
    const a = so(r, 2, 9);
    return dien(
      `${a} cm = [b1] mm`,
      a * 10,
      `1 cm = 10 mm, nên ${a} cm = ${a} × 10 = ${a * 10} mm.`,
    );
  },
  (r) => {
    const a = so(r, 2, 9);
    return dien(
      `${a} l = [b1] ml`,
      a * 1000,
      `1 l = 1 000 ml, nên ${a} l = ${vietSo(a * 1000)} ml.`,
    );
  },
  (r) => {
    const a = so(r, 2, 5);
    return mc(
      r,
      `${a} kg = ? g`,
      vietSo(a * 1000),
      [vietSo(a * 100), vietSo(a * 10), vietSo(a * 10000)],
      `1 kg = 1 000 g, nên ${a} kg = ${vietSo(a * 1000)} g.`,
    );
  },
  (r) => {
    const [vat, dv, sai] = chon(r, [
      ['Quả trứng gà nặng khoảng 50', 'g', ['kg', 'ml', 'mm']],
      ['Một cốc nước chứa khoảng 200', 'ml', ['l', 'g', 'kg']],
      ['Con kiến dài khoảng 5', 'mm', ['cm', 'm', 'g']],
      ['Nhiệt độ cơ thể người khoẻ mạnh khoảng 37', '°C', ['kg', 'ml', 'mm']],
    ] as const);
    return mc(
      r,
      `${vat} …`,
      dv,
      [...sai],
      `Chọn đơn vị hợp với vật: ${vat} ${dv}.`,
    );
  },
  () =>
    ds(
      'Nước sôi ở khoảng 100 °C.',
      true,
      'Đúng: ở điều kiện bình thường nước sôi ở 100 °C.',
    ),
  () =>
    ds(
      '1 kg nặng hơn 900 g.',
      true,
      'Đúng: 1 kg = 1 000 g, mà 1 000 g > 900 g.',
    ),
  (r, m) => {
    if (m < 2) return null;
    const chai = chon(r, [500, 750, 1000]),
      coc = chon(r, [100, 150, 200]);
    const con = chai - 2 * coc;
    return dien(
      `Chai nước có ${chai} ml. Rót ra 2 cốc, mỗi cốc ${coc} ml. Trong chai còn [b1] ml`,
      con,
      `Đã rót ${coc} × 2 = ${2 * coc} (ml); còn ${chai} − ${2 * coc} = ${con} (ml).`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const sang = so(r, 18, 24),
      tang = so(r, 4, 9);
    return mc(
      r,
      `Buổi sáng nhiệt độ là ${sang} °C, buổi trưa tăng thêm ${tang} °C. Buổi trưa nhiệt độ là:`,
      `${sang + tang} °C`,
      [`${sang - tang} °C`, `${sang + tang + 1} °C`, `${tang} °C`],
      `${sang} + ${tang} = ${sang + tang} (°C).`,
    );
  },
  (r) =>
    sapXep(
      r,
      'Sắp xếp các khối lượng từ nhẹ đến nặng',
      ['500 g', '900 g', '1 kg', '2 kg'],
      '500 g < 900 g < 1 kg (= 1 000 g) < 2 kg.',
    ),
];

/* ── So sánh số (Bài 46: trong 10 000, Bài 60: trong 100 000) ── */
function soSanh(min: number, max: number): Sinh[] {
  const gioi = (r: Rng) => so(r, min, max);
  const hang = max >= 10000 ? 'hàng chục nghìn' : 'hàng nghìn';
  return [
    (r) => {
      const a = gioi(r);
      const b =
        r() < 0.2 ? a : a + chon(r, [-1000, -100, -10, -1, 1, 10, 100, 1000]);
      const d = a > b ? '>' : a < b ? '<' : '=';
      return mc(
        r,
        `${vietSo(a)} … ${vietSo(b)}. Dấu thích hợp là:`,
        d,
        ['>', '<', '=', '≥'].filter((x) => x !== d),
        `So sánh lần lượt từ ${hang} sang phải: ${vietSo(a)} ${d} ${vietSo(b)}.`,
      );
    },
    (r) => {
      const ds2 = [...new Set(Array.from({ length: 4 }, () => gioi(r)))];
      if (ds2.length < 4) return null;
      const lon = Math.max(...ds2);
      return mc(
        r,
        'Số lớn nhất trong các số sau là:',
        vietSo(lon),
        ds2.filter((x) => x !== lon).map(vietSo),
        `So sánh từ ${hang}: số lớn nhất là ${vietSo(lon)}.`,
      );
    },
    (r) => {
      const ds2 = [...new Set(Array.from({ length: 4 }, () => gioi(r)))];
      if (ds2.length < 4) return null;
      const tang = [...ds2].sort((a, b) => a - b).map(vietSo);
      return sapXep(
        r,
        'Sắp xếp các số theo thứ tự từ bé đến lớn',
        tang,
        tang.join(' < '),
      );
    },
    (r) => {
      const a = gioi(r),
        b = a + so(r, 1, 9) * 100;
      return ds(
        `${vietSo(a)} > ${vietSo(b)}`,
        false,
        `Sai: ${vietSo(a)} < ${vietSo(b)}.`,
      );
    },
    (r) => {
      const a = gioi(r);
      return ds(
        `${vietSo(a)} = ${vietSo(a)}`,
        true,
        'Đúng: hai số có các chữ số ở từng hàng giống nhau.',
      );
    },
    (r, m) => {
      if (m < 2) return null;
      const ds2 = [...new Set(Array.from({ length: 4 }, () => gioi(r)))];
      if (ds2.length < 4) return null;
      const giam = [...ds2].sort((a, b) => b - a).map(vietSo);
      return sapXep(
        r,
        'Sắp xếp các số theo thứ tự từ lớn đến bé',
        giam,
        giam.join(' > '),
      );
    },
    (r, m) => {
      if (m < 2) return null;
      const a = gioi(r),
        nguong = Math.round(a / 1000) * 1000;
      const lon = a > nguong;
      return ds(
        `${vietSo(a)} lớn hơn ${vietSo(nguong)}.`,
        lon,
        `${vietSo(a)} ${lon ? '>' : a === nguong ? '=' : '<'} ${vietSo(nguong)}.`,
      );
    },
    (r, m) => {
      if (m < 3) return null;
      const ng = so(r, Math.ceil(min / 1000), Math.floor(max / 1000) - 1);
      const x = so(r, 1, 9);
      return dien(
        `Số tròn nghìn lớn nhất bé hơn ${vietSo(ng * 1000 + x * 100)} là [b1]`,
        ng * 1000,
        `Các số tròn nghìn: …, ${vietSo(ng * 1000)}, ${vietSo((ng + 1) * 1000)}; số lớn nhất còn bé hơn ${vietSo(ng * 1000 + x * 100)} là ${vietSo(ng * 1000)}.`,
      );
    },
    (r, m) => {
      if (m < 3) return null;
      const lon = max >= 10000 ? 99999 : 9999;
      return mc(
        r,
        `Số lớn nhất có ${max >= 10000 ? 'năm' : 'bốn'} chữ số là:`,
        vietSo(lon),
        [vietSo(lon - 9), vietSo(lon + 1), vietSo(Math.floor(lon / 10))],
        `Mỗi hàng đều là chữ số 9 lớn nhất: ${vietSo(lon)}.`,
      );
    },
  ];
}

/* ── Bài 51: Diện tích của một hình, xăng-ti-mét vuông ── */
const B51: Sinh[] = [
  (r) => {
    const n = so(r, 4, 20);
    return mc(
      r,
      `Hình A gồm ${n} ô vuông, mỗi ô có diện tích 1 cm². Diện tích hình A là:`,
      `${n} cm²`,
      [`${n} cm`, `${n + 1} cm²`, `${n * 4} cm²`],
      `${n} ô vuông 1 cm² → diện tích ${n} cm².`,
    );
  },
  (r) => {
    const a = so(r, 3, 15),
      b = so(r, 3, 15);
    return dien(
      `${a} cm² + ${b} cm² = [b1] cm²`,
      a + b,
      `${a} + ${b} = ${a + b}, giữ nguyên đơn vị cm².`,
    );
  },
  (r) => {
    const a = so(r, 2, 9),
      b = so(r, 2, 5);
    return dien(
      `${a} cm² × ${b} = [b1] cm²`,
      a * b,
      `${a} × ${b} = ${a * b} (cm²).`,
    );
  },
  (r) => {
    const [s, doc] = chon(r, [
      ['15 cm²', 'mười lăm xăng-ti-mét vuông'],
      ['24 cm²', 'hai mươi tư xăng-ti-mét vuông'],
      ['100 cm²', 'một trăm xăng-ti-mét vuông'],
    ] as const);
    return mc(
      r,
      `"${s}" đọc là:`,
      doc,
      [
        doc.replace(' vuông', ''),
        doc.replace('xăng-ti-mét vuông', 'mét vuông'),
        doc.replace('xăng-ti', 'mi-li'),
      ],
      `cm² đọc là xăng-ti-mét vuông.`,
    );
  },
  () =>
    ds(
      'Hình gồm nhiều ô vuông 1 cm² hơn thì có diện tích lớn hơn.',
      true,
      'Đúng: diện tích đo bằng số ô vuông 1 cm² phủ kín hình.',
    ),
  () =>
    ds(
      'Xăng-ti-mét vuông là diện tích của hình vuông có cạnh 1 cm.',
      true,
      'Đúng: 1 cm² là diện tích hình vuông cạnh 1 cm.',
    ),
  (r, m) => {
    if (m < 2) return null;
    const a = so(r, 6, 20),
      b = so(r, 6, 20);
    if (a === b) return null;
    return mc(
      r,
      `Hình M có diện tích ${a} cm², hình N có diện tích ${b} cm². Hình nào có diện tích lớn hơn?`,
      a > b ? 'Hình M' : 'Hình N',
      [a > b ? 'Hình N' : 'Hình M', 'Bằng nhau', 'Không so được'],
      `${Math.max(a, b)} cm² > ${Math.min(a, b)} cm².`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const tong = so(r, 20, 40),
      mot = so(r, 6, tong - 6);
    return dien(
      `Ghép hình P và hình Q được hình có diện tích ${tong} cm². Hình P có diện tích ${mot} cm². Diện tích hình Q là [b1] cm²`,
      tong - mot,
      `${tong} − ${mot} = ${tong - mot} (cm²).`,
    );
  },
];

/* ── Bài 52: Diện tích hình chữ nhật, hình vuông ── */
const B52: Sinh[] = [
  (r) => {
    const d = so(r, 4, 12),
      ng = so(r, 2, d - 1);
    return mc(
      r,
      `Hình chữ nhật có chiều dài ${d} cm, chiều rộng ${ng} cm. Diện tích là:`,
      `${d * ng} cm²`,
      [`${2 * (d + ng)} cm²`, `${d + ng} cm²`, `${d * ng} cm`],
      `Diện tích = dài × rộng = ${d} × ${ng} = ${d * ng} (cm²).`,
    );
  },
  (r) => {
    const a = so(r, 2, 10);
    return dien(
      `Hình vuông cạnh ${a} cm có diện tích [b1] cm²`,
      a * a,
      `Diện tích = cạnh × cạnh = ${a} × ${a} = ${a * a} (cm²).`,
    );
  },
  (r) => {
    const a = so(r, 3, 9);
    return ds(
      `Hình vuông cạnh ${a} cm có chu vi ${4 * a} cm và diện tích ${a * a} cm².`,
      true,
      `Chu vi = ${a} × 4 = ${4 * a} cm; diện tích = ${a} × ${a} = ${a * a} cm².`,
    );
  },
  (r) => {
    const d = so(r, 4, 9),
      ng = so(r, 2, d - 1);
    return ds(
      `Hình chữ nhật dài ${d} cm, rộng ${ng} cm có diện tích ${2 * (d + ng)} cm².`,
      2 * (d + ng) === d * ng,
      `Diện tích = ${d} × ${ng} = ${d * ng} cm²; ${2 * (d + ng)} cm là chu vi.`,
    );
  },
  (r, m) => {
    if (m < 2) return null;
    const d = so(r, 5, 12),
      ng = so(r, 2, 6);
    return dien(
      `Hình chữ nhật có diện tích ${d * ng} cm², chiều rộng ${ng} cm. Chiều dài = [b1] cm`,
      d,
      `Chiều dài = diện tích : chiều rộng = ${d * ng} : ${ng} = ${d} (cm).`,
    );
  },
  (r, m) => {
    if (m < 2) return null;
    const d = so(r, 6, 12),
      ng = so(r, 3, 8);
    return mc(
      r,
      `Tấm bìa hình chữ nhật dài ${d} cm, rộng ${ng} cm. Diện tích tấm bìa là:`,
      `${d * ng} cm²`,
      [`${2 * (d + ng)} cm²`, `${d * ng + ng} cm²`, `${d + ng} cm²`],
      `${d} × ${ng} = ${d * ng} (cm²).`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const a = so(r, 3, 8);
    return dien(
      `Hình vuông có chu vi ${4 * a} cm. Diện tích hình vuông là [b1] cm²`,
      a * a,
      `Cạnh = ${4 * a} : 4 = ${a} (cm); diện tích = ${a} × ${a} = ${a * a} (cm²).`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const a = so(r, 3, 6),
      d = a + so(r, 1, 4),
      ng = so(r, 2, a);
    return mc(
      r,
      `Hình vuông cạnh ${a} cm và hình chữ nhật dài ${d} cm, rộng ${ng} cm. Hình nào có diện tích lớn hơn?`,
      a * a > d * ng
        ? 'Hình vuông'
        : a * a < d * ng
          ? 'Hình chữ nhật'
          : 'Bằng nhau',
      ['Hình vuông', 'Hình chữ nhật', 'Bằng nhau'].filter(
        (x) =>
          x !==
          (a * a > d * ng
            ? 'Hình vuông'
            : a * a < d * ng
              ? 'Hình chữ nhật'
              : 'Bằng nhau'),
      ),
      `Hình vuông: ${a} × ${a} = ${a * a} cm²; hình chữ nhật: ${d} × ${ng} = ${d * ng} cm².`,
    );
  },
];

/* ── Bài 67: Thực hành xem đồng hồ, xem lịch ── */
const THANG31 = [1, 3, 5, 7, 8, 10, 12];
const THU = [
  'Chủ nhật',
  'thứ Hai',
  'thứ Ba',
  'thứ Tư',
  'thứ Năm',
  'thứ Sáu',
  'thứ Bảy',
];
const B67: Sinh[] = [
  (r) => {
    const g = so(r, 2, 11),
      p = chon(r, [45, 50, 55]);
    return mc(
      r,
      `${g} giờ ${p} phút còn gọi là:`,
      `${g + 1} giờ kém ${60 - p} phút`,
      [
        `${g} giờ kém ${60 - p} phút`,
        `${g + 1} giờ ${60 - p} phút`,
        `${g - 1} giờ kém ${60 - p} phút`,
      ],
      `Còn ${60 - p} phút nữa là ${g + 1} giờ.`,
    );
  },
  (r) => {
    const g = so(r, 1, 11);
    return mc(
      r,
      `Kim giờ chỉ giữa số ${g} và số ${g + 1}, kim phút chỉ số 6. Đồng hồ chỉ:`,
      `${g} giờ 30 phút`,
      [`${g + 1} giờ 30 phút`, `6 giờ ${g * 5} phút`, `${g} giờ 6 phút`],
      `Kim phút chỉ số 6 là 30 phút; kim giờ đã qua số ${g}.`,
    );
  },
  (r) => {
    const t = chon(r, [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const n = THANG31.includes(t) ? 31 : 30;
    return dien(
      `Tháng ${t} có [b1] ngày`,
      n,
      `Các tháng 1, 3, 5, 7, 8, 10, 12 có 31 ngày; tháng 4, 6, 9, 11 có 30 ngày.`,
    );
  },
  () =>
    ds(
      'Tháng 2 có 28 hoặc 29 ngày.',
      true,
      'Đúng: năm thường tháng 2 có 28 ngày, năm nhuận có 29 ngày.',
    ),
  (r) =>
    noi(
      r,
      'Nối tháng với số ngày',
      [
        ['Tháng 1', '31 ngày'],
        ['Tháng 4', '30 ngày'],
        ['Tháng 2 (năm thường)', '28 ngày'],
        ['Tháng 12', '31 ngày'],
      ].slice(0, 4) as [string, string][],
      'Tháng 1, 12 có 31 ngày; tháng 4 có 30 ngày; tháng 2 năm thường có 28 ngày.',
    ),
  (r, m) => {
    if (m < 2) return null;
    const d = so(r, 1, 20),
      t = so(r, 0, 6);
    return mc(
      r,
      `Ngày ${d} là ${THU[t]}. Ngày ${d + 7} là:`,
      THU[t],
      THU.filter((x) => x !== THU[t]),
      `Sau 7 ngày (1 tuần) lại đúng thứ đó: ngày ${d + 7} cũng là ${THU[t]}.`,
    );
  },
  (r, m) => {
    if (m < 2) return null;
    const g = so(r, 6, 9),
      p = chon(r, [0, 15, 30]),
      hoc = chon(r, [30, 45]);
    const tong = g * 60 + p + hoc;
    const kq = `${Math.floor(tong / 60)} giờ${tong % 60 ? ` ${tong % 60} phút` : ''}`;
    return mc(
      r,
      `Bạn Na bắt đầu làm bài lúc ${g} giờ${p ? ` ${p} phút` : ''}, làm trong ${hoc} phút. Na làm xong lúc:`,
      kq,
      [
        `${g + 1} giờ ${hoc} phút`,
        `${g} giờ ${hoc} phút`,
        `${g + 1} giờ${p ? ` ${p} phút` : ''}`,
      ],
      `${g} giờ${p ? ` ${p} phút` : ''} thêm ${hoc} phút là ${kq}.`,
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const d = so(r, 1, 10),
      t = so(r, 0, 6),
      them = chon(r, [3, 9, 10, 15]);
    return mc(
      r,
      `Ngày ${d} tháng 5 là ${THU[t]}. Ngày ${d + them} tháng 5 là:`,
      THU[(t + them) % 7],
      THU.filter((x) => x !== THU[(t + them) % 7]),
      `${them} ngày = ${Math.floor(them / 7)} tuần ${them % 7} ngày; từ ${THU[t]} đếm thêm ${them % 7} ngày là ${THU[(t + them) % 7]}.`,
    );
  },
  (r) =>
    ds(
      'Lúc 8 giờ 45 phút còn gọi là 9 giờ kém 15 phút.',
      true,
      'Đúng: còn 15 phút nữa là 9 giờ.',
    ),
];

/* ── Bài 74: Khả năng xảy ra của một sự kiện ── */
const MAU = ['đỏ', 'xanh', 'vàng', 'tím'];
const B74: Sinh[] = [
  (r) => {
    const m = chon(r, MAU),
      n = so(r, 3, 8);
    return mc(
      r,
      `Trong hộp có ${n} viên bi ${m}. Lấy ra 1 viên. Khả năng lấy được bi ${m} là:`,
      'Chắc chắn',
      ['Có thể', 'Không thể'],
      `Hộp chỉ có bi ${m} nên chắc chắn lấy được bi ${m}.`,
    );
  },
  (r) => {
    const [a, b] = tron(r, MAU).slice(0, 2),
      c = tron(
        r,
        MAU.filter((x) => x !== a && x !== b),
      )[0];
    return mc(
      r,
      `Trong hộp có bi ${a} và bi ${b}. Lấy ra 1 viên. Khả năng lấy được bi ${c} là:`,
      'Không thể',
      ['Có thể', 'Chắc chắn'],
      `Hộp không có bi ${c} nên không thể lấy được.`,
    );
  },
  (r) => {
    const [a, b] = tron(r, MAU).slice(0, 2);
    return mc(
      r,
      `Trong hộp có 3 bi ${a} và 2 bi ${b}. Lấy ra 1 viên. Khả năng lấy được bi ${b} là:`,
      'Có thể',
      ['Chắc chắn', 'Không thể'],
      `Có cả bi ${a} và bi ${b}, nên có thể lấy được bi ${b} (cũng có thể không).`,
    );
  },
  () =>
    ds(
      'Gieo một con xúc xắc, có thể được mặt 7 chấm.',
      false,
      'Sai: xúc xắc chỉ có các mặt 1 đến 6 chấm, nên không thể được mặt 7 chấm.',
    ),
  () =>
    ds(
      'Gieo một con xúc xắc, chắc chắn được mặt có số chấm bé hơn 7.',
      true,
      'Đúng: mọi mặt đều có từ 1 đến 6 chấm.',
    ),
  (r) =>
    noi(
      r,
      'Nối mỗi sự kiện khi gieo xúc xắc với khả năng xảy ra',
      [
        ['Được mặt 3 chấm', 'Có thể'],
        ['Được mặt 9 chấm', 'Không thể'],
        ['Được mặt có ít hơn 10 chấm', 'Chắc chắn'],
        ['Được mặt 6 chấm', 'Có thể'],
      ],
      'Xúc xắc có 6 mặt từ 1 đến 6 chấm.',
    ),
  (r, m) => {
    if (m < 2) return null;
    return mc(
      r,
      'Tung một đồng xu. Khả năng đồng xu ra mặt sấp là:',
      'Có thể',
      ['Chắc chắn', 'Không thể'],
      'Đồng xu có hai mặt sấp và ngửa, nên có thể ra mặt sấp.',
    );
  },
  (r, m) => {
    if (m < 3) return null;
    const m1 = chon(r, MAU);
    return mc(
      r,
      `Hộp có 4 bi ${m1}. Phải bỏ thêm ít nhất mấy viên bi màu khác vào hộp để việc lấy được bi màu khác trở thành "có thể"?`,
      '1 viên',
      ['0 viên', '4 viên', '5 viên'],
      'Chỉ cần có 1 viên màu khác là việc lấy được nó trở thành có thể.',
    );
  },
  (r) =>
    nhieuDung(
      r,
      'Hộp có bi đỏ và bi xanh. Lấy ra 1 viên. Chọn TẤT CẢ sự kiện "có thể" xảy ra:',
      ['Lấy được bi đỏ', 'Lấy được bi xanh'],
      ['Lấy được bi vàng', 'Lấy được quả táo'],
      'Chỉ lấy được bi đỏ hoặc bi xanh có trong hộp.',
    ),
];

/** Bộ sinh theo từ khoá tên bài (tên bài Toán lớp 3, sách Kết nối tri thức). */
const THEO_BAI: [RegExp, Sinh[]][] = [
  [/tìm thành phần trong phép nhân, phép chia/i, B13],
  [/trung điểm/i, B16],
  [/hình tròn\. tâm/i, B17],
  [/góc vuông, góc không vuông/i, B18],
  [/hình tam giác, hình tứ giác/i, B19],
  [/thực hành vẽ góc vuông/i, B20],
  [/khối lập phương, khối hộp/i, B21],
  [/mi-li-mét, gam, mi-li-lít/i, B34],
  [/so sánh các số trong phạm vi 10 000$/i, soSanh(1000, 9999)],
  [/so sánh các số trong phạm vi 100 000/i, soSanh(10000, 99999)],
  [/diện tích của một hình/i, B51],
  [/diện tích hình chữ nhật, diện tích hình vuông/i, B52],
  [/thực hành xem đồng hồ, xem lịch/i, B67],
  [/khả năng xảy ra của một sự kiện$/i, B74],
];

export function boSinhCho(tenBai: string): Sinh[] | null {
  const t = tenBai.replace(/^Bài\s*\d+[.:]\s*/i, '');
  return THEO_BAI.find(([k]) => k.test(t))?.[1] ?? null;
}

/** 10 câu không trùng cho một mức của một bài. */
export function sinhMuc(
  boSinh: Sinh[],
  r: Rng,
  muc: 1 | 2 | 3,
  lessonId: number,
  da: Set<string> = new Set(),
): CauMoi[] {
  const ra: CauMoi[] = [];
  // "da" dùng chung cho cả 3 mức của một bài → câu cố định không lặp ở mức khác.
  for (let lan = 0; ra.length < 10 && lan < 400; lan++) {
    const c = boSinh[lan % boSinh.length](r, muc) ?? null;
    if (!c) continue;
    const khoa = `${c.questionType}|${c.questionText}`;
    if (da.has(khoa)) continue;
    da.add(khoa);
    ra.push({
      ...c,
      lessonId,
      exerciseNumber: muc,
      difficultyLevel: muc === 1 ? 'easy' : muc === 2 ? 'medium' : 'hard',
      sortOrder: ra.length + 1,
    });
  }
  return ra;
}
