import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import express from 'express'
import { attachFeedback } from './feedback'

async function setup(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'island-feedback-'))
  const file = join(dir, 'data', 'feedback.jsonl')
  const app = express()
  attachFeedback(app, file)
  app.use(express.static(dir))
  const server = createServer(app)
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await rm(dir, { recursive: true, force: true })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw new Error('Missing listener')
  const base = 'http://127.0.0.1:' + addr.port
  const post = async (value: unknown) => {
    const response = await fetch(base + '/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: typeof value === 'string' ? value : JSON.stringify(value),
    })
    return { status: response.status, body: await response.json() }
  }
  const records = async () => (await readFile(file, 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
  return { base, dir, file, post, records }
}

test('feedback is append-only, private and saved once per retried draft', async (t) => {
  const { base, post, records } = await setup(t)
  const value = { id: 'draft-id-001', category: 'bug', message: ' 公开房间\n未更新。 ', name: '匿名', room: '123456' }
  const [a, b] = await Promise.all([post(value), post(value)])
  assert.equal(a.status, 201)
  assert.equal(a.body.ok, true)
  assert.deepEqual(a, b)
  assert.deepEqual(await post(value), a)
  const c = await post({ category: 'idea', message: '🌊'.repeat(1000) })
  assert.equal(c.status, 201)
  assert.notEqual(c.body.id, a.body.id)
  const saved = await records()
  assert.equal(saved.length, 2)
  assert.ok(Number.isFinite(Date.parse(saved[0].createdAt)))
  assert.deepEqual(saved[0], {
    id: a.body.id,
    createdAt: saved[0].createdAt,
    category: 'bug',
    message: '公开房间\n未更新。',
  })
  assert.equal(saved[1].message, '🌊'.repeat(1000))
  assert.equal((await fetch(base + '/api/feedback')).status, 404)
  assert.equal((await fetch(base + '/data/feedback.jsonl')).status, 404)
})

test('malformed, invalid and oversized feedback is rejected without a write', async (t) => {
  const { post, file } = await setup(t)
  for (const value of [
    '{',
    null,
    { category: 'unknown', message: '建议' },
    { category: 'bug', message: '  \t\n ' },
    { category: 'other', message: ['消息'] },
    { category: 'idea', message: '岛'.repeat(1001) },
    { category: 'bug', message: '内容', id: 1 },
  ]) {
    const r = await post(value)
    assert.equal(r.status, 400)
    assert.equal(r.body.ok, false)
    assert.ok(r.body.error)
  }
  assert.equal((await post({ category: 'other', message: 'x'.repeat(20000) })).status, 413)
  await assert.rejects(readFile(file), { code: 'ENOENT' })
})

test('feedback write errors are retryable and submissions are rate limited', async (t) => {
  const { post, dir, records } = await setup(t)
  const blocked = join(dir, 'data')
  await writeFile(blocked, '')
  const draft = { category: 'other', message: '试试重新提交' }
  assert.equal((await post(draft)).status, 503)
  await rm(blocked)
  const saved = await post(draft)
  assert.equal(saved.status, 201)
  assert.deepEqual(await post(draft), saved)
  for (let i = 0; i < 10; i++) {
    assert.equal((await post({ ...draft, message: String(i) })).status, 201)
  }
  assert.equal((await post({ ...draft, message: '频繁提交' })).status, 429)
  assert.equal((await records()).length, 11)
})
