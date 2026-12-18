import {
  CARDS,
  CHOICE_MS,
  CORAL_LAP_BONUS,
  CORAL_START_CASH,
  CORAL_TILES as tiles,
  RESCUE_FEE,
  ROLL_MS,
  TURN_MS,
  canManage,
  canTradeTile,
  coralRent,
  describeBundle,
  developmentGroup,
  isGift,
  liquidationValue,
  manager,
  mortgage,
  redeem,
  transferInterest,
  type Action,
  type Bundle,
  type Card,
  type Debt,
  type Deck,
  type Management,
  type Match,
  type Phase,
  type Player,
  type Tile,
  type Trade,
} from '../shared/game'
import { GameError } from './errors'
import { acceptsOffer, bidLimit, proposeTrade } from './coral-bots'

const HUMAN_MS = { roll: TURN_MS, choice: CHOICE_MS, auction: 15000, debt: 60000, trade: 30000 }
const AI_MS = { roll: 760, choice: 620, auction: 400, debt: 650, trade: 1150 }
type Decision = keyof typeof HUMAN_MS
type Log = (message: string, id?: number) => void
const check: (ok: unknown, message?: string) => asserts ok = (ok, message = '当前无法执行此操作') => {
  if (!ok) throw new GameError(message)
}
const money = (n: number) => Number.isSafeInteger(n) && n >= 0

// Private draw piles, held card identities, and pending continuations stay on
// the server. A reconnect receives only the current public decision and timer.
export class CoralRules {
  private decks: Record<Deck, Card[]> = { bottle: [], chest: [] }
  private held: Card[][] = []
  private moveId = 0
  private afterMove!: () => void
  private afterAuction!: () => void
  private afterDebt!: () => void
  private invoices: Debt[] = []
  private foreclosures: number[] = []
  private proposed = false
  private lastOfferRound = -1
  private tradeOrigin: 'debt' | 'roll' = 'roll'

  constructor(
    private s: Match,
    private random: (max: number) => number,
    private log: Log,
  ) {}

  start() {
    const s = this.s
    s.dice = [0, 0]
    s.doubles = 0
    s.auction = s.trade = s.debt = s.card = null
    this.invoices = []
    this.foreclosures = []
    this.proposed = false
    this.lastOfferRound = -1
    this.held = [[], [], [], []]
    for (const p of s.players) {
      p.stranded = false
      p.attempts = p.cards = 0
    }
    for (const deck of ['bottle', 'chest'] as const) {
      const pile = CARDS.filter((c) => c.deck === deck)
      for (let i = pile.length - 1; i > 0; i--) {
        const j = this.random(i + 1)
        ;[pile[i], pile[j]] = [pile[j], pile[i]]
      }
      this.decks[deck] = pile
    }
    const board = s.mode === 'build40' ? '珊瑚岛单地版' : '珊瑚岛'
    this.log(`${board}开局，每位岛主获得 ${CORAL_START_CASH} 金币`)
    this.wait('roll')
  }

  private player(id: number) {
    const p = this.s.players.find((p) => p.id === id)
    check(p, '玩家不存在')
    return p
  }

  private get current() {
    return this.player(this.s.turn)
  }

  private get actor() {
    const s = this.s
    return this.player(s.trade?.to ?? s.auction?.actor ?? s.debt?.player ?? s.turn)
  }

  private automated(p: Player) {
    return p.bot || (!p.online && !this.s.solo)
  }

  private phase(phase: Phase, ms: number) {
    this.s.phase = phase
    this.s.deadline = ms ? Date.now() + ms : 0
  }

  private wait(phase: Decision) {
    this.phase(phase, this.automated(this.actor) ? AI_MS[phase] : this.s.solo ? 0 : HUMAN_MS[phase])
  }

  presence(player: Player, status: 'online' | 'offline' | 'leave') {
    const { phase } = this.s
    if (!(phase in HUMAN_MS) || player !== this.actor) return
    if (status === 'offline' && !this.s.solo) {
      this.s.deadline = Math.min(this.s.deadline, Date.now() + 6000)
    } else this.wait(phase as Decision)
  }

  input(id: number, action: Action) {
    const s = this.s
    const p = this.player(id)
    if (action.type === 'ride') {
      check(Number.isInteger(action.ride) && action.ride >= 0 && action.ride < 6)
      p.ride = action.ride
      return
    }
    check(s.phase !== 'lobby' && s.phase !== 'over' && !p.out)
    if (s.phase === 'trade' && action.type === 'cancel' && id === s.trade?.from) {
      return this.resolveTrade(false)
    }
    check(p === this.actor, '请等待轮到你操作')
    switch (action.type) {
      case 'roll':
        check(s.phase === 'roll')
        return this.roll()
      case 'rescue':
      case 'pay':
        check(s.phase === 'roll' && p.stranded)
        return this.rescue(action.type === 'rescue')
      case 'continue':
        check(s.phase === 'card')
        return this.applyCard()
      case 'buy':
      case 'pass':
        if (s.phase === 'auction' && action.type === 'pass') return this.bid(null)
        check(s.phase === 'choice')
        return this.choose(action.type === 'buy')
      case 'bid':
        check(s.phase === 'auction' && money(action.amount))
        return this.bid(action.amount)
      case 'sell':
      case 'build':
      case 'redeem':
      case 'mortgage':
        return this.manage(p, action.type, action.tile)
      case 'liquidate':
        check(manager(s) === p.id && Number.isInteger(action.tile))
        this.sellGroup(p, tiles[action.tile])
        return this.collectIfReady()
      case 'settle':
      case 'bankrupt':
        check(s.phase === 'debt')
        if (action.type === 'bankrupt') {
          check(liquidationValue(s, id) < s.debt!.amount, '尚可筹资，请先出售建筑或抵押地产')
        }
        return this.settle()
      case 'trade':
        check(s.phase === 'roll' || s.phase === 'debt')
        return this.offer(
          { from: id, to: action.to, give: action.give, take: action.take },
          action.confirmGift === true,
        )
      case 'accept':
      case 'decline':
        check(s.phase === 'trade')
        return this.resolveTrade(action.type === 'accept')
      default:
        throw new GameError('无效请求')
    }
  }

  tick() {
    const s = this.s
    switch (s.phase) {
      case 'moving':
        return this.afterMove()
      case 'card':
        return this.applyCard()
      case 'result':
        return this.nextTurn()
      case 'roll':
        if (this.automated(this.current) && this.prepareBot()) return
        return this.roll()
      case 'choice': {
        const { tile, price, upgrade } = s.choice!
        const p = this.current
        if (upgrade) return this.choose(this.automated(p) && canManage(s, p.id, 'build', tile))
        return this.choose(this.automated(p) && p.cash >= price && bidLimit(s, p, tiles[tile]) >= price)
      }
      case 'auction': {
        const { tile, bid } = s.auction!
        const p = this.actor
        const limit = this.automated(p) ? bidLimit(s, p, tiles[tile]) : 0
        const next = bid ? bid + Math.max(5, Math.ceil((limit - bid) / 3)) : Math.ceil(tiles[tile].price! / 2)
        return this.bid(limit > bid ? Math.min(next, limit) : null)
      }
      case 'debt':
        return this.settle()
      case 'trade':
        return this.resolveTrade(this.automated(this.actor) && acceptsOffer(s, s.trade!))
    }
  }

  private dice() {
    this.s.dice = [this.random(6) + 1, this.random(6) + 1]
    const [a, b] = this.s.dice
    this.s.die = a + b
    this.log(`${this.current.name} 掷出 ${a} + ${b} = ${a + b} 点${a === b ? '（豹子）' : ''}`)
    return a === b
  }

  private release() {
    this.current.stranded = false
    this.current.attempts = 0
  }

  private rescue(card: boolean) {
    const p = this.current
    if (card) {
      check(p.cards > 0, '没有顺风救援卡')
      this.returnCard(p)
    } else {
      check(p.cash >= RESCUE_FEE, '救援费不足')
      p.cash -= RESCUE_FEE
    }
    this.log(`${p.name} ${card ? '使用顺风救援卡' : '支付 50 金币'}脱困`)
    this.release()
  }

  private roll() {
    const s = this.s
    const p = this.current
    const doubles = this.dice()
    if (!p.stranded) {
      s.doubles = doubles ? s.doubles + 1 : 0
      if (s.doubles === 3) return this.strand('连续三次豹子', ROLL_MS)
    } else if (doubles) {
      this.log(`${p.name} 借涨潮脱困，本次不再加掷`)
      this.release()
      s.doubles = 0
    } else {
      p.attempts++
      return this.animate(0, ROLL_MS, () => {
        if (p.attempts < 3) {
          this.log(`${p.name} 仍在搁浅礁石（${p.attempts}/3）`)
          return this.finish()
        }
        this.charge(RESCUE_FEE, '救援费（第三次未脱困）', null, () => {
          if (p.out) return this.finish()
          this.release()
          this.travel(s.die, 0)
        })
      })
    }
    this.travel(s.die, ROLL_MS)
  }

  private strand(reason: string, rollMs = 0) {
    const p = this.current
    this.s.doubles = 0
    this.animate(
      1,
      rollMs,
      () => {
        p.stranded = true
        p.attempts = 0
        this.log(`${p.name} ${reason}，移至搁浅礁石`)
        this.finish()
      },
      10,
    )
  }

  private animate(steps: number, rollMs: number, done: () => void, jumpTo?: number) {
    const p = this.current
    const from = p.position
    const jump = jumpTo !== undefined
    const stepMs = jump ? 600 : rollMs ? 195 : Math.min(195, Math.floor(2300 / Math.max(1, Math.abs(steps))))
    const to = jumpTo ?? (from + steps + tiles.length) % tiles.length
    this.s.move = {
      id: ++this.moveId,
      player: p.id,
      at: Date.now(),
      from,
      to,
      steps,
      jump,
      stepMs,
      rollMs,
    }
    this.afterMove = () => {
      p.position = to
      if (!jump && from + steps >= tiles.length) {
        p.cash += CORAL_LAP_BONUS
        this.log(`${p.name} 经过阳光码头，领取 200 航运补给`)
      }
      done()
    }
    this.phase('moving', rollMs + Math.abs(steps) * stepMs)
  }

  private travel(steps: number, rollMs: number, special?: 'HUB' | 'UTILITY') {
    this.animate(steps, rollMs, () => {
      const p = this.current
      const tile = tiles[p.position]
      if (tile.price) return this.visit(tile, special)
      switch (tile.kind) {
        case 'bottle':
        case 'chest':
          return this.draw(tile.kind)
        case 'tax':
          return this.charge(tile.fee!, tile.name)
        case 'storm':
          return this.strand(tile.name)
        case 'beach':
          this.log(`${p.name} 在椰林海滩休息`)
          break
        case 'reef':
          this.log(`${p.name} 路过搁浅礁石，观光留念`)
          break
      }
      this.finish()
    })
  }

  private visit(tile: Tile, special?: 'HUB' | 'UTILITY') {
    const s = this.s
    const p = this.current
    const deed = s.properties[tile.id]
    if (!deed) {
      s.choice = { tile: tile.id, price: tile.price!, upgrade: false }
      this.log(`${p.name} 抵达${tile.name}，可购买或交付拍卖`)
      return this.wait('choice')
    }
    if (s.mode === 'build40' && deed.owner === p.id && !deed.mortgaged && tile.build && deed.level < 5) {
      s.choice = { tile: tile.id, price: tile.build, upgrade: true }
      this.log(`${p.name} 回到${tile.name}，可花费 ${tile.build} 金币升级`)
      return this.wait('choice')
    }
    if (deed.mortgaged || deed.owner === p.id) {
      this.log(`${p.name} 抵达${tile.name}，无需支付租金`)
      return this.finish()
    }
    if (special === 'UTILITY') {
      this.dice()
      return this.animate(0, ROLL_MS, () =>
        this.charge(s.die * 10, `${tile.name}巡检租金（点数 × 10）`, deed.owner),
      )
    }
    const fee = coralRent(s, tile) * (special === 'HUB' ? 2 : 1)
    const bonus = s.mode === 'build40' && tile.rents && fee > tile.rents[deed.level]
    const reason = special === 'HUB' ? '双倍船票' : bonus ? '租金（同色 ×2）' : '租金'
    this.charge(fee, tile.name + reason, deed.owner)
  }

  private choose(buy: boolean) {
    const p = this.current
    const { tile, price, upgrade } = this.s.choice!
    if (upgrade) {
      if (buy) return this.manage(p, 'build', tile)
      this.s.choice = null
      this.log(`${p.name} 暂不升级${tiles[tile].name}`)
      return this.finish()
    }
    if (buy) check(p.cash >= price, '现金不足，可抵押筹资或进入拍卖')
    this.s.choice = null
    if (!buy) return this.auction(tile, () => this.finish())
    p.cash -= price
    this.s.properties[tile] = { owner: p.id, level: 0 }
    this.log(`${p.name} 花费 ${price} 购买了${tiles[tile].name}`)
    this.finish()
  }

  private auction(tile: number, done: () => void) {
    this.afterAuction = done
    const first = this.current.out ? this.s.players.find((p) => !p.out)! : this.current
    this.s.auction = { tile, bid: 0, bidder: null, actor: first.id, passed: [] }
    this.log(`${tiles[tile].name} 公开拍卖，所有在场岛主均可竞价`)
    this.wait('auction')
  }

  private bid(amount: number | null) {
    const s = this.s
    const auction = s.auction!
    const p = this.actor
    const tile = tiles[auction.tile]
    if (amount === null) {
      auction.passed.push(p.id)
      this.log(`${p.name} 放弃竞价`, p.id)
    } else {
      check(amount > auction.bid && p.cash >= amount, '出价须高于当前报价且不超过现金')
      auction.bidder = p.id
      auction.bid = amount
      this.log(`${p.name} 为${tile.name}报价 ${amount}`, p.id)
    }
    const remaining = s.players.filter(
      (q) => !q.out && q.id !== auction.bidder && !auction.passed.includes(q.id),
    )
    if (remaining.length) {
      auction.actor = (remaining.find((q) => q.id > p.id) ?? remaining[0]).id
      return this.wait('auction')
    }
    if (auction.bidder !== null) {
      const winner = this.player(auction.bidder)
      winner.cash -= auction.bid
      s.properties[tile.id] = { owner: winner.id, level: 0 }
      this.log(`${winner.name} 以 ${auction.bid} 拍下${tile.name}`, winner.id)
    } else this.log(`${tile.name} 无人出价，流拍`)
    s.auction = null
    this.afterAuction()
  }

  private draw(deck: Deck) {
    const pile = this.decks[deck]
    const card = pile.shift()!
    if (card.command !== 'KEEP_CARD') pile.push(card)
    this.s.card = card
    this.log(`${this.current.name} 抽到「${card.title}」`)
    this.phase('card', this.automated(this.current) ? 2900 : 7500)
  }

  private returnCard(p: Player) {
    const card = this.held[p.id].shift()!
    this.decks[card.deck].push(card)
    p.cards--
  }

  private applyCard() {
    const s = this.s
    const p = this.current
    const c = s.card!
    s.card = null
    switch (c.command) {
      case 'MOVE_TO':
        return this.travel((c.target - p.position + tiles.length) % tiles.length, 0)
      case 'MOVE_NEAREST': {
        const kind = c.type === 'HUB' ? 'hub' : 'utility'
        let steps = 1
        while (tiles[(p.position + steps) % tiles.length].kind !== kind) steps++
        return this.travel(steps, 0, c.type)
      }
      case 'MOVE_RELATIVE':
        return this.travel(c.steps, 0)
      case 'GO_TO_JAIL':
        return this.strand(c.title)
      case 'KEEP_CARD':
        this.held[p.id].push(c)
        p.cards++
        this.log(`${p.name} 获得顺风救援卡，可保留或交易`)
        return this.finish()
      case 'CASH_BANK':
        if (c.amount < 0) return this.charge(-c.amount, c.title)
        p.cash += c.amount
        this.log(`${p.name} · ${c.title}，+${c.amount} 金币`)
        return this.finish()
      case 'REPAIR_COST': {
        const fee = Object.values(s.properties).reduce((total, deed) => {
          if (deed.owner !== p.id) return total
          return total + (deed.level === 5 ? c.hotelCost : deed.level * c.houseCost)
        }, 0)
        return this.charge(fee, c.title)
      }
      case 'CASH_ALL_PLAYERS': {
        const receiving = c.amountPerPlayer > 0
        const others = s.players.filter((q) => !q.out && q !== p)
        const bills = others.map((q) => ({
          player: receiving ? q.id : p.id,
          to: receiving ? p.id : q.id,
          amount: Math.abs(c.amountPerPlayer),
          reason: c.title,
        }))
        return this.bill(bills, () => this.finish())
      }
    }
  }

  private charge(amount: number, reason: string, to: number | null = null, done = () => this.finish()) {
    this.bill([{ player: this.s.turn, amount, reason, to }], done)
  }

  // A multi-player card can interrupt the current turn with more than one
  // debtor. Process every bill exactly once, then resolve bank foreclosures.
  private bill(invoices: Debt[], done: () => void) {
    this.invoices = invoices
    this.afterDebt = done
    this.collect()
  }

  private collect() {
    const s = this.s
    s.debt = null
    while (this.invoices.length) {
      const invoice = this.invoices[0]
      const p = this.player(invoice.player)
      const owner = invoice.to === null ? null : this.player(invoice.to)
      if (p.out || owner?.out) {
        this.invoices.shift()
        continue
      }
      if (p.cash < invoice.amount) {
        s.debt = invoice
        this.log(`${p.name} 需筹资 ${invoice.amount - p.cash} 支付${invoice.reason}`, p.id)
        return this.wait('debt')
      }
      this.invoices.shift()
      p.cash -= invoice.amount
      if (owner) owner.cash += invoice.amount
      this.log(`${p.name} 向${owner?.name ?? '银行'}支付${invoice.reason} ${invoice.amount}`, p.id)
    }
    if (this.foreclosures.length && s.players.filter((p) => !p.out).length > 1) {
      return this.auction(this.foreclosures.shift()!, () => this.collect())
    }
    this.afterDebt()
  }

  private collectIfReady() {
    if (this.s.debt && this.actor.cash >= this.s.debt.amount) this.collect()
  }

  private manage(p: Player, type: Management, id: number) {
    const s = this.s
    check(Number.isInteger(id) && canManage(s, p.id, type, id),
      s.mode === 'build40' ? '请检查落点、产权及现金' : '请检查现金、同组产权、均匀建设及剩余房源')
    const tile = tiles[id]
    const deed = s.properties[id]
    let change: number
    let verb: string
    switch (type) {
      case 'mortgage':
        deed.mortgaged = true
        change = mortgage(tile)
        verb = '抵押了' + tile.name
        break
      case 'redeem':
        deed.mortgaged = false
        change = -redeem(tile)
        verb = '赎回了' + tile.name
        break
      case 'build':
        deed.level++
        change = -tile.build!
        verb = '在' + tile.name + (deed.level === 5 ? '建成奢华度假村' : '加建一栋海景小别墅')
        break
      case 'sell':
        verb = '在' + tile.name + (deed.level === 5 ? '拆售度假村，保留四栋别墅' : '拆售一栋别墅')
        deed.level--
        change = tile.build! / 2
        break
    }
    p.cash += change
    this.log(`${p.name} ${verb}，${change > 0 ? '+' : ''}${change} 金币`, p.id)
    if (type === 'build' && s.choice?.upgrade) {
      s.choice = null
      return this.finish()
    }
    this.collectIfReady()
  }

  // Selling a developed colour group all at once is possible even when the
  // bank lacks the four villas needed for an individual resort downgrade.
  private sellGroup(p: Player, tile: Tile) {
    check(tile?.build && this.s.properties[tile.id]?.owner === p.id)
    check(!this.s.choice?.upgrade || this.s.choice.tile !== tile.id)
    const group = developmentGroup(this.s, tile).map((t) => this.s.properties[t.id])
    check(group.every((d) => d?.owner === p.id) && group.some((d) => d.level))
    const amount = group.reduce((sum, d) => sum + (d.level * tile.build!) / 2, 0)
    p.cash += amount
    for (const d of group) d.level = 0
    const scope = this.s.mode === 'build40' ? '' : '同色组'
    this.log(`${p.name} 出售${tile.name}${scope}全部建筑，+${amount} 金币`, p.id)
  }

  private settle() {
    const s = this.s
    const invoice = s.debt!
    const p = this.actor
    if (liquidationValue(s, p.id) < invoice.amount) return this.bankrupt(p, invoice)
    // Prefer vacant low-yield deeds, preserve complete districts where possible.
    while (s.debt === invoice) {
      const mortgageable = tiles.filter((t) => canManage(s, p.id, 'mortgage', t.id))
      const least = mortgageable.sort((a, b) => coralRent(s, a, 7) - coralRent(s, b, 7))[0]
      if (least) this.manage(p, 'mortgage', least.id)
      else {
        const sale = tiles.find((t) => canManage(s, p.id, 'sell', t.id))
        if (sale) this.manage(p, 'sell', sale.id)
        else {
          const resort = tiles.find(
            (t) => s.properties[t.id]?.owner === p.id && s.properties[t.id].level === 5,
          )!
          this.sellGroup(p, resort)
          this.collectIfReady()
        }
      }
    }
  }

  private bankrupt(p: Player, invoice: Debt) {
    const s = this.s
    this.invoices.shift()
    const owner = invoice.to === null ? null : this.player(invoice.to)
    const assets = tiles.filter((t) => s.properties[t.id]?.owner === p.id)
    const interest = transferInterest(
      s,
      assets.map((t) => t.id),
    )
    for (const tile of assets) {
      p.cash += (s.properties[tile.id].level * (tile.build ?? 0)) / 2
      if (owner) {
        s.properties[tile.id].level = 0
        s.properties[tile.id].owner = owner.id
      } else {
        delete s.properties[tile.id]
        this.foreclosures.push(tile.id)
      }
    }
    if (owner) {
      owner.cash += p.cash
      this.transferCards(p, owner, p.cards)
      if (interest)
        this.invoices.unshift({ player: owner.id, to: null, amount: interest, reason: '接收抵押地产利息' })
    } else while (p.cards) this.returnCard(p)
    p.cash = 0
    p.out = true
    p.stranded = false
    p.attempts = 0
    this.log(`${p.name} 破产，资产交由${owner?.name ?? '银行'}接管`, p.id)
    // The last remaining islander has already won. There is no bank auction
    // or transfer-interest turn after the game has reached its win condition.
    if (s.players.filter((q) => !q.out).length === 1) {
      s.debt = null
      return this.finish()
    }
    this.collect()
  }

  private verifyBundle(p: Player, bundle: Bundle) {
    check(bundle && money(bundle.cash) && money(bundle.cards) && Array.isArray(bundle.tiles), '交易内容无效')
    check(bundle.tiles.length <= 28 && new Set(bundle.tiles).size === bundle.tiles.length)
    check(bundle.cash <= p.cash && bundle.cards <= p.cards, '现金或救援卡不足')
    for (const id of bundle.tiles) {
      check(Number.isInteger(id) && canTradeTile(this.s, p.id, id),
        this.s.mode === 'build40' ? '只能交易自己名下无建筑的地产' : '只能交易拥有且同色组无建筑的地产')
    }
  }

  private offer(trade: Trade, confirmGift = false) {
    const { from, to, give, take } = trade
    const a = this.player(from)
    const b = this.player(to)
    check(from !== to && !b.out, '请选择其他在场岛主')
    this.verifyBundle(a, give)
    this.verifyBundle(b, take)
    check(!isGift(give, take) || confirmGift, '未选择要获得的资产，请勾选地契或确认赠送')
    check(
      give.cash !== take.cash || give.cards !== take.cards || give.tiles.length || take.tiles.length,
      '请添加交易内容',
    )
    check(
      a.cash + take.cash - give.cash >= transferInterest(this.s, take.tiles) &&
        b.cash + give.cash - take.cash >= transferInterest(this.s, give.tiles),
      '现金不足以支付接收抵押地产的利息',
    )
    this.tradeOrigin = this.s.phase === 'debt' ? 'debt' : 'roll'
    this.s.trade = trade
    this.log(`${a.name} 向 ${b.name} 发起交易`, from)
    this.wait('trade')
  }

  private transferCards(from: Player, to: Player, count: number) {
    this.held[to.id].push(...this.held[from.id].splice(0, count))
    from.cards -= count
    to.cards += count
  }

  private resolveTrade(accept: boolean) {
    const s = this.s
    const { from, to, give, take } = s.trade!
    const a = this.player(from)
    const b = this.player(to)
    // The trade phase locks the board. Neither participant can change the
    // offered titles or balances between verification and this atomic swap.
    if (accept) {
      a.cash += take.cash - give.cash - transferInterest(s, take.tiles)
      b.cash += give.cash - take.cash - transferInterest(s, give.tiles)
      for (const id of take.tiles) s.properties[id].owner = from
      for (const id of give.tiles) s.properties[id].owner = to
      this.transferCards(a, b, give.cards)
      this.transferCards(b, a, take.cards)
      const sent = describeBundle(give)
      const received = describeBundle(take)
      const detail = [sent && `${a.name} 付给 ${b.name} ${sent}`, received && `${b.name} 付给 ${a.name} ${received}`]
      this.log('交易已成交，' + detail.filter(Boolean).join('，'), from)
    } else this.log(`${a.name} 与 ${b.name} 的交易未达成`, from)
    s.trade = null
    this.wait(this.tradeOrigin)
    this.collectIfReady()
  }

  private prepareBot() {
    const s = this.s
    const p = this.current
    if (p.stranded && (p.cards || p.cash >= 260)) this.rescue(p.cards > 0)
    for (const t of tiles) {
      if (canManage(s, p.id, 'redeem', t.id) && p.cash >= redeem(t) + 140) this.manage(p, 'redeem', t.id)
    }
    if (!this.proposed && s.round > 2) {
      const offer = proposeTrade(s, p, s.round - this.lastOfferRound >= 4)
      this.proposed = true
      if (offer) {
        if (!this.player(offer.to).bot) this.lastOfferRound = s.round
        this.offer(offer)
        return true
      }
    }
    if (s.mode === 'build40') return false
    for (let build = 0; build < 5; build++) {
      const best = tiles
        .filter((t) => t.build && p.cash >= t.build + 125 && canManage(s, p.id, 'build', t.id))
        .sort((a, b) => {
          const gain = (t: Tile) => (t.rents![s.properties[t.id].level + 1] - coralRent(s, t)) / t.build!
          return gain(b) - gain(a)
        })[0]
      if (!best) break
      this.manage(p, 'build', best.id)
    }
    return false
  }

  private finish() {
    this.phase('result', 1250)
  }

  private nextTurn() {
    const s = this.s
    s.move = null
    const active = s.players.filter((p) => !p.out)
    if (active.length <= 1) {
      s.winner = active[0].id
      this.log(`${active[0].name} 成为最后一位岛主！`, s.winner)
      return this.phase('over', 0)
    }
    if (s.doubles && !this.current.out && !this.current.stranded) {
      this.log(`${this.current.name} 掷出豹子，再掷一次`)
    } else {
      const next = active.find((p) => p.id > s.turn)
      if (!next) s.round++
      s.turn = (next ?? active[0]).id
      s.doubles = 0
    }
    this.proposed = false
    this.wait('roll')
  }
}
