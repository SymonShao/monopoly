import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game, GameError } from './game'
import {
  CARDS,
  CORAL_TILES as tiles,
  canTradeTile,
  coralRent,
  groupFor,
  liquidationValue,
  mortgage,
  netWorth,
  redeem,
  supply,
  type Action,
  type Bundle,
} from '../shared/game'

// A deterministic RNG selects one card via the initial Fisher-Yates shuffle,
// then returns supplied rolls. Nothing injectable is exposed over the socket.
function table(players = 2, card = '', dice: number[] = [1, 2], mode: 40 | 'build40' = 40) {
  let shuffled = 0
  let started = false
  const game = new Game(
    '123456',
    false,
    (n) => {
      if (started) return (dice.shift() ?? 1) - 1
      const deck = shuffled++ < 15 ? 'CH' : 'CC'
      return card.startsWith(deck) && n === Number(card.slice(3)) ? 0 : n - 1
    },
    mode,
  )
  for (let i = 0; i < players; i++) game.add('玩家' + i)
  game.start(0, false)
  started = true
  const s = game.state
  const act = (action: Action, seat = 0) => game.command(seat, action)
  const roll = () => {
    act({ type: 'roll' })
    game.tick()
  }
  const land = (id: number) => {
    s.players[0].position = id - 3
    roll()
  }
  return { game, s, act, roll, land, p: s.players[0], q: s.players[1] }
}

const bundle = (cash = 0, tiles: number[] = [], cards = 0): Bundle => ({ cash, tiles, cards })
const deed = (owner: number, level = 0, mortgaged = false) => ({ owner, level, mortgaged })

test('40-tile catalog contains the exact title-deed costs and two independent decks', () => {
  assert.equal(tiles.length, 40)
  assert.deepEqual(
    tiles.map((t) => t.id),
    Array.from({ length: 40 }, (_, i) => i),
  )
  const lands = tiles.filter((t) => t.rents)
  assert.equal(lands.length, 22)
  assert.equal(tiles.filter((t) => t.price).length, 28)
  assert.deepEqual(
    lands.map((t) => t.price),
    [
      60, 60, 100, 100, 120, 140, 140, 160, 180, 180, 200, 220, 220, 240, 260, 260, 280, 300, 300, 320, 350,
      400,
    ],
  )
  assert.deepEqual(
    lands.map((t) => t.rents![5]),
    [
      250, 450, 550, 550, 600, 750, 750, 900, 950, 950, 1000, 1050, 1050, 1100, 1150, 1150, 1200, 1275, 1275,
      1400, 1500, 2000,
    ],
  )
  assert.deepEqual(
    lands.map((t) => redeem(t)),
    [33, 33, 55, 55, 66, 77, 77, 88, 99, 99, 110, 121, 121, 132, 143, 143, 154, 165, 165, 176, 193, 220],
  )
  assert.equal(mortgage(tiles[12]), 75)
  assert.equal(redeem(tiles[12]), 83)
  assert.equal(new Set(CARDS.map((c) => c.id)).size, 32)
  for (const deck of ['chest', 'bottle']) assert.equal(CARDS.filter((c) => c.deck === deck).length, 16)
})

test('balanced construction, resort conversion, sale and mortgaging are server-authoritative', () => {
  const { s, p, act } = table()
  assert.equal(p.cash, 1500)
  p.stranded = true
  s.properties[1] = deed(0)
  assert.equal(coralRent(s, tiles[1]), 2)
  assert.throws(() => act({ type: 'build', tile: 1 }), GameError)
  s.properties[3] = deed(0)
  assert.equal(coralRent(s, tiles[1]), 4)
  act({ type: 'mortgage', tile: 1 })
  assert.equal(coralRent(s, tiles[1]), 0)
  assert.equal(coralRent(s, tiles[3]), 8)
  assert.throws(() => act({ type: 'build', tile: 3 }), GameError)
  act({ type: 'redeem', tile: 1 })
  assert.equal(p.cash, 1497)
  for (let i = 0; i < 5; i++) {
    act({ type: 'build', tile: 1 })
    assert.throws(() => act({ type: 'build', tile: 1 }), GameError)
    assert.throws(() => act({ type: 'sell', tile: 3 }), GameError)
    assert.throws(() => act({ type: 'mortgage', tile: 3 }), GameError)
    assert.ok(!canTradeTile(s, 0, 3))
    act({ type: 'build', tile: 3 })
    assert.equal(coralRent(s, tiles[3]), tiles[3].rents![i + 1])
  }
  assert.deepEqual(supply(s), { houses: 32, hotels: 10 })
  assert.equal(netWorth(s, p), 1617)
  act({ type: 'sell', tile: 3 })
  assert.deepEqual(supply(s), { houses: 28, hotels: 11 })
  act({ type: 'liquidate', tile: 1 })
  assert.equal(p.cash, 1247)
  assert.deepEqual(supply(s), { houses: 32, hotels: 12 })
  assert.ok(canTradeTile(s, 0, 1))
})

test('real supply limits prevent a 33rd villa or 13th resort and block impossible downgrades', () => {
  const { s, act } = table()
  for (const t of tiles.filter((t) => t.build)) {
    s.properties[t.id] = deed(0, t.district! < 3 ? 4 : t.district! < 7 ? 5 : 0)
  }
  assert.deepEqual(supply(s), { houses: 0, hotels: 0 })
  assert.throws(() => act({ type: 'build', tile: 1 }), GameError)
  assert.throws(() => act({ type: 'build', tile: 39 }), GameError)
  assert.throws(() => act({ type: 'sell', tile: 21 }), GameError)
  act({ type: 'liquidate', tile: 21 })
  assert.deepEqual(supply(s), { houses: 0, hotels: 3 })
  act({ type: 'build', tile: 1 })
  assert.deepEqual(supply(s), { houses: 4, hotels: 2 })
  act({ type: 'sell', tile: 29 })
  assert.deepEqual(supply(s), { houses: 0, hotels: 3 })
})

test('hubs and utility multipliers exclude mortgaged titles, stranded owners collect rent', () => {
  const { s, p, q, land } = table()
  q.stranded = true
  for (const [n, tile] of [5, 15, 25, 35].entries()) {
    s.properties[tile] = deed(1)
    assert.equal(coralRent(s, tiles[5]), 25 * 2 ** n)
  }
  s.properties[15].mortgaged = true
  assert.equal(coralRent(s, tiles[5]), 100)
  assert.equal(coralRent(s, tiles[15]), 0)
  s.properties[12] = deed(1)
  s.properties[28] = deed(1)
  assert.equal(coralRent(s, tiles[12], 7), 70)
  s.properties[28].mortgaged = true
  assert.equal(coralRent(s, tiles[12], 7), 28)
  land(12)
  assert.equal(p.cash, 1488)
  assert.equal(q.cash, 1512)
})

test('starting bonus applies on arrival or crossing, taxes do not fund the beach', () => {
  for (const [id, cash] of [
    [4, 1300],
    [38, 1400],
    [20, 1500],
    [10, 1500],
    [40, 1700],
    [41, 1700],
  ]) {
    const { p, land } = table()
    land(id)
    assert.equal(p.cash, cash)
    assert.equal(p.position, id % 40)
    assert.equal(p.stranded, false)
  }
})

test('purchase decline or timeout triggers a mandatory auction open to the original visitor', () => {
  const { game, s, act, land, p, q } = table()
  land(6)
  assert.equal(s.choice!.price, 100)
  game.tick()
  assert.equal(s.phase, 'auction')
  assert.equal(s.auction!.actor, 0)
  assert.throws(() => act({ type: 'bid', amount: 30 }, 1), GameError)
  for (const amount of [0, 1.2, Infinity, 1501, -1, NaN])
    assert.throws(() => act({ type: 'bid', amount }), GameError)
  act({ type: 'bid', amount: 1 })
  assert.throws(() => act({ type: 'bid', amount: 1 }, 1), GameError)
  act({ type: 'bid', amount: 20 }, 1)
  act({ type: 'bid', amount: 21 })
  act({ type: 'pass' }, 1)
  assert.equal(p.cash, 1479)
  assert.equal(q.cash, 1500)
  assert.equal(s.properties[6].owner, 0)
  assert.equal(s.properties[6].level, 0)
  assert.equal(s.auction, null)
  assert.throws(() => act({ type: 'buy' }), GameError)
})

test('a low-cash visitor may mortgage before buying, or pass and leave an unsold deed', () => {
  for (const buy of [true, false]) {
    const { s, act, land, p, game } = table()
    p.cash = 0
    s.properties[39] = deed(0)
    land(6)
    assert.throws(() => act({ type: 'buy' }), GameError)
    if (buy) {
      act({ type: 'mortgage', tile: 39 })
      act({ type: 'buy' })
      assert.equal(p.cash, 100)
      assert.equal(s.properties[6].owner, 0)
    } else {
      act({ type: 'pass' })
      game.tick()
      game.tick()
      assert.equal(s.properties[6], undefined)
      assert.equal(s.phase, 'result')
    }
  }
})

test('three consecutive doubles strand immediately, preventing entry bonus and extra movement', () => {
  const { game, s, act, p } = table(2, '', [2, 2, 3, 3, 6, 6])
  for (let i = 1; i <= 2; i++) {
    act({ type: 'roll' })
    assert.equal(s.doubles, i)
    assert.equal(s.die, s.dice[0] + s.dice[1])
    game.tick()
    game.tick()
    assert.equal(s.turn, 0)
  }
  p.position = 39
  const before = p.cash
  act({ type: 'roll' })
  assert.ok(s.move?.jump)
  assert.equal(s.move?.to, 10)
  game.tick()
  assert.equal(p.cash, before)
  assert.ok(p.stranded)
  assert.equal(p.position, 10)
  game.tick()
  assert.equal(s.turn, 1)
  assert.equal(s.doubles, 0)
})

test('storm, bail, doubles escape and third failed attempt with forced debt use distinct roll rules', () => {
  const storm = table()
  storm.land(30)
  assert.equal(storm.s.move?.to, 10)
  storm.game.tick()
  assert.ok(storm.p.stranded)
  assert.equal(storm.p.cash, 1500)
  const paid = table()
  paid.p.stranded = true
  paid.act({ type: 'pay' })
  assert.equal(paid.p.cash, 1450)
  assert.ok(!paid.p.stranded)
  const free = table(2, '', [5, 5])
  free.p.position = 10
  free.p.stranded = true
  free.roll()
  assert.equal(free.p.position, 20)
  assert.ok(!free.p.stranded)
  free.game.tick()
  assert.equal(free.s.turn, 1)
  for (const attempts of [0, 1, 2]) {
    const t = table()
    Object.assign(t.p, { position: 10, stranded: true, attempts, cash: 0 })
    t.s.properties[5] = deed(0)
    t.roll()
    if (attempts < 2) {
      assert.equal(t.p.position, 10)
      assert.equal(t.p.attempts, attempts + 1)
    } else {
      assert.equal(t.s.debt?.amount, 50)
      t.act({ type: 'settle' })
      assert.equal(t.s.move?.rollMs, 0)
      t.game.tick()
      assert.equal(t.p.cash, 50)
      assert.equal(t.p.position, 13)
      assert.ok(!t.p.stranded)
      assert.equal(t.s.phase, 'choice')
    }
  }
})

test('all 32 card faces reveal before exactly one effect, with correct landings, cash and repairs', () => {
  const effects: Record<string, number> = {
    CH_07: 50,
    CH_11: -200,
    CH_12: -15,
    CH_15: -100,
    CH_16: 150,
    CC_02: 200,
    CC_03: -50,
    CC_04: 50,
    CC_07: 100,
    CC_08: 20,
    CC_09: 20,
    CC_10: 100,
    CC_11: -100,
    CC_12: -50,
    CC_13: 25,
    CC_14: -275,
    CC_15: 10,
    CC_16: 100,
  }
  const destinations: Record<string, number> = {
    CH_01: 0,
    CH_02: 24,
    CH_03: 11,
    CH_04: 12,
    CH_05: 15,
    CH_06: 15,
    CH_09: 4,
    CH_10: 10,
    CH_13: 5,
    CH_14: 39,
    CC_01: 0,
    CC_06: 10,
  }
  for (const c of CARDS) {
    const { game, s, p, q, act, land } = table(3, c.id)
    s.properties[1] = deed(0, 4)
    s.properties[3] = deed(0, 5)
    land(c.deck === 'bottle' ? 7 : 17)
    assert.equal(s.phase, 'card', c.id)
    assert.deepEqual(s.card, c)
    assert.equal(p.cash, 1500)
    assert.throws(() => act({ type: 'continue' }, 1), GameError)
    act({ type: 'continue' })
    assert.equal(s.card, null)
    if (c.id in destinations) {
      assert.equal(s.move?.rollMs, 0)
      if (c.id === 'CH_09') assert.equal(s.move?.steps, -3)
      game.tick()
      assert.equal(p.position, destinations[c.id], c.id)
      assert.equal(p.stranded, c.command === 'GO_TO_JAIL')
      assert.equal(p.cash, c.id === 'CH_09' ? 1300 : [0, 5].includes(p.position) ? 1700 : 1500)
    } else if (c.id in effects) {
      assert.equal(p.cash, 1500 + effects[c.id], c.id)
      assert.equal(q.cash, c.id === 'CH_15' ? 1550 : c.id === 'CC_09' ? 1490 : 1500)
      assert.equal(q.cash, s.players[2].cash)
    } else {
      assert.equal(c.command, 'KEEP_CARD')
      assert.equal(p.cards, 1)
    }
  }
})

test('card movement can chain to another deck, charge double ferry rent, or reroll only for utility rent', () => {
  const chain = table(2, 'CH_09')
  chain.land(36)
  chain.game.tick()
  chain.game.tick()
  assert.equal(chain.p.position, 33)
  assert.equal(chain.s.card?.id, 'CC_01')
  chain.game.tick()
  chain.game.tick()
  assert.equal(chain.p.position, 0)
  assert.equal(chain.p.cash, 1700)
  const ferry = table(2, 'CH_06')
  ferry.s.properties[5] = deed(1)
  ferry.s.properties[15] = deed(1)
  ferry.land(36)
  ferry.game.tick()
  ferry.game.tick()
  assert.equal(ferry.p.position, 5)
  assert.equal(ferry.p.cash, 1600)
  assert.equal(ferry.q.cash, 1600)
  const power = table(2, 'CH_04', [1, 2, 6, 6])
  power.s.properties[12] = deed(1)
  power.land(7)
  power.game.tick()
  power.game.tick()
  assert.deepEqual(power.s.dice, [6, 6])
  assert.equal(power.s.move?.steps, 0)
  assert.equal(power.s.doubles, 0)
  power.game.tick()
  assert.equal(power.p.cash, 1380)
  power.game.tick()
  assert.equal(power.s.turn, 1)
})

test('rescue cards can be retained, exchanged and spent, independently of who drew them', () => {
  const { game, s, p, q, act, land } = table(2, 'CH_08')
  land(7)
  game.tick()
  game.tick()
  assert.equal(p.cards, 1)
  q.stranded = true
  act({ type: 'trade', to: 0, give: bundle(40), take: bundle(0, [], 1) }, 1)
  assert.throws(() => act({ type: 'accept' }, 1), GameError)
  act({ type: 'accept' })
  assert.equal(q.cards, 1)
  assert.equal(p.cards, 0)
  assert.equal(p.cash, 1540)
  assert.equal(q.cash, 1460)
  act({ type: 'rescue' }, 1)
  assert.ok(!q.stranded)
  assert.equal(q.cards, 0)
  assert.equal(s.turn, 1)
})

test('trade verifies both inventories, handles cancellation and charges interest on transferred mortgages', () => {
  const { s, p, q, act } = table()
  s.properties[12] = deed(0, 0, true)
  s.properties[3] = deed(1)
  s.properties[1] = deed(1, 1)
  const offer: Action = { type: 'trade', to: 1, give: bundle(0, [12]), take: bundle(100) }
  for (const take of [bundle(0, [3]), bundle(-1), bundle(1000000), bundle(0, [12]), bundle(0, [], 1)]) {
    assert.throws(() => act({ ...offer, take }), GameError)
  }
  act(offer)
  assert.throws(() => act({ type: 'roll' }), GameError)
  act({ type: 'cancel' })
  assert.equal(s.trade, null)
  act(offer)
  act({ type: 'accept' }, 1)
  assert.equal(p.cash, 1600)
  assert.equal(q.cash, 1392)
  assert.equal(s.properties[12].owner, 1)
  assert.ok(s.properties[12].mortgaged)
  assert.equal(coralRent(s, tiles[12], 4), 0)
})

test('shared-event debts wait for each off-turn debtor and allow a trade to fund repayment', () => {
  const { s, p, q, act, land, game } = table(3, 'CC_09')
  q.cash = 0
  s.players[2].cash = 2
  s.properties[12] = deed(1)
  s.properties[28] = deed(2)
  land(17)
  game.tick()
  assert.equal(s.debt?.player, 1)
  assert.equal(s.turn, 0)
  assert.throws(() => act({ type: 'mortgage', tile: 12 }), GameError)
  act({ type: 'trade', to: 0, give: bundle(0, [12]), take: bundle(100) }, 1)
  act({ type: 'accept' })
  assert.equal(q.cash, 90)
  assert.equal(s.debt?.player, 2)
  assert.throws(() => act({ type: 'bankrupt' }, 2), GameError)
  act({ type: 'mortgage', tile: 28 }, 2)
  assert.equal(s.players[2].cash, 67)
  assert.equal(s.debt, null)
  assert.equal(p.cash, 1420)
  game.tick()
  assert.equal(s.turn, 1)
})

test('deep debt liquidates buildings evenly; default transfers residual assets and ends only on one survivor', () => {
  const { s, p, q, act, land, game } = table()
  p.cash = 0
  s.properties[1] = deed(0, 5)
  s.properties[3] = deed(0, 5)
  s.properties[37] = deed(1, 5)
  s.properties[39] = deed(1, 5)
  assert.equal(liquidationValue(s, 0), 310)
  land(39)
  assert.equal(s.debt?.amount, 2000)
  act({ type: 'bankrupt' })
  assert.equal(q.cash, 1750)
  assert.equal(s.properties[1].owner, 1)
  assert.equal(s.properties[1].level, 0)
  assert.ok(p.out)
  game.tick()
  assert.equal(s.winner, 1)
  game.start(0, false, true)
  assert.equal(s.phase, 'roll')
  assert.deepEqual(s.properties, {})
  assert.equal(p.cash, 1500)
  assert.equal(p.out, false)
})

test('bank foreclosure auctions every abandoned title to surviving players', () => {
  const { s, p, act, land, game } = table(3)
  p.cash = 5
  s.properties[1] = deed(0)
  s.properties[12] = deed(0, 0, true)
  land(4)
  assert.equal(s.debt?.amount, 200)
  game.tick()
  assert.equal(s.auction?.tile, 1)
  assert.equal(s.auction?.actor, 1)
  act({ type: 'bid', amount: 1 }, 1)
  act({ type: 'pass' }, 2)
  assert.equal(s.auction?.tile, 12)
  act({ type: 'pass' }, 1)
  act({ type: 'bid', amount: 5 }, 2)
  assert.equal(s.auction, null)
  assert.equal(s.properties[1].owner, 1)
  assert.equal(s.properties[12].owner, 2)
  assert.ok(!s.properties[12].mortgaged)
  game.tick()
  assert.equal(s.turn, 1)
})

test('40 mode has no 20-round cap; AI games preserve legal inventories and reach a single survivor', () => {
  let longest = 0
  for (let seed = 1; seed <= 24; seed++) {
    let rng = seed
    const game = new Game(
      '123456',
      false,
      (max) => Math.floor(((rng = (rng * 16807) % 2147483647) * max) / 2147483647),
      40,
    )
    const p = game.add('玩家')
    game.start(0, true)
    game.presence(p, 'offline')
    const s = game.state
    for (let i = 0; i < 12000 && s.phase !== 'over'; i++) {
      game.tick()
      const { houses, hotels } = supply(s)
      assert.ok(houses >= 0 && hotels >= 0)
      assert.ok(s.players.reduce((sum, q) => sum + q.cards, 0) <= 2)
      for (const q of s.players)
        assert.ok(Number.isInteger(q.cash) && q.cash >= 0 && q.position >= 0 && q.position < 40)
      for (const [id, d] of Object.entries(s.properties)) {
        assert.ok(!s.players[d.owner].out)
        if (!d.level) continue
        for (const t of groupFor(tiles[Number(id)])) {
          const q = s.properties[t.id]
          assert.ok(q.owner === d.owner && !q.mortgaged && Math.abs(q.level - d.level) <= 1)
        }
      }
    }
    longest = Math.max(longest, s.round)
    assert.equal(s.phase, 'over')
    assert.deepEqual(
      s.players.filter((q) => !q.out).map((q) => q.id),
      [s.winner],
    )
  }
  assert.ok(longest > 20)
})

const single = (card = '') => table(2, card, [1, 2], 'build40')

test('single lots upgrade once on landing, with independent levels and no remote building', () => {
  for (let level = 0; level < 5; level++) {
    const { s, p, act, land } = single()
    s.properties[6] = deed(0, level)
    s.properties[8] = deed(1, 2)
    s.properties[9] = deed(0)
    assert.throws(() => act({ type: 'build', tile: 6 }), GameError)
    land(6)
    assert.deepEqual(s.choice, { tile: 6, price: 50, upgrade: true })
    assert.throws(() => act({ type: 'build', tile: 9 }), GameError)
    assert.throws(() => act({ type: 'buy' }, 1), GameError)
    assert.throws(() => act({ type: 'mortgage', tile: 6 }), GameError)
    assert.throws(() => act({ type: 'liquidate', tile: 6 }), GameError)
    act(level % 2 ? { type: 'build', tile: 6 } : { type: 'buy' })
    assert.equal(s.phase, 'result')
    assert.equal(s.choice, null)
    assert.equal(s.properties[6].level, level + 1)
    assert.equal(p.cash, 1450)
    assert.equal(coralRent(s, tiles[6]), tiles[6].rents![level + 1])
    assert.throws(() => act({ type: 'build', tile: 6 }), GameError)
    assert.throws(() => act({ type: 'buy' }), GameError)
  }
})

test('single lot upgrades may be skipped, timed out or funded without auctioning an owned lot', () => {
  for (const decision of ['pass', 'timeout', 'fund', 'auto']) {
    const { s, game, p, land, act } = single()
    s.properties[3] = deed(0)
    s.properties[39] = deed(0)
    if (decision === 'fund') p.cash = 0
    land(3)
    if (decision === 'fund') {
      assert.throws(() => act({ type: 'buy' }), GameError)
      act({ type: 'mortgage', tile: 39 })
      act({ type: 'buy' })
    } else if (decision === 'pass') act({ type: 'pass' })
    else {
      if (decision === 'auto') game.presence(p, 'offline')
      game.tick()
    }
    assert.equal(s.phase, 'result')
    assert.equal(s.auction, null)
    assert.equal(s.choice, null)
    assert.equal(s.properties[3].level, decision === 'fund' || decision === 'auto' ? 1 : 0)
    assert.equal(p.cash, decision === 'fund' ? 150 : decision === 'auto' ? 1450 : 1500)
  }
  for (const id of [3, 5, 6, 12]) {
    const { s, land } = single()
    s.properties[id] = deed(0, id === 3 ? 5 : 0, id === 6)
    land(id)
    assert.equal(s.phase, 'result')
    assert.equal(s.choice, null)
  }
  const card = single('CH_14')
  card.s.properties[39] = deed(0)
  card.land(7)
  card.game.tick()
  card.game.tick()
  assert.deepEqual(card.s.choice, { tile: 39, price: 200, upgrade: true })
})

test('single lot colour bonus doubles actual rent at every level and follows ownership', () => {
  for (let level = 0; level <= 5; level++) {
    const { s, p, q, act, land } = single()
    s.properties[1] = deed(0)
    s.properties[3] = deed(1, level)
    const rent = tiles[3].rents![level]
    assert.equal(coralRent(s, tiles[3]), rent)
    act({ type: 'trade', to: 1, give: bundle(0, [1]), take: bundle(), confirmGift: true })
    act({ type: 'accept' }, 1)
    assert.equal(coralRent(s, tiles[3]), rent * 2)
    assert.equal(coralRent(s, tiles[1]), 4)
    assert.equal(canTradeTile(s, 1, 3), !level)
    assert.ok(canTradeTile(s, 1, 1))
    land(3)
    assert.equal(p.cash, 1500 - rent * 2)
    assert.equal(q.cash, 1500 + rent * 2)
    assert.match(s.logs[0].text, /同色/)
    s.properties[1].owner = 0
    assert.equal(coralRent(s, tiles[3]), rent)
  }
})

test('single lot sales, mortgages and debt collection leave neighboring buildings alone', () => {
  const { s, p, act, land } = single()
  s.properties[6] = deed(0, 1)
  s.properties[8] = deed(1, 4)
  s.properties[9] = deed(0, 3)
  act({ type: 'sell', tile: 6 })
  act({ type: 'mortgage', tile: 6 })
  assert.equal(coralRent(s, tiles[6]), 0)
  act({ type: 'liquidate', tile: 9 })
  assert.equal(p.cash, 1650)
  assert.equal(s.properties[9].level, 0)
  assert.equal(s.properties[8].level, 4)
  p.cash = 0
  s.properties[9].level = 5
  land(38)
  act({ type: 'settle' })
  assert.equal(s.debt, null)
  assert.equal(s.properties[9].level, 1)
  assert.equal(s.properties[8].level, 4)
})

test('single lots can build past the classic 32-villa bottleneck', () => {
  const { s, land, act } = single()
  for (const t of tiles.filter((t) => t.build).slice(0, 16)) s.properties[t.id] = deed(0, 2)
  land(6)
  act({ type: 'buy' })
  assert.equal(s.properties[6].level, 3)
  // This three-player seed exhausted classic stock without a single resort.
  let rng = 58
  const game = new Game('123456', false, (max) =>
    Math.floor(((rng = (rng * 16807) % 2147483647) * max) / 2147483647), 'build40')
  const human = game.add('玩家')
  game.add('', true)
  game.add('', true)
  game.start(0, false)
  game.presence(human, 'offline')
  for (let i = 0; i < 12000 && game.state.phase !== 'over'; i++) game.tick()
  assert.equal(game.state.phase, 'over')
  assert.equal(game.state.players.filter((p) => !p.out).length, 1)
})

for (const mode of [40, 'build40'] as const) {
  test(`${mode}: cash without a requested deed cannot silently become a gift to a bot`, () => {
    const { game, s, act, p, q } = table(2, '', [1, 2], mode)
    q.bot = true
    s.properties[3] = deed(1)
    s.properties[6] = deed(1)
    const offer = { type: 'trade', to: 1, give: bundle(120), take: bundle() } as const
    for (const take of [bundle(), bundle(1)]) {
      assert.throws(() => act({ ...offer, take }), /确认赠送/)
      assert.equal(s.phase, 'roll')
      assert.equal(s.trade, null)
      assert.deepEqual([p.cash, q.cash, s.properties[3].owner], [1500, 1500, 1])
    }
    act({ ...offer, take: bundle(0, [3]) })
    assert.deepEqual([p.cash, q.cash, s.properties[3].owner], [1500, 1500, 1])
    game.tick()
    assert.deepEqual([p.cash, q.cash, s.properties[3].owner], [1380, 1620, 0])
    assert.equal(s.properties[6].owner, 1)
    assert.match(s.logs[0].text, /120 金币/)
    assert.match(s.logs[0].text, /贝壳湾/)
    assert.throws(() => act({ type: 'accept' }, 1), GameError)
    assert.equal(p.cash, 1380)
  })

  test(`${mode}: only an accepted offer transfers cash and deeds, including mortgage interest`, () => {
    const { game, s, act, p, q } = table(2, '', [1, 2], mode)
    s.properties[3] = deed(1)
    s.properties[12] = deed(1, 0, true)
    s.properties[9] = deed(0)
    const offer = { type: 'trade', to: 1, give: bundle(200, [9]), take: bundle(0, [3, 12]) } as const
    for (const decision of ['decline', 'cancel', 'timeout'] as const) {
      act(offer)
      if (decision === 'timeout') game.tick()
      else act({ type: decision }, decision === 'cancel' ? 0 : 1)
      assert.equal(s.trade, null)
      assert.deepEqual([p.cash, q.cash], [1500, 1500])
      assert.deepEqual(s.properties, { 3: deed(1), 12: deed(1, 0, true), 9: deed(0) })
    }
    act(offer)
    act({ type: 'accept' }, 1)
    assert.deepEqual([p.cash, q.cash], [1292, 1700])
    assert.deepEqual(s.properties, { 3: deed(0), 12: deed(0, 0, true), 9: deed(1) })
  })
}
