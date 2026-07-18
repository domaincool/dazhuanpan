# PostgreSQL 短链接部署

以下命令适用于 Ubuntu/Debian 单机，项目目录为 `/var/www/dazhuanpan`，Next.js 监听 `127.0.0.1:3000`。

## 安装和初始化

```bash
sudo apt update
sudo apt install -y postgresql postgresql-client

DB_PASSWORD="$(openssl rand -hex 24)"
sudo -u postgres psql --set=app_password="$DB_PASSWORD" <<'SQL'
CREATE ROLE dazhuanpan_app LOGIN PASSWORD :'app_password';
CREATE DATABASE dazhuanpan;
GRANT CONNECT ON DATABASE dazhuanpan TO dazhuanpan_app;
SQL

sudo -u postgres psql -d dazhuanpan -f /var/www/dazhuanpan/db/migrations/001_create_wheel_shares.sql
sudo -u postgres psql -d dazhuanpan <<'SQL'
GRANT USAGE ON SCHEMA public TO dazhuanpan_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON wheel_shares, wheel_share_reports TO dazhuanpan_app;
GRANT USAGE, SELECT ON SEQUENCE wheel_share_reports_id_seq TO dazhuanpan_app;
SQL

sudo install -m 600 /dev/null /etc/dazhuanpan.env
printf 'DATABASE_URL=postgresql://dazhuanpan_app:%s@127.0.0.1:5432/dazhuanpan\n' "$DB_PASSWORD" \
  | sudo tee /etc/dazhuanpan.env >/dev/null
unset DB_PASSWORD
```

让 Next.js 的 systemd 服务使用 `EnvironmentFile=/etc/dazhuanpan.env`，然后执行：

```bash
cd /var/www/dazhuanpan
npm ci
npm run build
sudo systemctl restart dazhuanpan
```

## Nginx 限流

在 `nginx.conf` 的 `http` 块中加入：

```nginx
include /var/www/dazhuanpan/deploy/nginx/rate-limit-zones.conf;
```

在 `dazhuanpan.com` 的 `server` 块中、通用 `location /` 之前加入：

```nginx
include /var/www/dazhuanpan/deploy/nginx/share-api-locations.conf;
```

然后验证并重载：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## 每日清理

```bash
sudo sh -c 'printf "%s\n" "17 3 * * * root cd /var/www/dazhuanpan && set -a && . /etc/dazhuanpan.env && set +a && /usr/bin/npm run db:cleanup >> /var/log/dazhuanpan-cleanup.log 2>&1" > /etc/cron.d/dazhuanpan-cleanup'
sudo chmod 644 /etc/cron.d/dazhuanpan-cleanup
```

## 人工禁用

```bash
sudo -u postgres psql -d dazhuanpan -c "UPDATE wheel_shares SET disabled_at = now(), disabled_reason = 'manual moderation' WHERE code = 'AbCdEf123_';"
```

禁用前先查看对应举报：

```bash
sudo -u postgres psql -d dazhuanpan -c "SELECT reason, detail, created_at FROM wheel_share_reports WHERE share_code = 'AbCdEf123_' ORDER BY created_at DESC;"
```
