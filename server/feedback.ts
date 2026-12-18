import { createHash, randomUUID } from 'node:crypto'
import { appendFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import express, { type ErrorRequestHandler, type Express, type RequestHandler } from 'express'

const readError: ErrorRequestHandler = (error, _req, res, _next) => {
  const large = error.status === 413
  res.status(large ? 413 : 400).json({ ok: false, error: large ? '反馈内容过长' : '请使用有效的 JSON 格式' })
}

export function attachFeedback(app: Express, file = process.env.FEEDBACK_FILE || resolve('data/feedback.jsonl')) {
  const counts = new Map<string, number>()
  const recent = new Map<string, Promise<string>>()

  async function save(category: string, message: string) {
    const id = randomUUID()
    const record = { id, createdAt: new Date().toISOString(), category, message }
    await mkdir(dirname(file), { recursive: true, mode: 0o700 })
    await appendFile(file, JSON.stringify(record) + '\n', { mode: 0o600 })
    return id
  }

  const receive: RequestHandler = async (req, res) => {
    const { category, message: raw, id } = req.body ?? {}
    const message = typeof raw === 'string' ? raw.trim() : ''
    if (!['idea', 'bug', 'other'].includes(category)) {
      res.status(400).json({ ok: false, error: '请选择反馈类型' })
      return
    }
    if (!message || Array.from(message).length > 1000) {
      res.status(400).json({ ok: false, error: '请输入 1 至 1000 字的反馈内容' })
      return
    }
    if (id !== undefined && (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(id))) {
      res.status(400).json({ ok: false, error: '提交编号无效，请刷新后重试' })
      return
    }

    // Share in-flight writes for retries, without persisting the client's key or address.
    const source = req.ip || req.socket.remoteAddress || 'local'
    const key = createHash('sha256').update(JSON.stringify([id ?? source, category, message])).digest('hex')
    let pending = recent.get(key)
    if (!pending) {
      const count = counts.get(source) ?? 0
      if (count >= 12 || recent.size >= 1024) {
        res.set('Retry-After', '60').status(429).json({ ok: false, error: '提交过于频繁，请稍后再试' })
        return
      }
      if (!count) setTimeout(() => counts.delete(source), 60_000).unref()
      counts.set(source, count + 1)
      pending = save(category, message)
      recent.set(key, pending)
      pending.then(
        () => setTimeout(() => recent.delete(key), id ? 300_000 : 5_000).unref(),
        () => recent.delete(key),
      )
    }
    try {
      const receipt = await pending
      res.status(201).json({ ok: true, id: receipt })
    } catch {
      res.status(503).json({ ok: false, error: '反馈暂时无法保存，请稍后重试' })
    }
  }

  // The development server can otherwise serve files from the project root.
  app.use('/data', (_req, res) => res.sendStatus(404))
  app.post('/api/feedback', express.json({ limit: '16kb', inflate: false }), readError, receive)
}
