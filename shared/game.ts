import { CORAL_TILES, mortgage, type Card } from './coral'
export * from './coral'

// Shared between the authoritative game server and the 3D client.
export const COLORS = ['#ff6055', '#4096ff', '#ffba29', '#25c592']
export const DISTRICTS = ['#ff7364', '#ffab46', '#ffda54', '#40cd96', '#43b8fa', '#ac87f5']
export const MAX_ROUNDS = 20
export const START_CASH = 5000
export const LAP_BONUS = 800
export const MAX_LEVEL = 3
export const ROLL_MS = 1250
export const STEP_MS = 300
export const TURN_MS = 45000
export const CHOICE_MS = 20000

export const MODES = [40, 'build40', 28] as const
export type Mode = (typeof MODES)[number]
export type TileKind =
  | 'start'
  | 'land'
  | 'chance'
  | 'bonus'
  | 'tax'
  | 'harbor'
  | 'market'
  | 'park'
  | 'hub'
  | 'utility'
  | 'bottle'
  | 'chest'
  | 'storm'
  | 'reef'
  | 'beach'
export interface Tile {
  id: number
  kind: TileKind
  name: string
  district?: number
  price?: number
  build?: number
  // Base rent, one to four villas, then a resort.
  rents?: number[]
  fee?: number
}
function land(id: number, name: string, district: number, price: number): Tile {
  return { id, name, kind: 'land', district, price }
}
export const TILES: Tile[] = [
  { id: 0, kind: 'start', name: '起点' },
  land(1, '贝壳街', 0, 600),
  land(2, '珊瑚湾', 0, 600),
  { id: 3, kind: 'chance', name: '奇遇' },
  land(4, '海星滩', 0, 700),
  land(5, '橙花巷', 1, 700),
  { id: 6, kind: 'bonus', name: '宝箱' },
  { id: 7, kind: 'harbor', name: '渔港' },
  land(8, '日落湾', 1, 800),
  land(9, '霞光路', 1, 800),
  { id: 10, kind: 'tax', name: '缴税' },
  land(11, '金沙滩', 2, 800),
  land(12, '暖阳街', 2, 900),
  { id: 13, kind: 'chance', name: '奇遇' },
  { id: 14, kind: 'market', name: '集市' },
  land(15, '蜂蜜岛', 2, 900),
  land(16, '椰林路', 3, 900),
  { id: 17, kind: 'bonus', name: '宝箱' },
  land(18, '青柠湾', 3, 1000),
  land(19, '翡翠滩', 3, 1000),
  land(20, '帆船街', 4, 1000),
  { id: 21, kind: 'park', name: '乐园' },
  land(22, '海豚湾', 4, 1100),
  land(23, '蓝鲸岛', 4, 1100),
  { id: 24, kind: 'chance', name: '奇遇' },
  land(25, '紫藤巷', 5, 1100),
  land(26, '星光港', 5, 1200),
  land(27, '月亮湾', 5, 1200),
]
export function tilesFor(mode: Mode): Tile[] {
  return mode === 28 ? TILES : CORAL_TILES
}

export interface Player {
  id: number
  name: string
  cash: number
  position: number
  bot: boolean
  online: boolean
  out: boolean
  stranded: boolean
  attempts: number
  ride?: number
  cards: number
}
export interface Property {
  owner: number
  level: number
  mortgaged?: boolean
}
export interface GameLog {
  id: number
  text: string
  player: number
}
export interface Move {
  id: number
  from: number
  steps: number
  rollMs?: number
  stepMs?: number
  jump?: boolean
  to?: number
  at: number
  player: number
}
export interface Choice {
  tile: number
  price: number
  upgrade: boolean
}
export interface Auction {
  tile: number
  bid: number
  bidder: number | null
  actor: number
  passed: number[]
}
export interface Debt {
  player: number
  to: number | null
  amount: number
  reason: string
}
export interface Bundle {
  cash: number
  tiles: number[]
  cards: number
}
export interface Trade {
  from: number
  to: number
  give: Bundle
  take: Bundle
}
export type Management = 'build' | 'sell' | 'mortgage' | 'redeem'
export type Phase =
  'card' | 'auction' | 'debt' | 'trade' | 'lobby' | 'roll' | 'moving' | 'choice' | 'result' | 'over'
export interface Match {
  code: string
  host: number
  solo: boolean
  phase: Phase
  players: Player[]
  turn: number
  round: number
  mode: Mode
  die: number
  dice: [number, number]
  doubles: number
  card: Card | null
  auction: Auction | null
  debt: Debt | null
  trade: Trade | null
  properties: Record<number, Property>
  choice: Choice | null
  logs: GameLog[]
  winner: number | null
  deadline: number
  move: Move | null
}
export interface GameState extends Match {
  me: number
  token: string
  now: number
  private?: boolean
}
export interface HallRoom {
  code: string
  mode: Mode
  host: string
  count: number
}
export type Action =
  | { type: 'solo'; name: string; mode?: Mode }
  | { type: 'create'; name: string; mode?: Mode; private?: boolean }
  | { type: 'join'; name: string; code: string }
  | { type: 'resume'; code: string; token: string; ifVacant?: boolean }
  | { type: 'start'; fill: boolean }
  | { type: 'rename'; name: string }
  | { type: 'ride'; ride: number }
  | { type: 'settle' }
  | { type: 'liquidate'; tile: number }
  | { type: 'bid'; amount: number }
  | { type: Management; tile: number }
  | { type: 'trade'; to: number; give: Bundle; take: Bundle; confirmGift?: boolean }
  | { type: 'accept' | 'decline' | 'cancel' | 'rescue' | 'pay' | 'bankrupt' | 'continue' }
  | { type: 'leave' | 'roll' | 'buy' | 'pass' | 'restart' }

export interface ServerEvents {
  rooms: (rooms: HallRoom[]) => void
  state: (state: GameState) => void
  notice: (message: string) => void
  left: () => void
}
export interface ClientEvents {
  hall: (watch: boolean) => void
  action: (action: Action) => void
}

export function upgradePrice(tile: Tile): number {
  return (tile.price ?? 0) / 2
}

export function rent(tile: Tile, level: number): number {
  return ((tile.price ?? 0) * level) / 2
}

export function netWorth(match: Match, player: Player): number {
  return Object.entries(match.properties).reduce((total, [id, property]) => {
    if (property.owner !== player.id) return total
    const tile = tilesFor(match.mode)[Number(id)]
    if (match.mode !== 28) {
      return (
        total +
        (tile.price ?? 0) +
        property.level * (tile.build ?? 0) -
        (property.mortgaged ? mortgage(tile) : 0)
      )
    }
    return total + (tile.price ?? 0) + (property.level - 1) * upgradePrice(tile)
  }, player.cash)
}
