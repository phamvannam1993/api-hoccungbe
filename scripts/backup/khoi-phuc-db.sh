#!/usr/bin/env bash
# Khôi phục một bản backup vào một DB MỚI (không bao giờ ghi đè DB đang có dữ liệu).
#
#   BACKUP_PASSPHRASE=... DB_HOST=... DB_USERNAME=... DB_PASSWORD=... \
#     bash khoi-phuc-db.sh <file.sql.gz.enc> <ten_db_moi>
#
# Khôi phục xong thì kiểm dữ liệu trong DB mới, rồi mới đổi DB_NAME của API sang DB đó
# (hoặc tự đổi tên bảng). Script cố ý không có cờ "ghi đè DB đang chạy".
set -euo pipefail

FILE=${1:?Cách dùng: khoi-phuc-db.sh <file.sql.gz.enc> <ten_db_moi>}
DICH=${2:?Thiếu tên DB mới}
: "${DB_HOST:?Thiếu DB_HOST}" "${DB_USERNAME:?Thiếu DB_USERNAME}" "${DB_PASSWORD?Thiếu DB_PASSWORD}"
: "${BACKUP_PASSPHRASE:?Thiếu BACKUP_PASSPHRASE}"
DB_PORT=${DB_PORT:-3306}
[[ "$DICH" =~ ^[A-Za-z0-9_]+$ ]] || { echo "✗ Tên DB chỉ gồm chữ, số, _" >&2; exit 1; }

if [ -f "$FILE.sha256" ]; then
  (cd "$(dirname "$FILE")" && { sha256sum -c "$(basename "$FILE").sha256" 2>/dev/null || shasum -a 256 -c "$(basename "$FILE").sha256"; }) >/dev/null \
    || { echo "✗ Sai mã kiểm sha256 — file hỏng hoặc bị sửa" >&2; exit 1; }
  echo "✓ sha256 khớp"
fi

CNF=$(mktemp); trap 'rm -f "$CNF"' EXIT; chmod 600 "$CNF"
printf '[client]\nhost=%s\nport=%s\nuser=%s\npassword="%s"\ndefault-character-set=utf8mb4\n' \
  "$DB_HOST" "$DB_PORT" "$DB_USERNAME" "$DB_PASSWORD" > "$CNF"

SO=$(mysql --defaults-extra-file="$CNF" -N -e \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DICH'")
if [ "$SO" != "0" ]; then
  echo "✗ DB '$DICH' đã có $SO bảng. Chọn tên khác — script không ghi đè DB đang có dữ liệu." >&2
  exit 1
fi

# Thử giải mã trước khi tạo gì: sai mật khẩu thì báo rõ.
if ! openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$FILE" 2>/dev/null | gunzip -t 2>/dev/null; then
  echo "✗ Không giải mã được — sai BACKUP_PASSPHRASE hoặc file hỏng" >&2
  exit 1
fi

mysql --defaults-extra-file="$CNF" -e "CREATE DATABASE IF NOT EXISTS \`$DICH\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
# Khôi phục hỏng giữa chừng → xoá DB vừa tạo (trước đó nó rỗng), không để lại DB dở dang.
don_dep() {
  if [ "${XONG:-0}" != 1 ]; then
    mysql --defaults-extra-file="$CNF" -e "DROP DATABASE IF EXISTS $DICH" 2>/dev/null && echo "↩ Đã xoá DB dở dang $DICH" >&2
  fi
  rm -f "$CNF"
}
trap don_dep EXIT
echo "→ Khôi phục $(basename "$FILE") vào $DICH"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$FILE" | gunzip \
  | mysql --defaults-extra-file="$CNF" "$DICH"

XONG=1
SAU=$(mysql --defaults-extra-file="$CNF" -N -e \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DICH' AND table_type='BASE TABLE'")
echo "✓ Đã khôi phục $SAU bảng vào $DICH"
