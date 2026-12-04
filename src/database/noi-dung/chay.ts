/**
 * Đợt sửa nội dung 02/12/2026.
 *
 *   npx ts-node src/database/noi-dung/chay.ts --db=local --thu            # chỉ in, không ghi
 *   npx ts-node src/database/noi-dung/chay.ts --db=local                  # ghi vào behayhoc_local
 *   npx ts-node src/database/noi-dung/chay.ts --db=that --toi-chac        # ghi DB thật (sao lưu trước!)
 *   npx ts-node src/database/noi-dung/chay.ts --db=local --hoan=<đợt>     # hoàn tác một đợt
 *   --buoc=tu,toan3,toan45,giai   chọn bước (mặc định cả bốn)   --bao-cao=<tệp.json>
 */
import { writeFileSync } from 'fs';
import type { Connection } from 'mysql2/promise';
import {
  hoan,
  laThu,
  moKetNoi,
  rng,
  sua,
  tat,
  them,
  type CauMoi,
  type Quiz,
} from './chung';
import { sangDienSo, sangDungSai, sangNoi } from './chuyen-dang';
import { giaiThichMoi } from './giai-thich';
import { boSinhCho, sinhMuc } from './sinh-toan3';
import { suaTuKhongHop } from './tu-khong-hop';

const KHOA_TOAN3 = 14;
const KHOA_TOAN45 = [17, 18];
const LA_ON_TAP = /luyện tập chung|ôn tập/i;

type BaoCao = Record<string, unknown>;
const khoa = (
  q: Pick<Quiz, 'questionText' | 'optionsJson' | 'correctAnswerJson'>,
) =>
  `${q.questionText}|${JSON.stringify(q.optionsJson)}|${JSON.stringify(q.correctAnswerJson)}`;

async function layCau(conn: Connection, courseId: number) {
  const [ds] = await conn.query<
    (Quiz & { lessonTitle: string; lessonSort: number })[]
  >(
    `SELECT q.*, l.title AS lessonTitle, l.sortOrder AS lessonSort FROM quizzes q JOIN lessons l ON l.id = q.lessonId
     WHERE l.courseId = ? AND q.isActive = 1 ORDER BY l.sortOrder, q.exerciseNumber, q.sortOrder, q.id`,
    [courseId],
  );
  return ds;
}

/* ── Toán 3: câu trùng ── */
async function toan3(conn: Connection, dot: string): Promise<BaoCao> {
  const ds = await layCau(conn, KHOA_TOAN3);
  const dau = new Map<string, number>(); // khoá → id bản gốc (bài đứng trước)
  const banSao = new Set<number>();
  for (const q of ds) {
    const k = khoa(q);
    if (dau.has(k)) banSao.add(q.id);
    else dau.set(k, q.id);
  }
  const theoBai = new Map<number, typeof ds>();
  for (const q of ds)
    theoBai.set(q.lessonId, [...(theoBai.get(q.lessonId) ?? []), q]);
  // "Chép trọn": từ 70% câu của bài là bản sao (vd Bài 67 có 29/30) → làm lại cả bài thay vì chỉ tắt bản sao.
  const baiChepTron = [...theoBai.entries()].filter(
    ([, qs]) =>
      qs.length > 0 &&
      qs.filter((q) => banSao.has(q.id)).length >= qs.length * 0.7,
  );

  const daSinh: { bai: string; so: number }[] = [];
  const cauMoiTheoBai = new Map<number, CauMoi[]>();
  const conSot: string[] = [];
  const onTap: { id: number; ten: string; so: number }[] = [];

  // 1) Bài chủ đề bị chép trọn → sinh mới 30 câu, tắt 30 câu chép.
  for (const [lessonId, qs] of baiChepTron) {
    const ten = qs[0].lessonTitle;
    const boSinh = LA_ON_TAP.test(ten) ? null : boSinhCho(ten);
    if (!boSinh) {
      if (LA_ON_TAP.test(ten))
        onTap.push({ id: lessonId, ten, so: qs[0].lessonSort });
      else conSot.push(ten);
      continue;
    }
    const daCo = new Set<string>();
    const moi = ([1, 2, 3] as const).flatMap((m) =>
      sinhMuc(boSinh, rng(lessonId * 10 + m), m, lessonId, daCo),
    );
    cauMoiTheoBai.set(lessonId, moi);
    await tat(
      conn,
      dot,
      qs.map((q) => q.id),
    );
    for (const c of moi) await them(conn, dot, c);
    daSinh.push({ bai: ten, so: moi.length });
  }

  // 2) Bài ôn tập bị chép trọn → dựng lại từ câu của các bài chủ đề trong chương, đổi sang dạng khác.
  const baiChuDe = [...theoBai.entries()]
    .filter(
      ([id, qs]) =>
        !LA_ON_TAP.test(qs[0].lessonTitle) &&
        (!baiChepTron.some(([x]) => x === id) || cauMoiTheoBai.has(id)),
    )
    .map(([id, qs]) => ({ id, ten: qs[0].lessonTitle, so: qs[0].lessonSort }));
  const nguonCua = (b: { ten: string; so: number }) => {
    const truoc = baiChuDe.filter((x) => x.so < b.so);
    const chu = b.ten.toLowerCase();
    let loc = truoc;
    if (/ôn tập/.test(chu) && !/ôn tập chung/.test(chu)) {
      const tu = chu.includes('số liệu')
        ? /số liệu|khả năng/
        : chu.includes('hình học')
          ? /hình|góc|khối|mi-li|gam|nhiệt|chu vi|diện tích|đồng hồ|lịch|tiền|trung điểm/
          : chu.includes('biểu thức')
            ? /biểu thức|nhân|chia/
            : chu.includes('nhân, phép chia')
              ? /nhân|chia|gấp|giảm/
              : chu.includes('cộng, phép trừ')
                ? /cộng|trừ/
                : chu.includes('các số')
                  ? /số có|so sánh|làm tròn|la mã/
                  : null;
      if (tu) loc = truoc.filter((x) => tu.test(x.ten.toLowerCase()));
    } else if (!/ôn tập chung/.test(chu)) loc = truoc.slice(-6); // luyện tập chung: 6 bài chủ đề gần nhất
    return loc.length ? loc : truoc.slice(-6);
  };
  const daDungKhoa = new Set(ds.filter((q) => !banSao.has(q.id)).map(khoa));
  const ketQuaOnTap: { bai: string; nguon: number; so: number }[] = [];
  for (const b of onTap.sort((a, c) => a.so - c.so)) {
    const nguon = nguonCua(b);
    const r = rng(b.id);
    const moi: CauMoi[] = [];
    for (const muc of [1, 2, 3] as const) {
      const ung: Quiz[] = [];
      for (const n of nguon) {
        const cu = (theoBai.get(n.id) ?? []).filter(
          (q) => !banSao.has(q.id) && q.exerciseNumber === muc,
        );
        const sinh = (cauMoiTheoBai.get(n.id) ?? [])
          .filter((c) => c.exerciseNumber === muc)
          .map((c, i) => ({ ...c, id: -(n.id * 100 + i) }) as unknown as Quiz);
        ung.push(...cu, ...sinh);
      }
      const tronUng = ung
        .map((q) => ({ q, k: r() }))
        .sort((a, c) => a.k - c.k)
        .map((x) => x.q);
      let thu = 0;
      for (const q of tronUng) {
        if (moi.filter((c) => c.exerciseNumber === muc).length >= 10) break;
        const doi =
          thu % 2 === 0
            ? (sangDienSo(q) ?? sangDungSai(q, r))
            : (sangDungSai(q, r) ?? sangDienSo(q));
        const c =
          doi ??
          (q.questionType === 'fill_blank' ? dienSangDungSai(q, r) : null);
        if (!c) continue;
        const k = khoa(c as unknown as Quiz);
        if (daDungKhoa.has(k)) continue;
        daDungKhoa.add(k);
        moi.push({
          ...c,
          lessonId: b.id,
          exerciseNumber: muc,
          difficultyLevel: muc === 1 ? 'easy' : muc === 2 ? 'medium' : 'hard',
          sortOrder: moi.filter((x) => x.exerciseNumber === muc).length + 1,
        });
        thu++;
      }
    }
    await tat(
      conn,
      dot,
      (theoBai.get(b.id) ?? []).map((q) => q.id),
    );
    for (const c of moi) await them(conn, dot, c);
    ketQuaOnTap.push({ bai: b.ten, nguon: nguon.length, so: moi.length });
  }

  // 3) Câu chép lẻ trong các bài còn lại → tắt bản sao.
  const chepTronIds = new Set(baiChepTron.map(([id]) => id));
  const saoLe = ds
    .filter((q) => banSao.has(q.id) && !chepTronIds.has(q.lessonId))
    .map((q) => q.id);
  await tat(conn, dot, saoLe);

  return {
    tongCau: ds.length,
    banSao: banSao.size,
    baiChepTron: baiChepTron.length,
    baiSinhMoi: daSinh,
    baiOnTapDungLai: ketQuaOnTap,
    baiChepTronChuaXuLy: conSot,
    tatBanSaoLe: saoLe.length,
    mauSinh: [...cauMoiTheoBai.values()]
      .flat()
      .filter((_, i) => i % 23 === 0)
      .slice(0, 30),
  };
}

/** Câu điền (đã sinh) → câu đúng/sai với giá trị đúng hoặc lệch 1. */
function dienSangDungSai(
  q: Quiz,
  r: () => number,
): Omit<CauMoi, 'sortOrder'> | null {
  const gt = (q.correctAnswerJson as { b1?: string })?.b1;
  if (!gt || !/^\d+$/.test(gt)) return null;
  const dung = r() < 0.5;
  const hien = dung ? gt : String(Number(gt) + (r() < 0.5 ? 1 : 10));
  return {
    lessonId: q.lessonId,
    exerciseNumber: q.exerciseNumber,
    difficultyLevel: q.difficultyLevel ?? 'medium',
    questionType: 'true_false',
    questionText: `Đúng hay sai? ${q.questionText.replace('[b1]', hien)}`,
    optionsJson: null,
    correctAnswerJson: dung,
    explanation: dung
      ? (q.explanation ?? '')
      : `Sai. Kết quả đúng là ${gt}. ${q.explanation ?? ''}`.trim(),
  };
}

/* ── Toán 4–5: thêm dạng câu ── */
async function toan45(conn: Connection, dot: string): Promise<BaoCao> {
  const kq: BaoCao = {};
  for (const cid of KHOA_TOAN45) {
    const ds = await layCau(conn, cid);
    const nhom = new Map<string, Quiz[]>();
    for (const q of ds)
      nhom.set(`${q.lessonId}:${q.exerciseNumber}`, [
        ...(nhom.get(`${q.lessonId}:${q.exerciseNumber}`) ?? []),
        q,
      ]);
    let dien = 0,
      dsai = 0,
      noi = 0;
    const mau: unknown[] = [];
    for (const [k, qs] of nhom) {
      const r = rng(Number(k.replace(':', '')));
      const conLai = qs.filter((q) => q.questionType === 'single_choice');
      const doi: {
        goc: number[];
        cau: Omit<CauMoi, 'sortOrder'>;
        vt: number;
      }[] = [];
      // 1 câu nối (gộp 4 câu tính) nếu bài tập vẫn còn ≥ 7 câu
      const n = qs.length >= 10 ? sangNoi(conLai) : null;
      if (n) {
        doi.push({
          goc: n.goc,
          cau: n.cau,
          vt: Math.min(
            ...qs.filter((q) => n.goc.includes(q.id)).map((q) => q.sortOrder),
          ),
        });
        noi++;
      }
      const daDung = new Set(doi.flatMap((x) => x.goc));
      let soDien = 0,
        soDs = 0;
      for (const q of tronTheo(r, conLai)) {
        if (daDung.has(q.id)) continue;
        if (soDien < 2) {
          const c = sangDienSo(q);
          if (c) {
            doi.push({ goc: [q.id], cau: c, vt: q.sortOrder });
            daDung.add(q.id);
            soDien++;
            dien++;
            continue;
          }
        }
        if (soDs < 2) {
          const c = sangDungSai(q, r);
          if (c) {
            doi.push({ goc: [q.id], cau: c, vt: q.sortOrder });
            daDung.add(q.id);
            soDs++;
            dsai++;
            continue;
          }
        }
        if (soDien >= 2 && soDs >= 2) break;
      }
      for (const x of doi) {
        await tat(conn, dot, x.goc);
        await them(conn, dot, { ...x.cau, sortOrder: x.vt });
        if (mau.length < 12 && r() < 0.1)
          mau.push({ bai: qs[0].lessonTitle, ...x.cau });
      }
    }
    kq[`khoa${cid}`] = {
      baiTap: nhom.size,
      dienSo: dien,
      dungSai: dsai,
      noi,
      mau,
    };
  }
  return kq;
}
function tronTheo<T>(r: () => number, ds: T[]): T[] {
  return ds
    .map((x) => ({ x, k: r() }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.x);
}

/* ── Lời giải thích ── */
async function giai(conn: Connection, dot: string): Promise<BaoCao> {
  const [ds] = await conn.query<Quiz[]>(
    `SELECT q.* FROM quizzes q WHERE q.isActive = 1 AND (q.explanation REGEXP '^(Đáp án( đúng)? (là|:)|Chọn) [^.]{0,40}\\\\.?$' OR q.explanation REGEXP '^Sai\\\\. Đáp án đúng là [^.]{0,40}\\\\.( Đáp án( đúng)? (là|:) [^.]{0,40}\\\\.?)?$')`,
  );
  let doi = 0;
  const mau: { de: string; cu: string | null; moi: string }[] = [];
  for (const q of ds) {
    const moi = giaiThichMoi(q);
    if (!moi) continue;
    await sua(conn, dot, q, { explanation: moi });
    doi++;
    if (mau.length < 25 && doi % 20 === 1)
      mau.push({ de: q.questionText.slice(0, 90), cu: q.explanation, moi });
  }
  return { chiNhacDapAn: ds.length, daVietLai: doi, mau };
}

(async () => {
  const { conn, db } = await moKetNoi();
  const h = process.argv.find((a) => a.startsWith('--hoan='));
  if (h) {
    const n = await hoan(conn, h.slice(7));
    console.log(`↩ Đã hoàn tác ${n} thay đổi của đợt ${h.slice(7)} trên ${db}`);
    await conn.end();
    return;
  }
  const buoc = (
    process.argv.find((a) => a.startsWith('--buoc='))?.slice(7) ??
    'tu,toan3,toan45,giai'
  ).split(',');
  const dot = `noi-dung-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}`;
  console.log(
    `→ ${laThu() ? 'CHẠY THỬ (không ghi)' : 'GHI'} trên ${db}, đợt ${dot}, bước: ${buoc.join(', ')}`,
  );
  const bc: BaoCao = { dot, db, thu: laThu() };
  if (!laThu()) await conn.beginTransaction();
  try {
    if (buoc.includes('tu')) bc.tuKhongHop = await suaTuKhongHop(conn, dot);
    if (buoc.includes('toan3')) bc.toan3 = await toan3(conn, dot);
    if (buoc.includes('toan45')) bc.toan45 = await toan45(conn, dot);
    if (buoc.includes('giai')) bc.giaiThich = await giai(conn, dot);
    if (!laThu()) await conn.commit();
  } catch (e) {
    if (!laThu()) await conn.rollback();
    throw e;
  }
  const out = process.argv.find((a) => a.startsWith('--bao-cao='))?.slice(10);
  if (out) writeFileSync(out, JSON.stringify(bc, null, 2));
  const tom = JSON.parse(
    JSON.stringify(bc, (k, v) =>
      k === 'mau' || k === 'mauSinh'
        ? `(${Array.isArray(v) ? v.length : 0} mẫu)`
        : v,
    ),
  );
  console.log(JSON.stringify(tom, null, 1));
  await conn.end();
})().catch((e) => {
  console.error('✗', e);
  process.exit(1);
});
