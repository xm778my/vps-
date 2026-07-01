// QQ邮箱 SMTP 客户端 - 基于 Cloudflare TCP Sockets
// 使用 smtp.qq.com:465 (SSL/TLS)

import { connect } from 'cloudflare:sockets'

/**
 * UTF-8 字符串转 Base64
 */
function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * SMTP 客户端类
 */
class SMTPClient {
  private reader: ReadableStreamDefaultReader<Uint8Array>
  private writer: WritableStreamDefaultWriter<Uint8Array>
  private buffer: string = ''

  private constructor(socket: Socket) {
    this.reader = socket.readable.getReader()
    this.writer = socket.writable.getWriter()
  }

  static async connect(host: string, port: number): Promise<SMTPClient> {
    const socket = connect(
      { hostname: host, port: port },
      { secureTransport: 'on' }
    )
    return new SMTPClient(socket)
  }

  /** 读取一行（以 \r\n 结尾） */
  private async readLine(): Promise<string> {
    while (true) {
      const idx = this.buffer.indexOf('\r\n')
      if (idx >= 0) {
        const line = this.buffer.substring(0, idx)
        this.buffer = this.buffer.substring(idx + 2)
        return line
      }
      const { done, value } = await this.reader.read()
      if (done) throw new Error('SMTP连接已关闭')
      this.buffer += new TextDecoder().decode(value)
    }
  }

  /** 读取 SMTP 响应（可能多行） */
  private async readResponse(): Promise<{ code: number; message: string }> {
    let code = 0
    const messages: string[] = []

    while (true) {
      const line = await this.readLine()
      if (line.length >= 4) {
        code = parseInt(line.substring(0, 3))
        if (line[3] === ' ') {
          messages.push(line.substring(4))
          break
        } else if (line[3] === '-') {
          messages.push(line.substring(4))
        }
      }
    }

    return { code, message: messages.join('\n') }
  }

  /** 发送命令并读取响应 */
  private async sendCommand(command: string): Promise<{ code: number; message: string }> {
    const encoder = new TextEncoder()
    await this.writer.write(encoder.encode(command + '\r\n'))
    return this.readResponse()
  }

  /** 发送原始数据（不读取响应） */
  private async sendRaw(data: string): Promise<void> {
    const encoder = new TextEncoder()
    await this.writer.write(encoder.encode(data))
  }

  /** 关闭连接 */
  async close(): Promise<void> {
    try {
      await this.sendRaw('QUIT\r\n')
      await this.readResponse()
    } catch {
      // 忽略关闭时的错误
    }
    try {
      this.reader.releaseLock()
      this.writer.releaseLock()
    } catch {
      // 忽略
    }
  }

  /**
   * 发送邮件 - 完整的SMTP流程
   */
  async sendMail(
    user: string,
    pass: string,
    from: string,
    to: string,
    subject: string,
    html: string
  ): Promise<void> {
    // 1. 读取服务器问候
    const greeting = await this.readResponse()
    console.log(`[SMTP] 服务器问候: ${greeting.code}`)
    if (greeting.code !== 220) {
      throw new Error(`SMTP问候失败: ${greeting.code} ${greeting.message}`)
    }

    // 2. EHLO
    const ehlo = await this.sendCommand('EHLO vps-reminder.cloudflare')
    console.log(`[SMTP] EHLO: ${ehlo.code}`)
    if (ehlo.code !== 250) {
      throw new Error(`EHLO失败: ${ehlo.code} ${ehlo.message}`)
    }

    // 3. AUTH LOGIN
    const authCmd = await this.sendCommand('AUTH LOGIN')
    if (authCmd.code !== 334) {
      throw new Error(`AUTH LOGIN失败: ${authCmd.code} ${authCmd.message}`)
    }

    // 4. 发送用户名（Base64编码）
    const userResp = await this.sendCommand(btoa(user))
    if (userResp.code !== 334) {
      throw new Error(`用户名验证失败: ${userResp.code} ${userResp.message}`)
    }

    // 5. 发送密码/授权码（Base64编码）
    const passResp = await this.sendCommand(btoa(pass))
    if (passResp.code !== 235) {
      throw new Error(`授权码验证失败: ${passResp.code} ${passResp.message}（请检查QQ邮箱授权码是否正确）`)
    }
    console.log('[SMTP] 认证成功')

    // 6. MAIL FROM
    const mailFrom = await this.sendCommand(`MAIL FROM:<${from}>`)
    if (mailFrom.code !== 250) {
      throw new Error(`MAIL FROM失败: ${mailFrom.code} ${mailFrom.message}`)
    }

    // 7. RCPT TO
    const rcptTo = await this.sendCommand(`RCPT TO:<${to}>`)
    if (rcptTo.code !== 250) {
      throw new Error(`RCPT TO失败: ${rcptTo.code} ${rcptTo.message}`)
    }

    // 8. DATA
    const dataCmd = await this.sendCommand('DATA')
    if (dataCmd.code !== 354) {
      throw new Error(`DATA命令失败: ${dataCmd.code} ${dataCmd.message}`)
    }

    // 9. 构建邮件内容
    const encodedSubject = `=?UTF-8?B?${utf8ToBase64(subject)}?=`
    const encodedBody = utf8ToBase64(html)

    const emailContent = [
      `From: ${from}`,
      `To: ${to}`,
      `Subject: ${encodedSubject}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
      ``,
      encodedBody,
    ].join('\r\n')

    // 发送邮件内容，以 \r\n.\r\n 结束
    await this.sendRaw(emailContent + '\r\n.\r\n')
    const endResp = await this.readResponse()
    if (endResp.code !== 250) {
      throw new Error(`邮件发送失败: ${endResp.code} ${endResp.message}`)
    }

    console.log('[SMTP] 邮件发送成功')
  }
}

/**
 * 通过 QQ 邮箱 SMTP 发送邮件
 */
export async function sendEmail(config: {
  host: string
  port: number
  user: string
  pass: string
}, from: string, to: string, subject: string, html: string): Promise<void> {
  const { host, port, user, pass } = config

  console.log(`[SMTP] 连接 ${host}:${port} ...`)
  const client = await SMTPClient.connect(host, port)

  try {
    await client.sendMail(user, pass, from, to, subject, html)
  } finally {
    await client.close()
  }
}
