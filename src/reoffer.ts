import { canTradeTile, manager, transferInterest, type GameState, type Trade } from '../shared/game'

// A completed purchase changes every requested title's owner. Compare the two
// server snapshots instead of relying on the wording of the last log entry.
export function retryPurchase(previous: GameState | undefined, state: GameState, withdrawn: boolean) {
  const trade = previous?.trade
  if (
    withdrawn || !previous || previous.phase !== 'trade' || !trade?.take.tiles.length ||
    previous.code !== state.code || previous.token !== state.token || previous.round !== state.round ||
    trade.from !== state.me || !canReoffer(state, trade)
  ) return
  return trade
}

export function canReoffer(s: GameState, trade: Trade) {
  return (s.phase === 'roll' || s.phase === 'debt') && manager(s) === s.me &&
    trade.from === s.me && trade.take.tiles.length > 0 &&
    s.players.some(p => p.id === trade.to && !p.out) &&
    trade.take.tiles.every(id => canTradeTile(s, trade.to, id)) &&
    trade.give.tiles.every(id => canTradeTile(s, s.me, id))
}

export function offerLimit(s: GameState, trade: Trade) {
  const cash = s.players.find(p => p.id === s.me)!.cash
  const interest = transferInterest(s, trade.take.tiles)
  return Math.min(cash, cash + trade.take.cash - interest)
}

export function raisedOffer(s: GameState, trade: Trade, amount: number) {
  if (!canReoffer(s, trade) || !Number.isSafeInteger(amount) ||
    amount <= trade.give.cash || amount > offerLimit(s, trade)) return
  return {
    type: 'trade' as const,
    to: trade.to,
    give: { ...trade.give, cash: amount },
    take: trade.take,
  }
}
