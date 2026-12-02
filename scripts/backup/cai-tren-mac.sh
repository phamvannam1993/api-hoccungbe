#!/usr/bin/env bash
# Cài sao lưu DB hằng ngày trên máy Mac (launchd), lưu file vào ~/Backups/behayhoc-db.
#
#   bash scripts/backup/cai-tren-mac.sh /đường/dẫn/api-hoccungbe/.env [giờ=2] [phút=0]
#
# - Đọc DB_* từ file .env của API (chỉ các dòng DB_*, không in ra).
# - Mật khẩu mã hoá bản backup: tạo ngẫu nhiên một lần, cất trong Keychain (dịch vụ "behayhoc-db-backup").
#   Xem lại:  security find-generic-password -s behayhoc-db-backup -w   → chép vào trình quản lý mật khẩu.
# - Máy ngủ đúng giờ hẹn thì launchd chạy bù khi máy thức dậy.
# - Lỗi → hiện thông báo macOS + ghi ~/Backups/behayhoc-db/nhat-ky.log.
# Gỡ:  launchctl bootout gui/$(id -u)/vn.behayhoc.sao-luu-db && rm ~/Library/LaunchAgents/vn.behayhoc.sao-luu-db.plist
set -euo pipefail

ENV_FILE=$(cd "$(dirname "${1:?Cách dùng: cai-tren-mac.sh <file .env của API> [giờ] [phút]}")" && pwd)/$(basename "$1")
GIO=${2:-2}; PHUT=${3:-0}
[ -f "$ENV_FILE" ] || { echo "✗ Không thấy $ENV_FILE" >&2; exit 1; }
for k in DB_HOST DB_USERNAME DB_PASSWORD DB_NAME; do
  grep -qE "^$k=" "$ENV_FILE" || { echo "✗ $ENV_FILE thiếu $k" >&2; exit 1; }
done
[ -x /opt/homebrew/opt/mysql-client@8.4/bin/mysqldump ] || echo "! Nên cài: brew install mysql-client@8.4 (mysqldump 9.x không đăng nhập được RDS dùng mysql_native_password)"
for c in openssl gzip; do command -v $c >/dev/null || { echo "✗ Thiếu $c" >&2; exit 1; }; done

GOC="$HOME/Backups/behayhoc-db"
mkdir -p "$GOC/bin" && chmod 700 "$GOC"
cp "$(dirname "$0")/sao-luu-db.sh" "$(dirname "$0")/khoi-phuc-db.sh" "$(dirname "$0")/tai-db-ve.sh" "$GOC/bin/"

DV=behayhoc-db-backup
if ! security find-generic-password -s "$DV" -a "$USER" >/dev/null 2>&1; then
  security add-generic-password -s "$DV" -a "$USER" -l "Mật khẩu mã hoá backup DB Bé Hay Học" \
    -w "$(openssl rand -base64 32)" -T /usr/bin/security
  echo "✓ Đã tạo mật khẩu mã hoá trong Keychain (dịch vụ: $DV)"
else
  echo "✓ Dùng mật khẩu mã hoá có sẵn trong Keychain (dịch vụ: $DV)"
fi

# Script launchd gọi mỗi ngày.
cat > "$GOC/bin/chay.sh" <<EOF
#!/usr/bin/env bash
set -euo pipefail
# mysql-client@8.4 trước: mysqldump 9.x đã bỏ mysql_native_password (tài khoản RDS đang dùng).
export PATH="/opt/homebrew/opt/mysql-client@8.4/bin:/opt/homebrew/opt/mysql-client/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
# Chỉ lấy DB_* từ .env (bỏ ngoặc kép bao quanh nếu có).
while IFS='=' read -r k v; do
  v=\${v%\$'\\r'}; v=\${v#\\"}; v=\${v%\\"}; v=\${v#\\'}; v=\${v%\\'}
  export "\$k=\$v"
done < <(grep -E '^DB_(HOST|PORT|USERNAME|PASSWORD|NAME)=' "$ENV_FILE")
export BACKUP_PASSPHRASE="\$(security find-generic-password -s $DV -a "\$USER" -w)"
export BACKUP_DIR="$GOC" BACKUP_GIU_NGAY=30
echo "=== \$(date '+%Y-%m-%d %H:%M:%S')"
if ! bash "$GOC/bin/sao-luu-db.sh"; then
  osascript -e 'display notification "Sao lưu DB Bé Hay Học THẤT BẠI — xem ~/Backups/behayhoc-db/nhat-ky.log" with title "Backup DB" sound name "Basso"' || true
  exit 1
fi
EOF
chmod 700 "$GOC/bin/"*.sh

NHAN=vn.behayhoc.sao-luu-db
PLIST="$HOME/Library/LaunchAgents/$NHAN.plist"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$NHAN</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$GOC/bin/chay.sh</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>$GIO</integer><key>Minute</key><integer>$PHUT</integer></dict>
  <key>StandardOutPath</key><string>$GOC/nhat-ky.log</string>
  <key>StandardErrorPath</key><string>$GOC/nhat-ky.log</string>
</dict>
</plist>
EOF
launchctl bootout "gui/$(id -u)/$NHAN" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
printf '✓ Đã hẹn sao lưu lúc %02d:%02d mỗi ngày → %s\n' "$GIO" "$PHUT" "$GOC"
echo "  Chạy ngay:  launchctl kickstart gui/$(id -u)/$NHAN   (xem $GOC/nhat-ky.log)"
