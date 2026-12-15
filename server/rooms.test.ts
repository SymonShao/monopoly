import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test, type TestContext } from 'node:test'
import { io, type Socket } from 'socket.io-client'
import type { Action, ClientEvents, GameState, ServerEvents } from '../shared/game'
import { attachRooms } from './rooms'

type Client = Socket<ServerEvents, ClientEvents>

async function setup(t: TestContext) {
  const http = createServer()
  const server = attachRooms(http)
  const sockets: Client[] = []
  t.after(async () => {
    sockets.forEach((socket) => socket.close())
    await server.close()
  })
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  const addr = http.address()
  if (!addr || typeof addr === 'string') throw new Error('Missing listener')
  return () => {
    const client: Client = io(`http://127.0.0.1:${addr.port}`, {
      forceNew: true,
      reconnection: false,
      transports: ['websocket'],
    })
    sockets.push(client)
    return client
  }
}

function state(socket: Client, action?: Action): Promise<GameState> {
  return new Promise((resolve) => {
    socket.once('state', resolve)
    if (action) socket.emit('action', action)
  })
}

function notice(socket: Client, action: Action): Promise<string> {
  return new Promise((resolve) => {
    socket.once('notice', resolve)
    socket.emit('action', action)
  })
}

test(
  'two separate clients share a room, resume their own seat and see matching moves',
  { timeout: 10_000 },
  async (t) => {
    const connect = await setup(t)
    const host = connect()
    const guest = connect()
    const created = await state(host, { type: 'create', name: '岛主' })
    assert.match(created.code, /^\d{6}$/)
    const [lobby, joined] = await Promise.all([
      state(host),
      state(guest, { type: 'join', code: created.code, name: '水手' }),
    ])
    assert.equal(lobby.players.length, 2)
    assert.deepEqual(lobby.players, joined.players)
    assert.notEqual(joined.token, created.token)
    assert.equal(joined.me, 1)
    assert.match(await notice(guest, { type: 'start', fill: false }), /房主/)

    const [guestStart, hostStart] = await Promise.all([
      state(guest),
      state(host, { type: 'start', fill: false }),
    ])
    assert.equal(guestStart.phase, 'roll')
    assert.equal(hostStart.players.length, 2)
    assert.match(await notice(guest, { type: 'roll' }), /轮到/)

    const disconnected = state(host)
    guest.disconnect()
    assert.equal((await disconnected).players[1].online, false)
    const replacement = connect()
    assert.match(await notice(replacement, { type: 'resume', code: joined.code, token: 'bad' }), /过期/)
    const [online, resumed] = await Promise.all([
      state(host),
      state(replacement, { type: 'resume', code: joined.code, token: joined.token }),
    ])
    assert.ok(online.players[1].online)
    assert.equal(resumed.me, joined.me)
    assert.equal(resumed.token, joined.token)
    const [watching, moving] = await Promise.all([state(replacement), state(host, { type: 'roll' })])
    assert.deepEqual(watching.move, moving.move)
    assert.equal(moving.phase, 'moving')
    assert.ok(moving.die >= 1 && moving.die <= 6)
    const [settled, other, duplicate] = await Promise.all([
      state(host),
      state(replacement),
      notice(host, { type: 'roll' }),
    ])
    assert.match(duplicate, /无法/)
    assert.deepEqual(settled.players, other.players)
    assert.equal(settled.players[0].position, moving.die)
    assert.ok(['choice', 'result'].includes(settled.phase))
    if (settled.phase === 'choice') {
      const [acquired, observed] = await Promise.all([state(replacement), state(host, { type: 'buy' })])
      assert.deepEqual(acquired.properties, observed.properties)
      assert.equal(acquired.properties[moving.die].owner, hostStart.me)
    }
    const next = await state(replacement)
    assert.equal(next.turn, joined.me)
    assert.equal(next.phase, 'roll')
  },
)

test(
  'solo sessions remain private and unsuccessful joins preserve the previous game',
  { timeout: 5000 },
  async (t) => {
    const connect = await setup(t)
    const host = connect()
    const guest = connect()
    const solo = await state(host, { type: 'solo', name: '' })
    assert.equal(solo.players.length, 4)
    assert.equal(solo.deadline, 0)
    assert.match(await notice(guest, { type: 'join', code: solo.code, name: '' }), /无法加入/)
    assert.match(await notice(host, { type: 'join', code: '', name: '' }), /不存在/)
    assert.equal((await state(host, { type: 'rename', name: '初夏' })).code, solo.code)
    const created = await state(host, { type: 'create', name: '初夏' })
    assert.equal(created.phase, 'lobby')
    assert.match(await notice(guest, { type: 'resume', code: solo.code, token: solo.token }), /过期/)
    const filled = await state(host, { type: 'start', fill: true })
    assert.equal(filled.players.filter((player) => player.bot).length, 3)
  },
)
