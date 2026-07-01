# VPS到期提醒系统

管理和监控VPS服务器到期时间的全栈应用，通过QQ邮箱提前提醒用户续费。

## 技术栈

- **前端**: React 18 + Vite + React Router
- **后端**: Cloudflare Workers (Hono框架) 
- **数据库**: Cloudflare D1 (SQLite)
- **邮件**: QQ邮箱 SMTP (通过 Cloudflare TCP Sockets)
- **部署**: Cloudflare Workers (前端+后端一体化部署)

## 项目结构

```
.
├── frontend/                  # React前端
│   ├── src/
│   │   ├── components/        # 组件
│   │   ├── pages/             # 页面
│   │   ├── lib/
│   │   │   ├── api.js         # API客户端
│   │   │   └── utils.js       # 工具函数
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── public/
│   ├── package.json
│   └── vite.config.js
├── worker/                    # Cloudflare Worker
│   ├── src/
│   │   ├── index.ts           # API路由 + Cron定时任务
│   │   └── smtp.ts            # QQ邮箱SMTP客户端
│   ├── wrangler.toml          # Worker配置
│   ├── package.json
│   └── tsconfig.json
├── schema.sql                 # D1数据库建表SQL
└── README.md
```

## 一键部署（推荐）

### 方式一：GitHub Actions 自动部署

推送代码到 `main` 分支即自动部署到 Cloudflare。

#### 前置准备

1. **Cloudflare API Token**
   - 登录 Cloudflare Dashboard
   - 进入 My Profile → API Tokens → Create Token
   - 选择「Edit Cloudflare Workers」模板
   - 权限勾选：Account - Workers Scripts - Edit，Zone - Workers Routes - Edit
   - 生成并复制 Token

2. **Cloudflare Account ID**
   - 在 Cloudflare Dashboard 首页右侧找到 Account ID
   - 或进入 Workers & Pages 页面，右侧有 Account ID

3. **创建 D1 数据库（仅首次）**
   - 在 Cloudflare Dashboard → D1 SQL Database → Create database
   - 名称填 `vps-reminder-db`
   - 创建后复制 Database ID

4. **初始化数据库表（仅首次）**
   - 在 D1 数据库页面 → Console
   - 粘贴 `schema.sql` 中的 SQL 语句并执行
   - 或用 wrangler 命令：
     ```bash
     npx wrangler d1 execute vps-reminder-db --remote --file=./schema.sql
     ```

#### 配置 GitHub Secrets

在 GitHub 仓库进入 **Settings → Secrets and variables → Actions → New repository secret**，添加以下 Secret：

| Secret 名称 | 说明 | 示例 |
|-------------|------|------|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API Token | `xxxxxxxxxxxxxxxx` |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 账户 ID | `xxxxxxxxxxxxxxxx` |
| `D1_DATABASE_ID` | D1 数据库 ID | `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` |
| `QQ_SMTP_USER` | QQ邮箱地址（发件人） | `your_qq@qq.com` |
| `QQ_SMTP_PASS` | QQ邮箱授权码 | `xxxxxxxxxxxxxxxx` |
| `REMINDER_TO_EMAIL` | 收件人邮箱 | `recipient@example.com` |

> **QQ邮箱授权码获取**：登录QQ邮箱 → 设置 → 账户 → 开启IMAP/SMTP服务 → 获取授权码

#### 触发部署

- **自动部署**：推送代码到 `main` 分支自动触发
- **手动部署**：GitHub 仓库 → Actions → Deploy to Cloudflare → Run workflow → 选择 main → Run

部署成功后，Worker 访问地址会在 Actions 日志中显示。

---

## 手动部署步骤

### 1. 安装 Cloudflare Wrangler CLI

```bash
npm install -g wrangler
wrangler login
```

### 2. 创建 D1 数据库

```bash
cd worker
npx wrangler d1 create vps-reminder-db
```

执行后会输出数据库ID，将其填入 `worker/wrangler.toml` 的 `database_id` 字段。

### 3. 初始化数据库表

```bash
# 本地开发环境
npx wrangler d1 execute vps-reminder-db --file=../schema.sql

# 远程生产环境
npx wrangler d1 execute vps-reminder-db --remote --file=../schema.sql
```

### 4. 配置 QQ 邮箱

#### 获取QQ邮箱授权码

1. 登录 [QQ邮箱](https://mail.qq.com/)
2. 进入 设置 → 账户
3. 找到「POP3/IMAP/SMTP/Exchange/CardDAV/CalDAV服务」
4. 开启「IMAP/SMTP服务」
5. 按提示用手机发送短信获取**授权码**（不是QQ密码）

#### 设置 Worker 环境变量

```bash
cd worker

# QQ邮箱地址（发件人）
npx wrangler secret put QQ_SMTP_USER
# 输入: your_qq@qq.com

# QQ邮箱授权码
npx wrangler secret put QQ_SMTP_PASS
# 输入: 你的授权码

# 收件人邮箱
npx wrangler secret put REMINDER_TO_EMAIL
# 输入: recipient@example.com
```

### 5. 构建前端

```bash
cd frontend
npm install
npm run build
```

### 6. 部署到 Cloudflare

```bash
cd worker
npm install
npx wrangler deploy
```

部署成功后会输出 Worker URL，如 `https://vps-reminder.<your-subdomain>.workers.dev`，直接访问即可使用。

## 本地开发

### 启动 Worker（端口8787）

```bash
cd worker
npm install
npx wrangler dev
```

### 启动前端（端口3000）

另开一个终端：

```bash
cd frontend
npm install
npm run dev
```

前端通过 Vite proxy 将 `/api/*` 请求代理到 `http://localhost:8787`。

访问 http://localhost:3000 即可。

## 功能说明

### VPS管理
- 添加/编辑/删除VPS（名称、IP地址、到期日期）
- 自动计算剩余天数
- 状态标识：正常（>3天）/ 即将到期（0-3天）/ 已过期（<0天）

### 续费记录
- 为VPS添加续费记录（日期、金额、周期、备注）
- 按VPS筛选，按日期排序
- 删除VPS时关联续费记录同步删除

### 邮件提醒
- 每天9:00（北京时间）自动检查
- 到期前3天发送QQ邮件提醒
- 邮件包含VPS名称、IP、到期日期、剩余天数
- 发送失败自动记录日志，次日重试

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/vps | 获取VPS列表 |
| POST | /api/vps | 创建VPS |
| PUT | /api/vps/:id | 更新VPS |
| DELETE | /api/vps/:id | 删除VPS |
| GET | /api/renewals?vps_id= | 获取续费记录 |
| POST | /api/renewals | 创建续费记录 |
| PUT | /api/renewals/:id | 更新续费记录 |
| DELETE | /api/renewals/:id | 删除续费记录 |

## 常见问题

### Q: 邮件发送失败怎么办？
1. 检查QQ邮箱授权码是否正确（不是QQ密码）
2. 确认QQ邮箱已开启IMAP/SMTP服务
3. 查看 Worker 日志：`npx wrangler tail`
4. 检查 `email_logs` 表中的错误记录

### Q: 如何修改提醒天数？
编辑 `worker/wrangler.toml` 中的 `REMINDER_DAYS` 值。

### Q: 如何手动触发邮件检查？
```bash
curl -X POST https://your-worker-url.workers.dev/api/vps \
  # 或者直接在Cloudflare Dashboard中手动触发Cron
```
也可以在 Cloudflare Dashboard → Workers → 你的Worker → Triggers 中手动触发。

## License

MIT
