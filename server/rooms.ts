import { randomBytes, randomInt } from 'node:crypto'
import type { Server as HttpServer } from 'node:http'
import { Server, type Socket } from 'socket.io'
import type { Action, ClientEvents, Player, ServerEvents } from '../shared/game'
import { Game, GameError, cleanName } from './game'

type Peer = Socket<ClientEvents, ServerEvents>
interface Seat {
  room: Room
  player: Player
  token: string
  socket?: Peer
  expiry?: NodeJS.Timeout
}
interface Room {
  game: Game
  seats: Map<number, Seat>
  timer?: NodeJS.Timeout
}

export function attachRooms(http: HttpServer) {
  const io = new Server<ClientEvents, ServerEvents>(http, {
    serveClient: false,
    maxHttpBufferSize: 8192,
  })
  const rooms = new Map<string, Room>()
  const sessions = new Map<Peer, Seat>()

  function publish(room: Room) {
    clearTimeout(room.timer)
    const state = room.game.state
    if (!room.seats.size) {
      rooms.delete(state.code)
      return
    }
    const now = Date.now()
    let connected = 0
    for (const { socket, player, token } of room.seats.values()) {
      if (!socket) continue
      connected++
      socket.emit('state', { ...state, now, me: player.id, token })
    }
    // Pause abandoned games. A reconnect resumes the outstanding transition.
    if (connected && state.deadline) {
      room.timer = setTimeout(
        () => {
          room.game.tick()
          publish(room)
        },
        Math.max(0, state.deadline - now),
      ).unref()
    }
  }

  function remove(seat: Seat) {
    const { room, player } = seat
    clearTimeout(seat.expiry)
    if (seat.socket) sessions.delete(seat.socket)
    room.seats.delete(player.id)
    room.game.presence(player, 'leave')
    publish(room)
  }

  function bind(socket: Peer, seat: Seat) {
    const current = sessions.get(socket)
    if (current && current !== seat) remove(current)
    if (seat.socket && seat.socket !== socket) {
      sessions.delete(seat.socket)
      seat.socket.emit('left')
    }
    clearTimeout(seat.expiry)
    seat.socket = socket
    sessions.set(socket, seat)
    if (!seat.player.online) seat.room.game.presence(seat.player, 'online')
    publish(seat.room)
  }

  function enter(socket: Peer, room: Room, name: string) {
    const player = room.game.add(name)
    const seat = { room, player, token: randomBytes(24).toString('hex') }
    room.seats.set(player.id, seat)
    if (room.game.state.solo) room.game.start(player.id, true)
    bind(socket, seat)
  }

  function findRoom(code: unknown) {
    const room = typeof code === 'string' ? rooms.get(code.trim()) : undefined
    if (!room) throw new GameError('房间不存在或已过期')
    return room
  }

  function handle(socket: Peer, action: Action) {
    const current = sessions.get(socket)
    if (!action || typeof action !== 'object') throw new GameError('无效请求')
    switch (action.type) {
      case 'leave': {
        if (current) remove(current)
        socket.emit('left')
        return
      }
      case 'create':
      case 'solo': {
        let code: string
        do {
          code = String(randomInt(100000, 1000000))
        } while (rooms.has(code))
        const room = { game: new Game(code, action.type === 'solo'), seats: new Map<number, Seat>() }
        rooms.set(code, room)
        return enter(socket, room, action.name)
      }
      case 'join': {
        const room = findRoom(action.code)
        if (current?.room === room) return publish(room)
        if (room.game.state.solo) throw new GameError('单人对局无法加入')
        return enter(socket, room, action.name)
      }
      case 'resume': {
        const room = findRoom(action.code)
        const seat = [...room.seats.values()].find((s) => s.token === action.token)
        if (!seat) throw new GameError('席位已过期，请重新加入')
        return bind(socket, seat)
      }
    }
    if (!current) throw new GameError('请先加入房间')
    const { player, room } = current
    switch (action.type) {
      case 'rename':
        player.name = cleanName(action.name, player.id)
        break
      case 'start':
        room.game.start(player.id, action.fill === true)
        break
      case 'restart':
        room.game.start(player.id, false, true)
        break
      case 'buy':
      case 'pass':
      case 'roll':
        room.game.input(player.id, action.type)
        break
      default:
        throw new GameError('无效请求')
    }
    publish(room)
  }

  io.on('connection', (socket) => {
    let windowStart = Date.now()
    let requests = 0
    socket.on('action', (action) => {
      const now = Date.now()
      if (now - windowStart >= 1000) {
        windowStart = now
        requests = 0
      }
      if (++requests > 24) return
      try {
        handle(socket, action)
      } catch (error) {
        if (!(error instanceof GameError)) console.error(error)
        socket.emit('notice', error instanceof GameError ? error.message : '操作失败，请重试')
      }
    })
    socket.on('disconnect', () => {
      const seat = sessions.get(socket)
      if (!seat) return
      sessions.delete(socket)
      seat.socket = undefined
      seat.room.game.presence(seat.player, 'offline')
      const grace = seat.room.game.state.phase === 'lobby' ? 60_000 : 15 * 60_000
      seat.expiry = setTimeout(() => remove(seat), grace).unref()
      publish(seat.room)
    })
  })
  return io
}
