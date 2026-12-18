import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from './game'
import type { GameState, Trade } from '../shared/game'
import { offerLimit, raisedOffer, retryPurchase } from '../src/reoffer'

function setup(bot = false) {
  const game = new Game('123456', bot, undefined, bot ? 'build40' : 40)
  game.add('买家')
  game.add('卖家', bot)
  game.start(0, false)
  game.state.properties[8] = { owner: 1, level: 0 }
  game.state.properties[12] = { owner: 1, level: 0, mortgaged: true }
  game.state.properties[3] = { owner: 0, level: 0 }
  const snapshot = (): GameState => ({ ...structuredClone(game.state), me: 0, token: 'seat', now: Date.now() })
  const purchase = {
    type: 'trade' as const, to: 1,
    give: { cash: 10, cards: 0, tiles: [] },
    take: { cash: 0, cards: 0, tiles: [8] },
  }
  return { game, snapshot, purchase }
}

test('bot rejections preserve the latest price and only the accepted total is charged', () => {
  const { game, snapshot, purchase } = setup(true)
  game.command(0, purchase)
  for (const [before, after] of [[10, 60], [60, 110]]) {
    const pending = snapshot()
    game.tick()
    const declined = snapshot()
    const retry = retryPurchase(pending, declined, false)
    assert.ok(retry)
    assert.equal(retry.give.cash, before)
    assert.equal(declined.players[0].cash, 1500)
    assert.equal(declined.properties[8].owner, 1)
    game.command(0, raisedOffer(declined, retry, after)!)
  }
  const pending = snapshot()
  game.tick()
  const accepted = snapshot()
  assert.equal(retryPurchase(pending, accepted, false), undefined)
  assert.equal(accepted.properties[8].owner, 0)
  assert.deepEqual(accepted.players.map(p => p.cash), [1390, 1610])
})

test('raising a multiplayer offer preserves both bundles and reserves the mortgage interest', () => {
  const { game, snapshot, purchase } = setup()
  game.state.players[0].cards = 1
  game.state.players[1].cards = 2
  game.command(0, {
    ...purchase,
    give: { cash: 200, tiles: [3], cards: 1 },
    take: { cash: 3, tiles: [8, 12], cards: 2 },
  })
  const pending = snapshot()
  game.command(1, { type: 'decline' })
  const declined = snapshot()
  const retry = retryPurchase(pending, declined, false)!
  assert.equal(offerLimit(declined, retry), 1495)
  for (const amount of [0, 200, 200.5, NaN, Infinity, 1496])
    assert.equal(raisedOffer(declined, retry, amount), undefined)
  const proposal = raisedOffer(declined, retry, 1495)!
  assert.deepEqual(proposal, {
    type: 'trade', to: 1,
    give: { cash: 1495, tiles: [3], cards: 1 },
    take: { cash: 3, tiles: [8, 12], cards: 2 },
  })
  assert.equal(retry.give.cash, 200)
  game.command(0, proposal)
  assert.equal(game.state.phase, 'trade')
  game.command(1, { type: 'accept' })
  assert.deepEqual(game.state.players.map(p => p.cash), [0, 2992])
  assert.deepEqual([3, 8, 12].map(id => game.state.properties[id].owner), [1, 0, 0])
})

test('timeouts allow a retry, but withdrawal, gifts, stale turns and other seats do not', () => {
  const { game, snapshot, purchase } = setup()
  game.command(0, purchase)
  const pending = snapshot()
  game.tick()
  const declined = snapshot()
  assert.deepEqual(retryPurchase(pending, declined, false), pending.trade)
  assert.equal(retryPurchase(pending, declined, true), undefined)
  const gift: Trade = { ...pending.trade!, take: { tiles: [], cash: 0, cards: 0 } }
  assert.equal(retryPurchase({ ...pending, trade: gift }, declined, false), undefined)
  for (const change of [{ me: 1 }, { code: 'other' }, { turn: 1 }, { token: 'other' }, { round: 2 }])
    assert.equal(retryPurchase(pending, { ...declined, ...change }, false), undefined)
  game.command(0, { type: 'roll' })
  assert.equal(raisedOffer(snapshot(), pending.trade!, 50), undefined)
})
