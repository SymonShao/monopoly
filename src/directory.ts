import type { Socket } from 'socket.io-client'
import type { ClientEvents, HallRoom, ServerEvents } from '../shared/game'

/** Live room changes normally arrive on the game connection. Re-read the
 * directory after backgrounding or a dropped update, never replacing a newer
 * push with a slow HTTP response. */
export function watchDirectory(
  socket: Socket<ServerEvents, ClientEvents>,
  display: (rooms: HallRoom[]) => void,
  unavailable: () => void,
) {
  let active = false
  let request: AbortController | undefined
  let interval: number | undefined
  let last = ''

  function update(rooms: HallRoom[]) {
    const signature = JSON.stringify(rooms)
    if (signature === last) return
    last = signature
    display(rooms)
  }

  socket.on('rooms', (rooms) => {
    if (!active || !socket.connected) return
    request?.abort()
    update(rooms)
  })

  async function read() {
    if (!active || !socket.connected || document.hidden) return
    request?.abort()
    const current = new AbortController()
    request = current
    const timer = window.setTimeout(() => current.abort(), 5000)
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'api/rooms', {
        cache: 'no-store',
        signal: current.signal,
      })
      if (!response.ok) throw new Error('room list unavailable')
      const rooms = await response.json()
      if (!Array.isArray(rooms)) throw new Error('invalid room list')
      if (!current.signal.aborted && active) update(rooms)
    } catch {
      if (active && request === current && !last) unavailable()
    } finally {
      clearTimeout(timer)
      if (request === current) request = undefined
    }
  }

  function refresh() {
    if (!active || !socket.connected) return
    socket.emit('hall', true)
    void read()
  }

  function stop() {
    request?.abort()
    clearInterval(interval)
    if (active && socket.connected) socket.emit('hall', false)
    active = false
    last = ''
  }

  function start() {
    active = true
    last = ''
    refresh()
    clearInterval(interval)
    interval = window.setInterval(read, 10000)
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh()
  })
  return { start, stop, refresh }
}
