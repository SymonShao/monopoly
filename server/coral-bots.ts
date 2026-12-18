import {
  CORAL_TILES as tiles,
  canTradeTile,
  groupFor,
  mortgage,
  transferInterest,
  type Bundle,
  type Match,
  type Player,
  type Tile,
  type Trade,
} from '../shared/game'

function completes(s: Match, id: number, tile: Tile) {
  return tile.kind === 'land' && groupFor(tile).every((t) => t === tile || s.properties[t.id]?.owner === id)
}

export function bidLimit(s: Match, p: Player, t: Tile) {
  const ownsMore = groupFor(t).some((q) => s.properties[q.id]?.owner === p.id)
  const complete = completes(s, p.id, t)
  const blocks = s.players.some((q) => q !== p && !q.out && completes(s, q.id, t))
  const multiple = complete ? 1.9 : blocks ? 1.35 : ownsMore ? 1.25 : 1
  return Math.max(0, Math.min(p.cash - (complete ? 0 : 75), Math.floor(t.price! * multiple)))
}

function value(s: Match, from: number, to: number, offer: Bundle, selling: boolean) {
  return offer.tiles.reduce(
    (v, id) => {
      const t = tiles[id]
      let price = t.price!
      if (selling && completes(s, from, t)) price *= 2.5
      else if (completes(s, to, t)) price *= selling ? 1.45 : 1.85
      if (s.properties[id].mortgaged) price -= mortgage(t)
      return v + price
    },
    offer.cash + offer.cards * (selling ? 50 : 35),
  )
}

export function acceptsOffer(s: Match, { from, to, give, take }: Trade) {
  const incoming = value(s, from, to, give, false) - transferInterest(s, give.tiles)
  const outgoing = value(s, to, from, take, true)
  const cash = s.players.find((p) => p.id === to)!.cash
  return incoming >= outgoing && (give.cash >= take.cash || cash + give.cash - take.cash >= 100)
}

// Offer cash for the missing title of a district. Never ask the same user on
// a string of successive turns and never break up someone else's full set.
export function proposeTrade(s: Match, p: Player, askHuman: boolean): Trade | undefined {
  for (const t of tiles) {
    const deed = s.properties[t.id]
    if (!deed || deed.owner === p.id || !completes(s, p.id, t)) continue
    const owner = s.players.find((q) => q.id === deed.owner)!
    if ((!owner.bot && !askHuman) || !canTradeTile(s, owner.id, t.id)) continue
    const cash = Math.ceil(t.price! * 1.5) - (deed.mortgaged ? mortgage(t) : 0)
    if (p.cash < cash + transferInterest(s, [t.id]) + 175) continue
    return {
      from: p.id,
      to: owner.id,
      give: { cash, tiles: [], cards: 0 },
      take: { cash: 0, tiles: [t.id], cards: 0 },
    }
  }
}
