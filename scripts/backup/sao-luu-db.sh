#!/usr/bin/env bash
# Sao lưu DB MySQL của api-hoccungbe: mysqldump → gzip → mã hoá AES-256 → kiểm lại → (tuỳ chọn) đẩy lên S3/R2.
#
# Chạy được ở 3 nơi với cùng một script:
#   - GitHub Actions (.github/workflows/backup-db.yml) — mặc định, mỗi ngày 02:00 giờ VN;
#   - cron trên máy chủ API:  set -a; . /var/www/behayhoc-api/shared/.env; set +a; bash sao-luu-db.sh
#   - máy dev (thử).
#
# Biến môi trường (cùng tên với .env của API):
#   DB_HOST DB_PORT DB_USERNAME DB_PASSWORD DB_NAME   bắt buộc
#   BACKUP_PASSPHRASE    bắt buộc — mật khẩu mã hoá. MẤT LÀ KHÔNG MỞ ĐƯỢC BẢN BACKUP.
#   BACKUP_DIR           thư mục lưu bản trên máy (mặc định ./backups)
#   BACKUP_GIU_NGAY      giữ bao nhiêu ngày trong BACKUP_DIR (mặc định 7)
#   BACKUP_S3_URI        tuỳ chọn, vd s3://behayhoc-backup/db — có thì đẩy lên (cần aws cli + AWS_*)
#   AWS_ENDPOINT_URL     tuỳ chọn, cho Cloudflare R2 / MinIO
#   BACKUP_S3_GIU_NGAY   giữ bao nhiêu bản ngày trên S3 (mặc định 30); bản đầu tháng giữ 12 tháng
set -euo pipefail

: "${DB_HOST:?Thiếu DB_HOST}" "${DB_USERNAME:?Thiếu DB_USERNAME}" "${DB_PASSWORD?Thiếu DB_PASSWORD}" "${DB_NAME:?Thiếu DB_NAME}"
: "${BACKUP_PASSPHRASE:?Thiếu BACKUP_PASSPHRASE — bản backup có dữ liệu trẻ em, không lưu bản không mã hoá}"
DB_PORT=${DB_PORT:-3306}
BACKUP_DIR=${BACKUP_DIR:-./backups}
GIU_NGAY=${BACKUP_GIU_NGAY:-7}
S3_GIU_NGAY=${BACKUP_S3_GIU_NGAY:-30}

mkdir -p "$BACKUP_DIR"
LUC=$(date -u +%Y%m%dT%H%M%SZ)
TEN="${DB_NAME}-${LUC}.sql.gz.enc"
FILE="$BACKUP_DIR/$TEN"

# Mật khẩu DB đi qua file tạm quyền 600 — không lộ trên dòng lệnh (ps) hay log.
CNF=$(mktemp)
trap 'rm -f "$CNF" "$FILE.tmp"' EXIT
chmod 600 "$CNF"
printf '[client]\nhost=%s\nport=%s\nuser=%s\npassword="%s"\ndefault-character-set=utf8mb4\n' \
  "$DB_HOST" "$DB_PORT" "$DB_USERNAME" "$DB_PASSWORD" > "$CNF"

# Cờ phụ thuộc bản mysqldump (MySQL 8 vs MariaDB).
CO=(--single-transaction --quick --routines --triggers --hex-blob --no-tablespaces --default-character-set=utf8mb4)
# Đọc help vào biến trước: `mysqldump --help | grep -q` dưới pipefail bị SIGPIPE → dò sai.
TRO_GIUP=$(mysqldump --help 2>/dev/null || true)
[[ "$TRO_GIUP" == *--set-gtid-purged* ]] && CO+=(--set-gtid-purged=OFF)   # RDS bật GTID: không kèm GTID để khôi phục được ở DB khác
[[ "$TRO_GIUP" == *--column-statistics* ]] && CO+=(--column-statistics=0)

echo "→ Sao lưu $DB_NAME @ $DB_HOST"
BAT_DAU=$(date +%s)
mysqldump --defaults-extra-file="$CNF" "${CO[@]}" "$DB_NAME" \
  | gzip -6 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$FILE.tmp"
mv "$FILE.tmp" "$FILE"

# ── Kiểm lại: giải mã được, gzip nguyên vẹn, mysqldump chạy hết, đủ số bảng ──
SO_BANG=$(mysql --defaults-extra-file="$CNF" -N -e \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DB_NAME' AND table_type='BASE TABLE'")
KIEM=$(openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$FILE" | gunzip \
  | awk '/^CREATE TABLE /{n++} /^-- Dump completed/{xong=1} END{print n+0, xong+0}')
read -r SO_CREATE XONG <<<"$KIEM"
if [ "$XONG" != "1" ]; then echo "✗ Bản backup bị cụt (không có dòng '-- Dump completed')" >&2; exit 1; fi
if [ "$SO_CREATE" -lt "$SO_BANG" ]; then echo "✗ Bản backup có $SO_CREATE bảng, DB có $SO_BANG bảng" >&2; exit 1; fi

# Chỉ ghi tên file (không kèm thư mục) để chép sang máy khác vẫn kiểm được.
(cd "$BACKUP_DIR" && if command -v sha256sum >/dev/null; then sha256sum "$TEN"; else shasum -a 256 "$TEN"; fi) > "$FILE.sha256"
CO_KB=$(( $(wc -c < "$FILE") / 1024 ))
echo "✓ $TEN — $SO_CREATE/$SO_BANG bảng, ${CO_KB} KB, $(( $(date +%s) - BAT_DAU )) giây"

# Dọn bản cũ trên máy.
find "$BACKUP_DIR" -name "${DB_NAME}-*.sql.gz.enc*" -mtime +"$GIU_NGAY" -delete 2>/dev/null || true

# ── Đẩy lên S3 / R2 (tuỳ chọn) ──
if [ -n "${BACKUP_S3_URI:-}" ]; then
  command -v aws >/dev/null || { echo "✗ Có BACKUP_S3_URI nhưng máy không có aws cli" >&2; exit 1; }
  S3=${BACKUP_S3_URI%/}
  EP=(); [ -n "${AWS_ENDPOINT_URL:-}" ] && EP=(--endpoint-url "$AWS_ENDPOINT_URL")
  aws "${EP[@]}" s3 cp --only-show-errors "$FILE" "$S3/ngay/$TEN"
  aws "${EP[@]}" s3 cp --only-show-errors "$FILE.sha256" "$S3/ngay/$TEN.sha256"
  # Bản đầu tháng giữ riêng (12 tháng).
  if [ "$(date -u +%d)" = "01" ]; then
    aws "${EP[@]}" s3 cp --only-show-errors "$FILE" "$S3/thang/$TEN"
  fi
  # Dọn: giữ S3_GIU_NGAY bản ngày mới nhất, 12 bản tháng mới nhất (tên file có ngày nên sắp xếp được).
  don() {
    aws "${EP[@]}" s3 ls "$S3/$1/" | awk '{print $4}' | grep -E '\.sql\.gz\.enc$' | sort -r | tail -n +"$(( $2 + 1 ))" \
      | while read -r f; do aws "${EP[@]}" s3 rm --only-show-errors "$S3/$1/$f"; aws "${EP[@]}" s3 rm --only-show-errors "$S3/$1/$f.sha256" || true; done
  }
  don ngay "$S3_GIU_NGAY"
  don thang 12
  echo "✓ Đã đẩy lên $S3/ngay/$TEN"
fi

# Cho workflow biết tên file vừa tạo.
[ -n "${GITHUB_OUTPUT:-}" ] && echo "file=$FILE" >> "$GITHUB_OUTPUT"
exit 0
