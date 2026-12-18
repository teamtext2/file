# Spac2 File Worker (`file.spac2.com`)

## 1. Tạo D1 & R2 trên Cloudflare
```bash
npx wrangler d1 create spac2-file-db
npx wrangler r2 bucket create spac2-file-vault
```
Cập nhật `database_id` vào `wrangler.toml`, sau đó chạy schema:
```bash
npx wrangler d1 execute spac2-file-db --remote --file=./schema.sql
```

## 2. Cấu hình Secrets
```bash
npx wrangler secret put SPAC2_JWT_SECRET
npx wrangler secret put FILE_MASTER_SECRET
```
- `SPAC2_JWT_SECRET`: trùng với secret của `sever.spac2.com` để xác thực phiên đăng nhập chung của Spac2.
- `FILE_MASTER_SECRET`: chuỗi bí mật ngẫu nhiên (32+ bytes) dùng kết hợp với `key_salt` của từng user trong D1 để bọc (wrap) khóa AES-256-GCM của mỗi file trên R2.

## 3. Deploy Worker
```bash
npx wrangler deploy
```
Gắn custom domain hoặc route API cho `file.spac2.com` (ví dụ `api.file.spac2.com` hoặc `file-worker...workers.dev`), rồi cập nhật `API_BASE` trong `file/js/file.js`.
