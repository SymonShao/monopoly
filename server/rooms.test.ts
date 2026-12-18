import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test, type TestContext } from 'node:test'
import express from 'express'
import { io, type Socket } from 'socket.io-client'
import type { Action, ClientEvents, GameState, HallRoom, ServerEvents } from '../shared/game'
import { attachRooms } from './rooms'

type Client = Socket<ServerEvents, ClientEvents>

async function setup(t: TestContext, transport: 'websocket' | 'default' = 'websocket') {
  const app = express()
  const http = createServer(app)
  const server = attachRooms(http, app)
  const sockets: Client[] = []
  t.after(async () => {
    sockets.forEach((socket) => socket.close())
    await server.close()
  })
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  const addr = http.address()
  if (!addr || typeof addr === 'string') throw new Error('Missing listener')
  const origin = `http://127.0.0.1:${addr.port}`
  function connect() {
    const client: Client = io(origin, {
      forceNew: true,
      reconnection: false,
      ...(transport === 'websocket' ? { transports: ['websocket'] } : {}),
    })
    sockets.push(client)
    return client
  }
  async function httpRooms() {
    const response = await fetch(origin + '/api/rooms')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return response.json()
  }
  return { connect, httpRooms }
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

function directory(socket: Client, refresh = false): Promise<HallRoom[]> {
  return new Promise((resolve) => {
    socket.once('rooms', resolve)
    if (refresh) socket.emit('hall', true)
  })
}

function leave(socket: Client): Promise<void> {
  return new Promise((resolve) => {
    socket.once('left', resolve)
    socket.emit('action', { type: 'leave' })
  })
}

test('default clients see vacancies by push, late subscription and HTTP', { timeout: 5000 }, async (t) => {
  const { connect, httpRooms } = await setup(t, 'default')
  const watcher = connect()
  const host = connect()
  assert.deepEqual(await directory(watcher, true), [])
  const [announced, created] = await Promise.all([
    directory(watcher),
    state(host, { type: 'create', mode: 40, name: '月亮', private: false }),
  ])
  const entry = { code: created.code, mode: 40, host: '月亮', count: 1 }
  assert.deepEqual(announced, [entry])
  assert.deepEqual(await httpRooms(), announced)
  const guest = connect()
  assert.deepEqual(await directory(guest, true), announced)
  guest.emit('hall', false)
  const [joined] = await Promise.all([
    directory(watcher),
    state(guest, { type: 'join', code: created.code, name: '星星' }),
  ])
  assert.deepEqual(joined, [{ ...entry, count: 2 }])
  assert.deepEqual(await httpRooms(), joined)
  const [started] = await Promise.all([directory(watcher), state(host, { type: 'start', fill: false })])
  assert.deepEqual(started, [])
  assert.deepEqual(await httpRooms(), [])
})

test('a copied tab can join without taking over an active seat', { timeout: 5000 }, async (t) => {
  const { connect } = await setup(t, 'default')
  const host = connect()
  const { code, token } = await state(host, { type: 'create', name: '船长', mode: 28 })
  const clone = connect()
  const resume = { type: 'resume', code, token, ifVacant: true } as const
  assert.equal(await notice(clone, resume), '该席位已在其他页面使用，可在大厅加入房间')
  assert.deepEqual(await directory(clone, true), [{ code, mode: 28, host: '船长', count: 1 }])
  clone.emit('hall', false)
  const [original, joined] = await Promise.all([
    state(host),
    state(clone, { type: 'join', code, name: '水手' }),
  ])
  assert.equal(original.me, original.host)
  assert.equal(original.token, token)
  assert.deepEqual(joined.players, original.players)
  assert.notEqual(joined.token, token)
  assert.notEqual(joined.me, original.me)
  const dropped = state(clone)
  host.disconnect()
  await dropped
  const recovered = await state(connect(), resume)
  assert.equal(recovered.me, original.me)
  assert.equal(recovered.token, token)
})

test('hall shows only public vacancies and respects subscriptions', { timeout: 5000 }, async (t) => {
  const { connect, httpRooms } = await setup(t)
  const watcher = connect()
  const host = connect()
  const guest = connect()
  const updates: HallRoom[][] = []
  watcher.on('rooms', (list) => updates.push(list))
  assert.deepEqual(await directory(watcher, true), [])
  const hidden = await state(host, { type: 'create', name: '小鱼', mode: 40, private: true })
  assert.equal(hidden.private, true)
  const [, joined] = await Promise.all([
    state(host),
    state(guest, { type: 'join', name: '泡泡', code: hidden.code }),
  ])
  assert.equal(joined.private, true)
  await Promise.all([state(host), state(guest, { type: 'solo', name: '泡泡' })])
  assert.deepEqual(await directory(watcher, true), [])
  assert.deepEqual(await httpRooms(), [])
  assert.equal(updates.length, 2)

  const [list, first] = await Promise.all([
    directory(watcher),
    state(host, { type: 'create', name: '小鱼', mode: 40 }),
  ])
  assert.equal(first.private, false)
  const coral = { code: first.code, host: '小鱼', mode: 40, count: 1 }
  assert.deepEqual(list, [coral])
  await state(host, { type: 'ride', ride: 4 })
  const [both, second] = await Promise.all([
    directory(watcher),
    state(guest, { type: 'create', name: '泡泡', mode: 28, private: false }),
  ])
  assert.deepEqual(both, [{ code: second.code, host: '泡泡', mode: 28, count: 1 }, coral])
  assert.equal(updates.length, 4)

  watcher.emit('hall', false)
  await state(watcher, { type: 'solo', name: '星星' })
  await state(host, { type: 'start', fill: true })
  await leave(guest)
  assert.deepEqual(await directory(watcher, true), [])
  assert.equal(updates.length, 5)
  assert.match(await notice(watcher, { type: 'join', code: second.code, name: '新手' }), /不存在/)
})

test('hall follows host, reservations, departures and game start', { timeout: 5000 }, async (t) => {
  const { connect, httpRooms } = await setup(t)
  const watcher = connect()
  const host = connect()
  const guest = connect()
  const third = connect()
  const fourth = connect()
  const { code, token } = await state(host, { type: 'create', name: '船长', mode: 40 })
  const entry = { code, mode: 40, host: '船长', count: 1 }
  assert.deepEqual(await directory(watcher, true), [entry])
  const offline = directory(watcher)
  host.disconnect()
  assert.deepEqual(await offline, [])
  assert.deepEqual(await httpRooms(), [])
  const resumed = connect()
  const [reopened] = await Promise.all([
    directory(watcher),
    state(resumed, { type: 'resume', code, token }),
  ])
  assert.deepEqual(reopened, [entry])
  const join = { type: 'join', code, name: '船员' } as const
  for (const [i, socket] of [guest, third, fourth].entries()) {
    const [rooms] = await Promise.all([directory(watcher), state(socket, join)])
    assert.deepEqual(rooms, i === 2 ? [] : [{ ...entry, count: i + 2 }])
  }
  assert.match(await notice(watcher, join), /已满/)
  assert.deepEqual(await httpRooms(), [])
  const [vacancy] = await Promise.all([directory(watcher), leave(fourth)])
  assert.deepEqual(vacancy, [{ ...entry, count: 3 }])
  const transfer = directory(watcher)
  resumed.disconnect()
  assert.deepEqual(await transfer, [{ ...entry, host: '船员', count: 3 }])
  const renamed = directory(watcher)
  guest.emit('action', { type: 'rename', name: '新船长' })
  assert.deepEqual(await renamed, [{ ...entry, host: '新船长', count: 3 }])
  const [closed] = await Promise.all([
    directory(watcher),
    state(guest, { type: 'start', fill: false }),
  ])
  assert.deepEqual(closed, [])
  assert.match(await notice(watcher, join), /已开始/)
})

test(
  'two separate clients share a room, resume their own seat and see matching moves',
  { timeout: 10_000 },
  async (t) => {
    const { connect } = await setup(t)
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
    const { connect } = await setup(t)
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

test(
  'Coral rooms keep their rules, pieces, offers and dice synchronized across sessions',
  { timeout: 7000 },
  async (t) => {
    const { connect } = await setup(t)
    const host = connect()
    const guest = connect()
    const created = await state(host, { type: 'create', name: '红', mode: 40 })
    assert.equal(created.mode, 40)
    assert.equal(created.players[0].cash, 1500)
    assert.match(await notice(host, { type: 'ride', ride: 6 }), /无法/)
    await state(host, { type: 'ride', ride: 5 })
    const [lobby, joined] = await Promise.all([
      state(host),
      state(guest, { type: 'join', name: '蓝', code: created.code }),
    ])
    assert.equal(joined.mode, 40)
    assert.deepEqual(lobby.players, joined.players)
    assert.deepEqual(
      joined.players.map((p) => p.ride),
      [5, 1],
    )
    await Promise.all([state(guest), state(host, { type: 'start', fill: false })])
    const gift = { cash: 75, tiles: [], cards: 0 }
    const empty = { cash: 0, tiles: [], cards: 0 }
    const transfer = { type: 'trade', to: 1, give: gift, take: empty } as const
    assert.match(await notice(host, transfer), /确认赠送/)
    const [offer, pending] = await Promise.all([
      state(guest),
      state(host, { ...transfer, confirmGift: true }),
    ])
    assert.equal(offer.phase, 'trade')
    assert.deepEqual(offer.trade, pending.trade)
    const offline = state(host)
    guest.disconnect()
    await offline
    const resumed = connect()
    const [, recovered] = await Promise.all([
      state(host),
      state(resumed, { type: 'resume', code: joined.code, token: joined.token }),
    ])
    assert.deepEqual(recovered.trade, offer.trade)
    const [accepted, settled] = await Promise.all([state(host), state(resumed, { type: 'accept' })])
    assert.deepEqual(accepted.players, settled.players)
    assert.deepEqual(
      settled.players.map((p) => p.cash),
      [1425, 1575],
    )
    assert.equal(accepted.phase, 'roll')
    const [moving, viewed] = await Promise.all([state(host, { type: 'roll' }), state(resumed)])
    assert.deepEqual(moving.dice, viewed.dice)
    assert.equal(moving.die, moving.dice[0] + moving.dice[1])
    assert.equal(viewed.move?.steps, moving.die)
    assert.deepEqual(moving.move, viewed.move)
    assert.ok(!Object.hasOwn(moving, 'decks'))
    const [leave, classic] = await Promise.all([
      state(host),
      state(resumed, { type: 'solo', name: '蓝', mode: 28 }),
    ])
    assert.equal(leave.players[1].bot, true)
    assert.equal(classic.mode, 28)
    assert.equal(classic.players[0].cash, 5000)
    assert.match(await notice(resumed, { type: 'ride', ride: 0 }), /不支持/)
  },
)

test('single-lot board is listed, shared with guests and available in solo play', { timeout: 5000 }, async (t) => {
  const { connect, httpRooms } = await setup(t)
  const host = connect()
  const guest = connect()
  const { code } = await state(host, { type: 'create', name: '岛主', mode: 'build40' })
  assert.deepEqual(await httpRooms(), [{ code, mode: 'build40', host: '岛主', count: 1 }])
  const joined = await state(guest, { type: 'join', name: '访客', code })
  assert.equal(joined.mode, 'build40')
  const [playing, started] = await Promise.all([state(guest), state(host, { type: 'start', fill: false })])
  assert.equal(playing.mode, 'build40')
  assert.equal(started.players[0].cash, 1500)
  const solo = await state(guest, { type: 'solo', name: '访客', mode: 'build40' })
  assert.equal(solo.mode, 'build40')
  assert.equal(solo.players.length, 4)
  assert.equal(solo.deadline, 0)
})
