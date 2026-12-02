#!/usr/bin/env bash
# Tải DB production về MySQL trên máy để làm việc local (không nối thẳng DB thật nữa).
#
#   bash tai-db-ve.sh            # dùng bản backup mới nhất trong ~/Backups/behayhoc-db
#   bash tai-db-ve.sh --moi      # sao lưu production ngay rồi tải bản đó về
#
# Biến (tuỳ chọn): LOCAL_DB_NAME (mặc định behayhoc_local), LOCAL_DB_HOST (127.0.0.1),
#   LOCAL_DB_PORT (3306), LOCAL_DB_USER (root), LOCAL_DB_PASSWORD (rỗng), BACKUP_DIR.
#
# An toàn: chỉ chạy với MySQL trên máy, chỉ thay DB có tên kết thúc bằng _local
# (bản sao để làm việc, mất thì tải lại). Khôi phục vào DB tạm trước; tạm hỏng thì DB cũ còn nguyên.
set -euo pipefail
export PATH="/opt/homebrew/opt/mysql-client@8.4/bin:$PATH"

GOC=${BACKUP_DIR:-$HOME/Backups/behayhoc-db}
DICH=${LOCAL_DB_NAME:-behayhoc_local}
HOST=${LOCAL_DB_HOST:-127.0.0.1}
PORT=${LOCAL_DB_PORT:-3306}
USER_DB=${LOCAL_DB_USER:-root}
PASS_DB=${LOCAL_DB_PASSWORD:-}

[[ "$HOST" == 127.0.0.1 || "$HOST" == localhost ]] || { echo "✗ Chỉ tải về MySQL trên máy (LOCAL_DB_HOST=$HOST)" >&2; exit 1; }
[[ "$DICH" =~ ^[A-Za-z0-9_]+_local$ ]] || { echo "✗ Tên DB phải kết thúc bằng _local (đang là $DICH)" >&2; exit 1; }

if [ "${1:-}" = "--moi" ]; then
  echo "→ Sao lưu production mới"
  bash "$GOC/bin/chay.sh"
fi
FILE=$(ls -t "$GOC"/*.sql.gz.enc 2>/dev/null | head -1 || true)
[ -n "$FILE" ] || { echo "✗ Chưa có bản backup nào trong $GOC — chạy: bash tai-db-ve.sh --moi" >&2; exit 1; }
TUOI=$(( ($(date +%s) - $(stat -f %m "$FILE" 2>/dev/null || stat -c %Y "$FILE")) / 3600 ))
echo "→ Dùng $(basename "$FILE") (cách đây ${TUOI} giờ)"

export BACKUP_PASSPHRASE="${BACKUP_PASSPHRASE:-$(security find-generic-password -s behayhoc-db-backup -a "$USER" -w)}"
export DB_HOST=$HOST DB_PORT=$PORT DB_USERNAME=$USER_DB DB_PASSWORD=$PASS_DB

CNF=$(mktemp); trap 'rm -f "$CNF"' EXIT; chmod 600 "$CNF"
printf '[client]\nhost=%s\nport=%s\nuser=%s\npassword="%s"\n' "$HOST" "$PORT" "$USER_DB" "$PASS_DB" > "$CNF"
sql() { mysql --defaults-extra-file="$CNF" -N -e "$1"; }

# 1) Khôi phục vào DB tạm (khoi-phuc-db.sh tự kiểm sha256, mật khẩu, tự dọn nếu hỏng).
TAM="${DICH}__tam"
sql "DROP DATABASE IF EXISTS $TAM"
bash "$(dirname "$0")/khoi-phuc-db.sh" "$FILE" "$TAM"

# 2) Tạm ổn → thay DB _local cũ bằng bản mới (khôi phục lại lần nữa thẳng vào tên thật — vài giây,
#    tránh RENAME TABLE vốn không mang trigger sang DB khác).
sql "DROP DATABASE IF EXISTS $DICH"
bash "$(dirname "$0")/khoi-phuc-db.sh" "$FILE" "$DICH" | grep -v "sha256 khớp" || true
sql "DROP DATABASE IF EXISTS $TAM"

SO=$(sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DICH' AND table_type='BASE TABLE'")
DONG=$(sql "SELECT COALESCE(SUM(table_rows),0) FROM information_schema.tables WHERE table_schema='$DICH'")
echo
echo "✓ DB $DICH sẵn sàng: $SO bảng, ~$DONG dòng (dữ liệu tới lúc sao lưu)."
echo "  Cho API local dùng DB này — trong api-hoccungbe/.env:"
echo "    DB_HOST=$HOST"
echo "    DB_PORT=$PORT"
echo "    DB_USERNAME=$USER_DB"
echo "    DB_PASSWORD=$PASS_DB"
echo "    DB_NAME=$DICH"
