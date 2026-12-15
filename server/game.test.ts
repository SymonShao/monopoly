import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAP_BONUS, MAX_ROUNDS, START_CASH, TILES, netWorth, rent } from '../shared/game'
import { Game, GameError } from './game'

function table(die = 1) {
  const game = new Game('123456', false, () => die - 1)
  game.add('小树')
  game.add('星星')
  game.start(0, false)
  return game
}

test('only the active player can roll and buy, including while the piece is moving', () => {
  const game = table()
  const state = game.state
  assert.throws(() => game.input(1, 'roll'), GameError)
  assert.throws(() => game.input(0, 'buy'), GameError)
  game.input(0, 'roll')
  assert.equal(state.die, 1)
  assert.equal(state.phase, 'moving')
  assert.equal(game.current.position, 0)
  assert.throws(() => game.input(0, 'roll'), GameError)
  game.tick()
  assert.equal(game.current.position, 1)
  assert.deepEqual(state.choice, { tile: 1, price: 600, upgrade: false })
  assert.throws(() => game.input(1, 'buy'), GameError)
  game.input(0, 'buy')
  assert.equal(state.phase, 'result')
  assert.throws(() => game.input(0, 'buy'), GameError)
  assert.deepEqual(state.properties[1], { owner: 0, level: 1 })
  assert.equal(game.current.cash, START_CASH - 600)
  assert.equal(netWorth(state, game.current), START_CASH)

  game.tick()
  assert.equal(state.turn, 1)
  game.input(1, 'roll')
  game.tick()
  assert.equal(state.phase, 'result')
  assert.equal(game.current.cash, START_CASH - 300)
  assert.equal(state.players[0].cash, START_CASH - 300)
  game.tick()
  assert.equal(state.turn, 0)
  assert.equal(state.round, 2)
})

test('upgrades cost half the base price and stop at level three', () => {
  const game = table()
  const state = game.state
  state.properties[1] = { owner: 0, level: 2 }
  game.input(0, 'roll')
  game.tick()
  assert.deepEqual(state.choice, { tile: 1, price: 300, upgrade: true })
  game.input(0, 'buy')
  assert.equal(game.current.cash, START_CASH - 300)
  assert.equal(state.properties[1].level, 3)
  assert.equal(rent(TILES[1], 3), 900)
  game.tick()
  game.tick()
  game.tick()
  game.tick()
  game.current.position = 0
  game.input(0, 'roll')
  game.tick()
  assert.equal(state.choice, null)
  assert.equal(state.phase, 'result')
})

test('starting bonus applies exactly once on landing or crossing, including before purchase', () => {
  for (const steps of [1, 2]) {
    const game = table(steps)
    game.current.position = TILES.length - 1
    game.input(0, 'roll')
    game.tick()
    assert.equal(game.current.cash, START_CASH + LAP_BONUS)
    assert.equal(game.current.position, steps - 1)
    assert.equal(game.state.phase, steps === 1 ? 'result' : 'choice')
  }
})

test('insolvent tenant pays remaining cash, releases land and loses the game', () => {
  const game = table()
  const state = game.state
  game.current.cash = 100
  state.properties[1] = { owner: 1, level: 3 }
  state.properties[5] = { owner: 0, level: 1 }
  game.input(0, 'roll')
  game.tick()
  assert.equal(game.current.cash, 0)
  assert.ok(game.current.out)
  assert.equal(state.players[1].cash, START_CASH + 100)
  assert.equal(state.properties[5], undefined)
  game.tick()
  assert.equal(state.phase, 'over')
  assert.equal(state.winner, 1)
  assert.throws(() => game.start(1, false, true), GameError)
  game.start(0, false, true)
  assert.equal(state.phase, 'roll')
  assert.equal(state.players[0].cash, START_CASH)
  assert.equal(state.players[0].out, false)
  assert.deepEqual(state.properties, {})
  assert.equal(state.winner, null)
})

test('last round ranks property value as well as liquid cash', () => {
  const game = table()
  const state = game.state
  state.round = MAX_ROUNDS
  state.turn = 1
  state.players[1].cash = START_CASH - 200
  state.properties[5] = { owner: 1, level: 2 }
  game.tick() // Automatic roll
  game.tick() // Arrival
  game.tick() // Human purchase timeout defaults to passing
  game.tick() // Final scoring
  assert.equal(state.phase, 'over')
  assert.equal(state.winner, 1)
  assert.equal(state.properties[1], undefined)
})

test('solo play pauses indefinitely at human decisions and robots complete their turns', () => {
  const game = new Game('523456', true, () => 0)
  game.add('')
  game.start(0, true)
  assert.equal(game.state.players.length, 4)
  assert.equal(game.state.deadline, 0)
  game.input(0, 'roll')
  game.tick()
  assert.equal(game.state.deadline, 0)
  game.input(0, 'pass')
  for (let i = 0; i < 16 && game.state.round === 1; i++) {
    assert.ok(game.state.deadline > 0)
    game.tick()
  }
  assert.equal(game.state.turn, 0)
  assert.equal(game.state.round, 2)
  assert.equal(game.state.deadline, 0)
  assert.equal(game.state.properties[1].owner, 1)
})

test('host migration, free seat reuse, offline takeover and non-contiguous seats', () => {
  const game = new Game('123456', false)
  const first = game.add('甲')
  assert.throws(() => game.start(0, false), GameError)
  game.add('乙')
  game.add('丙')
  game.presence(first, 'leave')
  assert.equal(game.state.host, 1)
  const replacement = game.add('丁')
  assert.equal(replacement.id, 0)
  game.presence(replacement, 'leave')
  game.start(1, false)
  assert.equal(game.state.turn, 1)
  const player = game.current
  game.presence(player, 'offline')
  assert.equal(game.state.host, 2)
  assert.ok(game.state.deadline - Date.now() <= 6000)
  game.presence(player, 'online')
  assert.ok(game.state.deadline - Date.now() > 6000)
  game.presence(player, 'leave')
  assert.ok(player.bot)
  assert.ok(game.state.deadline - Date.now() <= 1000)
})

test('the first visitor to a temporarily empty lobby can host', () => {
  const game = new Game('123456', false)
  const original = game.add('岛主')
  game.presence(original, 'offline')
  const newcomer = game.add('水手')
  assert.equal(game.state.host, newcomer.id)
  game.presence(original, 'online')
  assert.equal(game.state.host, newcomer.id)
  game.start(newcomer.id, false)
  assert.equal(game.state.phase, 'roll')
})

test('simulated complete matches finish and never leave invalid map ownership', () => {
  for (let seed = 1; seed <= 32; seed++) {
    let rng = seed
    const game = new Game('123456', false, (max) => {
      rng = (rng * 16807) % 2147483647
      return Math.floor((rng * max) / 2147483647)
    })
    const player = game.add('')
    game.start(0, true)
    game.presence(player, 'offline')
    const state = game.state
    for (let i = 0; i < MAX_ROUNDS * 4 * 4 && state.phase !== 'over'; i++) {
      game.tick()
      for (const p of state.players) {
        assert.ok(p.position >= 0 && p.position < TILES.length)
        assert.ok(p.cash >= 0 && Number.isInteger(p.cash))
      }
      for (const [id, prop] of Object.entries(state.properties)) {
        assert.equal(TILES[Number(id)].kind, 'land')
        assert.ok(!state.players[prop.owner].out)
        assert.ok(prop.level >= 1 && prop.level <= 3)
      }
    }
    assert.equal(state.phase, 'over')
    assert.equal(typeof state.winner, 'number')
  }
})
