import express from 'express'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { resolve } from 'node:path'
import { attachRooms } from './rooms'

const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production'
const app = express()
const http = createServer(app)
attachRooms(http)
app.disable('x-powered-by')
app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

// A localhost link cannot be opened from a second device. Only the local
// browser needs to resolve the private address of the machine running the game.
function lanAddress() {
  return Object.values(networkInterfaces())
    .flat()
    .find(
      (entry) =>
        entry &&
        entry.family === 'IPv4' &&
        !entry.internal &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(entry.address),
    )?.address
}
app.get('/api/invite-host', (req, res) => {
  const loopback = ['::1', '::ffff:127.0.0.1', '127.0.0.1'].includes(req.socket.remoteAddress ?? '')
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)
  res.json({ host: loopback && local && !req.headers['x-forwarded-for'] ? lanAddress() : null })
})

if (production) {
  app.use(express.static(resolve('dist')))
} else {
  const { createServer: createViteServer } = await import('vite')
  const vite = await createViteServer({
    server: { middlewareMode: true, watch: { usePolling: true, interval: 520 }, hmr: { server: http } },
    appType: 'spa',
  })
  app.use(vite.middlewares)
}

const port = Number(process.env.PORT ?? 5186)
http.listen(port, process.env.HOST || '0.0.0.0', () => {
  console.log(`海岛大亨  http://localhost:${port}`)
  const address = lanAddress()
  if (address && (!process.env.HOST || process.env.HOST === '0.0.0.0')) {
    console.log(`局域网    http://${address}:${port}`)
  }
})
