# CI/CD — API Bé Hay Học (NestJS)

## Đang có gì

| Workflow | Chạy khi | Làm gì |
|---|---|---|
| `CI` (`.github/workflows/ci.yml`) | mỗi PR, mỗi lần đẩy lên `main` | `npm ci` → `tsc` → `jest` → `nest build` (kiểm có `dist/src/main.js`) |
| `Deploy` (`.github/workflows/deploy.yml`) | đẩy lên `main`, hoặc bấm **Run workflow** | build trên GitHub → gửi gói lên máy chủ qua SSH → `npm ci` → đổi bản → `pm2 reload` → gọi thử `/api/courses?limit=1` → hỏng thì **tự lùi về bản cũ** |

Chưa điền secrets thì `Deploy` chỉ build rồi dừng (có ghi chú), không báo lỗi.

## Cài một lần trên máy chủ

1. Máy chủ cần `node` 22, `npm`, `pm2`, `curl`, `tar`. Cho pm2 tự bật lại khi máy chủ khởi động lại (chạy một lần):
   ```bash
   pm2 startup        # in ra một lệnh sudo — chạy đúng lệnh đó
   ```
   Mỗi lần deploy, script đã `pm2 save` nên danh sách tiến trình luôn được nhớ.
2. Tạo thư mục và đưa file môi trường thật vào (file này **không** đi qua GitHub):
   ```bash
   sudo mkdir -p /var/www/behayhoc-api/shared && sudo chown $USER /var/www/behayhoc-api -R
   cp /đường/dẫn/.env-đang-chạy /var/www/behayhoc-api/shared/.env
   ```
3. Tạo khoá SSH riêng cho deploy (không dùng khoá cá nhân):
   ```bash
   ssh-keygen -t ed25519 -N "" -f ~/deploy_behayhoc -C "github-actions-deploy"
   cat ~/deploy_behayhoc.pub >> ~/.ssh/authorized_keys
   ssh-keyscan -p 22 localhost   # lấy dòng để điền DEPLOY_KNOWN_HOSTS (thay localhost bằng IP/tên máy)
   ```
4. GitHub → repo → **Settings → Environments → New environment** tên `production`
   (bật *Required reviewers* nếu muốn duyệt tay trước mỗi lần deploy).

## Điền vào environment `production`

**Secrets**

| Tên | Giá trị |
|---|---|
| `DEPLOY_SSH_HOST` | IP/tên máy chủ |
| `DEPLOY_SSH_USER` | user SSH (user chạy pm2) |
| `DEPLOY_SSH_KEY` | nội dung file `~/deploy_behayhoc` (khoá riêng) |
| `DEPLOY_KNOWN_HOSTS` | dòng từ `ssh-keyscan` (nên điền, tránh giả mạo máy chủ) |
| `DEPLOY_SSH_PORT` | tuỳ chọn, mặc định 22 |

**Variables**

| Tên | Mặc định | Ghi chú |
|---|---|---|
| `DEPLOY_APP_DIR` | `/var/www/behayhoc-api` | thư mục chứa `releases/`, `shared/`, `current` |
| `DEPLOY_PM2_NAME` | `behayhoc-api` | **đặt đúng tên tiến trình pm2 đang chạy** (`pm2 ls`) — khác tên thì bản mới sẽ tranh cổng với bản cũ |
| `DEPLOY_APP_PORT` | `3001` | cổng nginx đang trỏ tới |
| `DEPLOY_HEALTH_PATH` | `/api/courses?limit=1` | đường gọi thử sau khi chạy |

> Deploy **không** tự chạy script tạo bảng (`npm run db:*`). Script nào cần thì chạy tay trên máy chủ: `cd /var/www/behayhoc-api/current && npx ts-node -r tsconfig-paths/register src/database/<script>.ts`.
> Lưu ý: `ecosystem.config.js` cũ trỏ `dist/main.js` (sai — build ra `dist/src/main.js`) và tên `dropshipping-api-game`; workflow không dùng file đó.

## Lần deploy đầu tiên

Tiến trình pm2 cũ (deploy tay) đang chạy ở thư mục khác → lần đầu script sẽ xoá tiến trình đó và chạy lại từ `/var/www/behayhoc-api/current` (ngắt vài giây). Từ lần sau chỉ `pm2 reload`.
Nên chạy lần đầu bằng **Actions → Deploy → Run workflow** lúc ít người dùng và xem log.

## Lùi bản bằng tay

```bash
ls -t /var/www/behayhoc-api/releases            # 5 bản gần nhất
ln -sfn /var/www/behayhoc-api/releases/<bản> /var/www/behayhoc-api/current && pm2 reload behayhoc-api
```

Lệnh chạy app: `node dist/src/main.js` (cwd = `/var/www/behayhoc-api/current`, `.env` = symlink tới `shared/.env`).
