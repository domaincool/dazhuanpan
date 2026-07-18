# 随机大转盘

一个基于 Next.js、React 和 TypeScript 的随机大转盘应用。适合抽签、分组、课堂互动和活动现场使用。

## 功能

- 自定义转盘选项和权重
- 支持预设方案与随机抽取
- 可通过 URL 分享转盘配置
- 响应式界面，支持桌面端和移动端
- 使用浏览器原生能力播放交互音效

## 本地运行

```bash
npm install
npm run dev
```

打开 <http://localhost:3000>。

生产构建：

```bash
npm run build
npm start
```

## 短链接数据库

自定义分享使用 PostgreSQL。完整部署步骤见 [PostgreSQL 短链接部署](docs/deployment-postgresql.md)。普通开发和转盘核心功能不需要数据库；测试存储层时使用：

```powershell
docker start dazhuanpan-postgres-test
$env:TEST_DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run test:db
```

## 技术栈

Next.js 15、React 18、TypeScript、Tailwind CSS。

## 可选数据测量

生产环境可配置 GA4 测量 ID：

```text
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

不配置时所有转盘功能正常，只是不发送 GA4 事件。上线后在 Google Search Console 验证 `https://dazhuanpan.com`，并提交 `/sitemap.xml`。

## 许可证

本项目使用 MIT 许可证，详见 [LICENSE](LICENSE)。
