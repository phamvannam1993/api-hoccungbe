# Sao lưu DB hằng ngày

Script: `scripts/backup/sao-luu-db.sh` (sao lưu), `scripts/backup/khoi-phuc-db.sh` (khôi phục), `scripts/backup/cai-tren-mac.sh` (cài chạy hằng ngày trên Mac).

**Mỗi bản:** `mysqldump --single-transaction` (không khoá bảng, không làm chậm app) → gzip → **mã hoá AES-256** (DB có dữ liệu trẻ em) → kiểm lại ngay: giải mã được, có dòng kết thúc của mysqldump, đủ số bảng → ghi `.sha256`.

## Trên Mac (đang chạy)

```bash
brew install mysql-client@8.4          # mysqldump 9.x không đăng nhập được RDS (mysql_native_password)
bash scripts/backup/cai-tren-mac.sh /Users/macos/Nam/api-hoccungbe/.env 2 0   # 02:00 mỗi ngày
```

- File: `~/Backups/behayhoc-db/<DB>-<giờ UTC>.sql.gz.enc` (+ `.sha256`), giữ 30 ngày; nhật ký `nhat-ky.log`.
- Máy ngủ lúc 02:00 thì launchd chạy bù khi máy thức. Lỗi → thông báo macOS.
- Mật khẩu mã hoá nằm trong Keychain, dịch vụ `behayhoc-db-backup`. **Chép ra trình quản lý mật khẩu** — mất là không mở được bản nào:
  `security find-generic-password -s behayhoc-db-backup -w`
- Chạy ngay: `launchctl kickstart gui/$(id -u)/vn.behayhoc.sao-luu-db`
- Gỡ: `launchctl bootout gui/$(id -u)/vn.behayhoc.sao-luu-db && rm ~/Library/LaunchAgents/vn.behayhoc.sao-luu-db.plist`

## Mở một bản

Khôi phục vào **DB mới** (script không bao giờ ghi đè DB đang có dữ liệu; hỏng giữa chừng thì tự xoá DB dở):

```bash
export PATH="/opt/homebrew/opt/mysql-client@8.4/bin:$PATH"
BACKUP_PASSPHRASE="$(security find-generic-password -s behayhoc-db-backup -w)" \
DB_HOST=127.0.0.1 DB_USERNAME=root DB_PASSWORD= \
  bash ~/Backups/behayhoc-db/bin/khoi-phuc-db.sh ~/Backups/behayhoc-db/<file>.sql.gz.enc ten_db_moi
```

Chỉ cần file `.sql`:

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in <file>.sql.gz.enc \
  -pass pass:"$(security find-generic-password -s behayhoc-db-backup -w)" | gunzip > ra.sql
```

## Chạy ở nơi khác

Cùng script chạy được bằng cron trên máy chủ API:
`set -a; . /var/www/behayhoc-api/shared/.env; set +a; BACKUP_PASSPHRASE=... bash sao-luu-db.sh`.
Đặt `BACKUP_S3_URI` (+ `AWS_*`, `AWS_ENDPOINT_URL` cho R2) để đẩy thêm lên S3/R2: giữ 30 bản ngày + 12 bản đầu tháng.

## Đã kiểm (02/12/2026)

DB thử: dữ liệu khôi phục khớp checksum từng bảng (tiếng Việt, JSON, BLOB, trigger, procedure); không ghi đè DB có dữ liệu; sai mật khẩu / file bị sửa / dump cụt đều bị chặn.
DB production: 68/68 bảng, 3,7 MB mã hoá, 54 giây; khôi phục vào MySQL local → 68/68 bảng khớp số dòng (108.282 dòng).
