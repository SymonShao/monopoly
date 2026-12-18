import { CoralRules } from './coral'
import { GameError } from './errors'
export { GameError } from './errors'
import { randomInt } from 'node:crypto'
import {
  CHOICE_MS,
  CORAL_START_CASH,
  LAP_BONUS,
  MAX_LEVEL,
  MAX_ROUNDS,
  ROLL_MS,
  START_CASH,
  STEP_MS,
  TILES,
  TURN_MS,
  netWorth,
  rent,
  upgradePrice,
  type Action,
  type Mode,
  type Match,
  type Phase,
  type Player,
  type Tile,
} from '../shared/game'

const NAMES = ['小狐狸', '企鹅仔', '奶油猫', '青蛙君']
const CHANCE = [
  ['捡到漂流瓶', 300],
  ['钓到黄金鱼', 700],
  ['赢得帆船赛', 500],
  ['修理帆船', -200],
  ['遭遇暴风雨', -400],
  ['请朋友吃冰淇淋', -100],
] as const

function freshPlayer(id: number, name: string, bot = false): Player {
  return {
    id,
    name,
    bot,
    online: true,
    cash: START_CASH,
    position: 0,
    out: false,
    stranded: false,
    attempts: 0,
    cards: 0,
  }
}

export function cleanName(name: unknown, id: number) {
  const value = typeof name === 'string' ? name.replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim() : ''
  return Array.from(value).slice(0, 12).join('') || NAMES[id]
}

// The engine never trusts a client-supplied position, roll, price or balance.
// Each state transition is synchronous. Only the room schedules the next timer.
export class Game {
  readonly state: Match
  private sequence = 0
  private coral?: CoralRules

  constructor(
    code: string,
    solo: boolean,
    private random: (max: number) => number = randomInt,
    mode: Mode = 28,
  ) {
    this.state = {
      code,
      mode,
      dice: [0, 0],
      doubles: 0,
      card: null,
      auction: null,
      debt: null,
      trade: null,
      solo,
      host: 0,
      phase: 'lobby',
      players: [],
      turn: 0,
      round: 1,
      die: 0,
      properties: {},
      choice: null,
      logs: [],
      winner: null,
      deadline: 0,
      move: null,
    }
    if (mode !== 28) {
      this.coral = new CoralRules(this.state, random, (message, id) => this.log(message, id))
    }
  }

  get current() {
    return this.state.players.find((p) => p.id === this.state.turn)!
  }

  add(name: string, bot = false) {
    const { phase, players } = this.state
    if (phase !== 'lobby') throw new GameError('对局已开始')
    if (players.length >= 4) throw new GameError('房间已满')
    const id = NAMES.findIndex((_, index) => !players.some((p) => p.id === index))
    const player = freshPlayer(id, cleanName(name, id), bot)
    if (this.coral) {
      player.cash = CORAL_START_CASH
      player.ride = id
    }
    if (!bot && !players.some((p) => p.online && !p.bot)) this.state.host = id
    players.push(player)
    players.sort((a, b) => a.id - b.id)
    return player
  }

  private log(text: string, player = this.state.turn) {
    this.state.logs.unshift({ id: ++this.sequence, text, player })
    if (this.state.logs.length > 50) this.state.logs.pop()
  }

  private phase(phase: Phase, ms = 0) {
    this.state.phase = phase
    this.state.deadline = ms ? Date.now() + ms : 0
  }

  private waitForInput(phase: 'roll' | 'choice') {
    const { bot, online } = this.current
    const humanMs = phase === 'roll' ? TURN_MS : CHOICE_MS
    const robotMs = phase === 'roll' ? 850 : 750
    this.phase(phase, bot || (!online && !this.state.solo) ? robotMs : this.state.solo ? 0 : humanMs)
  }

  // Keep seats on temporary network loss. Explicit exits free lobby seats or
  // hand them over to a bot in an active match, preserving all property titles.
  presence(player: Player, status: 'online' | 'offline' | 'leave') {
    const state = this.state
    player.online = status === 'online'
    if (status === 'leave') {
      if (state.phase === 'lobby') state.players = state.players.filter((p) => p.id !== player.id)
      else {
        player.bot = true
        player.online = true
      }
    }
    const humans = state.players.filter((p) => !p.bot && p.online)
    if (humans.length && !humans.some((p) => p.id === state.host)) state.host = humans[0].id
    if (this.coral) return this.coral.presence(player, status)
    if (player.id !== state.turn || (state.phase !== 'roll' && state.phase !== 'choice')) return
    // Allow a brief reconnection window before taking over a disconnected turn.
    if (status === 'offline' && !state.solo) {
      state.deadline = Math.min(state.deadline, Date.now() + 6000)
    } else {
      this.waitForInput(state.phase)
    }
  }

  start(host: number, fill: boolean, restart = false) {
    const state = this.state
    if (host !== state.host) throw new GameError('只有房主可以开始游戏')
    if (state.phase !== (restart ? 'over' : 'lobby')) throw new GameError('当前无法开局')
    if (!fill && state.players.length < 2) throw new GameError('至少需要两名玩家，也可以加入电脑玩家')
    if (fill && !restart) while (state.players.length < 4) this.add('', true)
    for (const player of state.players) {
      player.position = 0
      player.cash = this.coral ? CORAL_START_CASH : START_CASH
      player.out = false
    }
    state.turn = state.players[0].id
    state.round = 1
    state.properties = {}
    state.choice = null
    state.die = 0
    state.move = null
    state.logs = []
    state.winner = null
    if (this.coral) return this.coral.start()
    this.log('游戏开始，每人获得 ' + START_CASH + ' 金币')
    this.waitForInput('roll')
  }

  command(id: number, action: Action) {
    if (this.coral) return this.coral.input(id, action)
    if (action.type === 'buy' || action.type === 'pass' || action.type === 'roll') {
      return this.input(id, action.type)
    }
    throw new GameError('当前模式不支持此操作')
  }

  input(id: number, action: 'roll' | 'buy' | 'pass') {
    if (this.coral) return this.coral.input(id, { type: action })
    const state = this.state
    if (id !== state.turn) throw new GameError('还没轮到你')
    if (state.phase === 'roll' && action === 'roll') return this.roll()
    if (state.phase === 'choice' && action !== 'roll') return this.choose(action === 'buy')
    throw new GameError('当前无法执行此操作')
  }

  // Called by the server timer, never by a socket event directly.
  tick() {
    if (this.coral) return this.coral.tick()
    const state = this.state
    switch (state.phase) {
      case 'roll':
        this.roll()
        break
      case 'moving':
        this.arrive()
        break
      case 'choice': {
        const bot = this.current.bot || !this.current.online
        this.choose(bot && this.current.cash >= state.choice!.price + 200)
        break
      }
      case 'result':
        this.nextTurn()
        break
    }
  }

  private roll() {
    const state = this.state
    const steps = this.random(6) + 1
    state.die = steps
    this.log(`${this.current.name} 掷出 ${steps} 点`)
    state.move = {
      id: ++this.sequence,
      from: this.current.position,
      player: state.turn,
      steps,
      at: Date.now(),
    }
    this.phase('moving', ROLL_MS + steps * STEP_MS)
  }

  private arrive() {
    const state = this.state
    const player = this.current
    const next = player.position + state.die
    player.position = next % TILES.length
    if (next >= TILES.length) {
      player.cash += LAP_BONUS
      this.log(`${player.name} 经过起点，获得 ${LAP_BONUS} 金币`)
    }
    const tile = TILES[player.position]
    if (tile.kind === 'land') return this.visitLand(tile)
    if (tile.kind !== 'start') this.event(tile)
    this.finish()
  }

  private visitLand(tile: Tile) {
    const state = this.state
    const player = this.current
    const property = state.properties[tile.id]
    if (property && property.owner !== player.id) {
      const owner = state.players.find((p) => p.id === property.owner)!
      const fee = rent(tile, property.level)
      const payment = Math.min(player.cash, fee)
      player.cash -= fee
      owner.cash += payment
      this.log(`${player.name} 在${tile.name}向 ${owner.name} 支付租金 ${payment}`)
    } else if (property && property.level >= MAX_LEVEL) {
      this.log(`${player.name} 回到满级的${tile.name}`)
    } else {
      const price = property ? upgradePrice(tile) : tile.price!
      if (player.cash >= price) {
        state.choice = { tile: tile.id, price, upgrade: !!property }
        this.log(`${player.name} 到达${tile.name}`)
        return this.waitForInput('choice')
      }
      this.log(`${player.name} 金币不足，无法${property ? '升级' : '购买'}${tile.name}`)
    }
    this.finish()
  }

  private event(tile: Tile) {
    const player = this.current
    const count = Object.values(this.state.properties).filter((p) => p.owner === player.id).length
    let amount: number
    let event: string
    switch (tile.kind) {
      case 'chance':
        ;[event, amount] = CHANCE[this.random(CHANCE.length)]
        break
      case 'bonus':
        event = '打开宝箱'
        amount = 500
        break
      case 'harbor':
        event = '在渔港出售渔获'
        amount = 400
        break
      case 'tax':
        event = '缴纳海岛税'
        amount = -300
        break
      case 'market':
        event = '在集市做生意'
        amount = 150 * Math.max(1, count)
        break
      case 'park':
        event = '在乐园中奖'
        amount = 300
        break
      default:
        throw new Error('Invalid event tile')
    }
    player.cash += amount
    this.log(`${player.name} ${event}，${amount > 0 ? '+' : ''}${amount} 金币`)
  }

  private choose(accept: boolean) {
    const state = this.state
    const { tile, price, upgrade } = state.choice!
    const name = TILES[tile].name
    const player = this.current
    const verb = upgrade ? '升级' : '购买'
    if (accept) {
      player.cash -= price
      state.properties[tile] = { owner: player.id, level: (state.properties[tile]?.level ?? 0) + 1 }
      this.log(`${player.name} 花费 ${price} ${verb}了${name}`)
    } else {
      this.log(`${player.name} 放弃${verb}${name}`)
    }
    state.choice = null
    this.finish()
  }

  private finish() {
    const player = this.current
    if (player.cash < 0) {
      player.cash = 0
      player.out = true
      for (const [id, property] of Object.entries(this.state.properties)) {
        if (property.owner === player.id) delete this.state.properties[Number(id)]
      }
      this.log(`${player.name} 破产，名下土地重新开放`)
    }
    this.phase('result', 1300)
  }

  private nextTurn() {
    const state = this.state
    const active = state.players.filter((p) => !p.out)
    const next = active.find((p) => p.id > state.turn)
    state.move = null
    if (active.length === 1 || (!next && state.round >= MAX_ROUNDS)) {
      const [winner] = active.sort((a, b) => netWorth(state, b) - netWorth(state, a) || b.cash - a.cash)
      state.winner = winner.id
      this.log(`${winner.name} 赢得了本局胜利！`, winner.id)
      return this.phase('over')
    }
    if (!next) state.round++
    state.turn = (next ?? active[0]).id
    this.waitForInput('roll')
  }
}
