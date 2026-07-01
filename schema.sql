-- D1数据库 schema (SQLite)
-- VPS到期提醒系统

-- VPS表
CREATE TABLE IF NOT EXISTS vps (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- 续费记录表
CREATE TABLE IF NOT EXISTS renewal_records (
  id TEXT PRIMARY KEY,
  vps_id TEXT NOT NULL,
  renewal_date TEXT NOT NULL,
  amount REAL NOT NULL,
  period TEXT NOT NULL,
  remark TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (vps_id) REFERENCES vps(id) ON DELETE CASCADE
);

-- 邮件提醒日志表
CREATE TABLE IF NOT EXISTS email_logs (
  id TEXT PRIMARY KEY,
  vps_id TEXT NOT NULL,
  sent_date TEXT NOT NULL,
  status TEXT NOT NULL,
  error_message TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (vps_id) REFERENCES vps(id) ON DELETE CASCADE
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_vps_expiry_date ON vps(expiry_date);
CREATE INDEX IF NOT EXISTS idx_renewal_records_vps_id ON renewal_records(vps_id);
CREATE INDEX IF NOT EXISTS idx_renewal_records_renewal_date ON renewal_records(renewal_date);
CREATE INDEX IF NOT EXISTS idx_email_logs_vps_id ON email_logs(vps_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_sent_date ON email_logs(sent_date);
