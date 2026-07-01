import { Hono } from 'hono'
import { sendEmail } from './smtp'

// 环境变量类型
interface Env {
  ASSETS: Fetcher
  DB: D1Database
  QQ_SMTP_HOST: string
  QQ_SMTP_PORT: string
  QQ_SMTP_USER: string
  QQ_SMTP_PASS: string
  REMINDER_TO_EMAIL: string
  REMINDER_DAYS: string
}

const app = new Hono<{ Bindings: Env }>()

// ============ VPS API ============

// 获取所有VPS列表
app.get('/api/vps', async (c) => {
  const result = await c.env.DB.prepare(
    'SELECT * FROM vps ORDER BY expiry_date ASC'
  ).all()
  return c.json(result.results)
})

// 创建VPS
app.post('/api/vps', async (c) => {
  const body = await c.req.json()

  if (!body.name?.trim()) return c.json({ error: '请填写VPS名称' }, 400)
  if (!body.ip_address?.trim()) return c.json({ error: '请填写IP地址' }, 400)
  if (!body.expiry_date) return c.json({ error: '请选择到期日期' }, 400)

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    'INSERT INTO vps (id, name, ip_address, expiry_date) VALUES (?, ?, ?, ?)'
  ).bind(id, body.name, body.ip_address, body.expiry_date).run()

  const result = await c.env.DB.prepare('SELECT * FROM vps WHERE id = ?').bind(id).first()
  return c.json(result, 201)
})

// 更新VPS
app.put('/api/vps/:id', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json()

  if (!body.name?.trim()) return c.json({ error: '请填写VPS名称' }, 400)
  if (!body.ip_address?.trim()) return c.json({ error: '请填写IP地址' }, 400)
  if (!body.expiry_date) return c.json({ error: '请选择到期日期' }, 400)

  await c.env.DB.prepare(
    `UPDATE vps SET name = ?, ip_address = ?, expiry_date = ?, updated_at = datetime('now') WHERE id = ?`
  ).bind(body.name, body.ip_address, body.expiry_date, id).run()

  const result = await c.env.DB.prepare('SELECT * FROM vps WHERE id = ?').bind(id).first()
  if (!result) return c.json({ error: 'VPS不存在' }, 404)
  return c.json(result)
})

// 删除VPS（级联删除续费记录）
app.delete('/api/vps/:id', async (c) => {
  const id = c.req.param('id')

  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM renewal_records WHERE vps_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM email_logs WHERE vps_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM vps WHERE id = ?').bind(id),
  ])

  return c.json({ success: true })
})

// ============ 续费记录 API ============

// 获取续费记录列表
app.get('/api/renewals', async (c) => {
  const vpsId = c.req.query('vps_id')
  const sortOrder = c.req.query('sort') || 'desc'

  let query = `
    SELECT r.*, v.name as vps_name, v.ip_address as vps_ip_address
    FROM renewal_records r
    LEFT JOIN vps v ON r.vps_id = v.id
  `
  const params: string[] = []

  if (vpsId) {
    query += ' WHERE r.vps_id = ?'
    params.push(vpsId)
  }

  query += ` ORDER BY r.renewal_date ${sortOrder === 'asc' ? 'ASC' : 'DESC'}`

  const stmt = c.env.DB.prepare(query)
  const result = params.length > 0 ? await stmt.bind(...params).all() : await stmt.all()

  const records = result.results.map((r: any) => ({
    id: r.id,
    vps_id: r.vps_id,
    renewal_date: r.renewal_date,
    amount: r.amount,
    period: r.period,
    remark: r.remark,
    created_at: r.created_at,
    updated_at: r.updated_at,
    vps: r.vps_name ? { name: r.vps_name, ip_address: r.vps_ip_address } : null,
  }))

  return c.json(records)
})

// 创建续费记录
app.post('/api/renewals', async (c) => {
  const body = await c.req.json()

  if (!body.vps_id) return c.json({ error: '请选择关联VPS' }, 400)
  if (!body.renewal_date) return c.json({ error: '请选择续费日期' }, 400)
  if (!body.amount || isNaN(parseFloat(body.amount)) || parseFloat(body.amount) < 0) {
    return c.json({ error: '请输入有效的续费金额' }, 400)
  }
  if (!body.period) return c.json({ error: '请选择续费周期' }, 400)

  // 检查VPS是否存在
  const vps = await c.env.DB.prepare('SELECT id FROM vps WHERE id = ?').bind(body.vps_id).first()
  if (!vps) return c.json({ error: '关联的VPS不存在' }, 400)

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    'INSERT INTO renewal_records (id, vps_id, renewal_date, amount, period, remark) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(
    id, body.vps_id, body.renewal_date,
    parseFloat(body.amount), body.period, body.remark || null
  ).run()

  const result = await c.env.DB.prepare('SELECT * FROM renewal_records WHERE id = ?').bind(id).first()
  return c.json(result, 201)
})

// 更新续费记录
app.put('/api/renewals/:id', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json()

  if (!body.vps_id) return c.json({ error: '请选择关联VPS' }, 400)
  if (!body.renewal_date) return c.json({ error: '请选择续费日期' }, 400)
  if (!body.amount || isNaN(parseFloat(body.amount)) || parseFloat(body.amount) < 0) {
    return c.json({ error: '请输入有效的续费金额' }, 400)
  }
  if (!body.period) return c.json({ error: '请选择续费周期' }, 400)

  await c.env.DB.prepare(
    `UPDATE renewal_records SET vps_id = ?, renewal_date = ?, amount = ?, period = ?, remark = ?, updated_at = datetime('now') WHERE id = ?`
  ).bind(
    body.vps_id, body.renewal_date,
    parseFloat(body.amount), body.period, body.remark || null, id
  ).run()

  const result = await c.env.DB.prepare('SELECT * FROM renewal_records WHERE id = ?').bind(id).first()
  if (!result) return c.json({ error: '续费记录不存在' }, 404)
  return c.json(result)
})

// 删除续费记录
app.delete('/api/renewals/:id', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare('DELETE FROM renewal_records WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// ============ 邮件提醒定时任务 ============

async function checkAndSendReminders(env: Env): Promise<void> {
  const reminderDays = parseInt(env.REMINDER_DAYS || '3')

  // 查找到期日为 N 天后的VPS
  const result = await env.DB.prepare(
    `SELECT * FROM vps WHERE expiry_date = date('now', '+${reminderDays} days')`
  ).all()

  const vpsList = result.results
  console.log(`[Reminder] 找到 ${vpsList.length} 台VPS将在 ${reminderDays} 天后到期`)

  const today = new Date().toISOString().split('T')[0]

  for (const vps of vpsList) {
    const v: any = vps

    // 检查今天是否已发送过邮件
    const existingLog = await env.DB.prepare(
      'SELECT id FROM email_logs WHERE vps_id = ? AND sent_date = ? AND status = ?'
    ).bind(v.id, today, 'success').first()

    if (existingLog) {
      console.log(`[Reminder] VPS ${v.name} 今天已发送过邮件，跳过`)
      continue
    }

    try {
      // 发送邮件
      const subject = `【VPS到期提醒】${v.name} 将在 ${reminderDays} 天后到期`
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #e74c3c;">VPS到期提醒</h2>
          <p>您好，您的VPS服务器即将到期，请及时续费：</p>
          <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p><strong>VPS名称：</strong>${v.name}</p>
            <p><strong>IP地址：</strong>${v.ip_address}</p>
            <p><strong>到期日期：</strong>${v.expiry_date}</p>
            <p><strong>剩余天数：</strong><span style="color: #e74c3c; font-weight: bold;">${reminderDays} 天</span></p>
          </div>
          <p style="color: #666;">请尽快完成续费，避免服务中断。</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #999;">此邮件由VPS到期提醒系统自动发送，请勿直接回复。</p>
        </div>
      `

      await sendEmail(
        {
          host: env.QQ_SMTP_HOST,
          port: parseInt(env.QQ_SMTP_PORT),
          user: env.QQ_SMTP_USER,
          pass: env.QQ_SMTP_PASS,
        },
        env.QQ_SMTP_USER,
        env.REMINDER_TO_EMAIL,
        subject,
        html
      )

      // 记录成功日志
      await env.DB.prepare(
        'INSERT INTO email_logs (id, vps_id, sent_date, status) VALUES (?, ?, ?, ?)'
      ).bind(crypto.randomUUID(), v.id, today, 'success').run()

      console.log(`[Reminder] VPS ${v.name} 邮件发送成功`)
    } catch (error: any) {
      console.error(`[Reminder] VPS ${v.name} 邮件发送失败:`, error.message)

      // 记录失败日志（次日会自动重试）
      await env.DB.prepare(
        'INSERT INTO email_logs (id, vps_id, sent_date, status, error_message) VALUES (?, ?, ?, ?, ?)'
      ).bind(crypto.randomUUID(), v.id, today, 'failed', error.message).run()
    }
  }
}

// ============ Worker 入口 ============

export default {
  // 处理 HTTP 请求
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    // API 路由交给 Hono 处理
    if (url.pathname.startsWith('/api/')) {
      return app.fetch(request, env)
    }

    // 其他请求交给静态资源处理
    return env.ASSETS.fetch(request)
  },

  // 定时任务触发
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(checkAndSendReminders(env))
  },
}
