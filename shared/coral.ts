import type { Bundle, Management, Match, Tile } from './game'

export const CORAL_START_CASH = 1500
export const CORAL_LAP_BONUS = 200
export const RESCUE_FEE = 50
export const HOUSE_LIMIT = 32
export const HOTEL_LIMIT = 12
export const CORAL_COLORS = [
  '#8B5A2B',
  '#6EC6E6',
  '#E05297',
  '#F39237',
  '#E63946',
  '#F4D03F',
  '#2A9D8F',
  '#1D3557',
]
// prettier-ignore
export const CORAL_TILES: Tile[] = [
  { id: 0, kind: 'start', name: '阳光码头' },
  { id: 1, kind: 'land', name: '椰风渔村', price: 60, district: 0, build: 50, rents: [2, 10, 30, 90, 160, 250] },
  { id: 2, kind: 'chest', name: '海岛宝箱' },
  { id: 3, kind: 'land', name: '贝壳湾', price: 60, district: 0, build: 50, rents: [4, 20, 60, 180, 320, 450] },
  { id: 4, kind: 'tax', name: '港务维护费', fee: 200 },
  { id: 5, kind: 'hub', name: '东岸渡轮港', price: 200 },
  { id: 6, kind: 'land', name: '白沙浅滩', price: 100, district: 1, build: 50, rents: [6, 30, 90, 270, 400, 550] },
  { id: 7, kind: 'bottle', name: '漂流瓶' },
  { id: 8, kind: 'land', name: '冲浪角', price: 100, district: 1, build: 50, rents: [6, 30, 90, 270, 400, 550] },
  { id: 9, kind: 'land', name: '珊瑚礁岸', price: 120, district: 1, build: 50, rents: [8, 40, 100, 300, 450, 600] },
  { id: 10, kind: 'reef', name: '搁浅礁石', fee: 50 },
  { id: 11, kind: 'land', name: '溪流木桥', price: 140, district: 2, build: 100, rents: [10, 50, 150, 450, 625, 750] },
  { id: 12, kind: 'utility', name: '海风发电站', price: 150 },
  { id: 13, kind: 'land', name: '棕榈幽谷', price: 140, district: 2, build: 100, rents: [10, 50, 150, 450, 625, 750] },
  { id: 14, kind: 'land', name: '瀑布秘境', price: 160, district: 2, build: 100, rents: [12, 60, 180, 500, 700, 900] },
  { id: 15, kind: 'hub', name: '南湾水上机场', price: 200 },
  { id: 16, kind: 'land', name: '彩顶老街', price: 180, district: 3, build: 100, rents: [14, 70, 200, 550, 750, 950] },
  { id: 17, kind: 'chest', name: '海岛宝箱' },
  { id: 18, kind: 'land', name: '海风集市', price: 180, district: 3, build: 100, rents: [14, 70, 200, 550, 750, 950] },
  { id: 19, kind: 'land', name: '日落长堤', price: 200, district: 3, build: 100, rents: [16, 80, 220, 600, 800, 1000] },
  { id: 20, kind: 'beach', name: '椰林海滩' },
  { id: 21, kind: 'land', name: '红白灯塔', price: 220, district: 4, build: 150, rents: [18, 90, 250, 700, 875, 1050] },
  { id: 22, kind: 'bottle', name: '漂流瓶' },
  { id: 23, kind: 'land', name: '海蚀拱门', price: 220, district: 4, build: 150, rents: [18, 90, 250, 700, 875, 1050] },
  { id: 24, kind: 'land', name: '观鲸崖', price: 240, district: 4, build: 150, rents: [20, 100, 300, 750, 925, 1100] },
  { id: 25, kind: 'hub', name: '西礁快艇站', price: 200 },
  { id: 26, kind: 'land', name: '翡翠泻湖', price: 260, district: 5, build: 150, rents: [22, 110, 330, 800, 975, 1150] },
  { id: 27, kind: 'land', name: '黑沙海岸', price: 260, district: 5, build: 150, rents: [22, 110, 330, 800, 975, 1150] },
  { id: 28, kind: 'utility', name: '海水淡化厂', price: 150 },
  { id: 29, kind: 'land', name: '硫磺温泉湾', price: 280, district: 5, build: 150, rents: [24, 120, 360, 850, 1025, 1200] },
  { id: 30, kind: 'storm', name: '遭遇热带风暴' },
  { id: 31, kind: 'land', name: '帆船游艇湾', price: 300, district: 6, build: 200, rents: [26, 130, 390, 900, 1100, 1275] },
  { id: 32, kind: 'land', name: '海景高尔夫', price: 300, district: 6, build: 200, rents: [26, 130, 390, 900, 1100, 1275] },
  { id: 33, kind: 'chest', name: '海岛宝箱' },
  { id: 34, kind: 'land', name: '崖顶玫瑰园', price: 320, district: 6, build: 200, rents: [28, 150, 450, 1000, 1200, 1400] },
  { id: 35, kind: 'hub', name: '北角帆船港', price: 200 },
  { id: 36, kind: 'bottle', name: '漂流瓶' },
  { id: 37, kind: 'land', name: '蓝洞秘境', price: 350, district: 7, build: 200, rents: [35, 175, 500, 1100, 1300, 1500] },
  { id: 38, kind: 'tax', name: '游艇停泊税', fee: 100 },
  { id: 39, kind: 'land', name: '皇冠私人岛', price: 400, district: 7, build: 200, rents: [50, 200, 600, 1400, 1700, 2000] },
]

export type Deck = 'bottle' | 'chest'
export type Card = {
  id: string
  deck: Deck
  title: string
  text: string
} & (
  | { command: 'MOVE_TO'; target: number; passGoBonus: true }
  | { command: 'MOVE_NEAREST'; type: 'UTILITY'; passGoBonus: true; rentOverride: 'DICE_X10_REROLL' }
  | { command: 'MOVE_NEAREST'; type: 'HUB'; passGoBonus: true; rentMultiplier: 2 }
  | { command: 'CASH_BANK'; amount: number }
  | { command: 'KEEP_CARD'; effect: 'GET_OUT_OF_JAIL_FREE' }
  | { command: 'MOVE_RELATIVE'; steps: number; passGoBonus: false }
  | { command: 'GO_TO_JAIL'; target: number; passGoBonus: false }
  | { command: 'REPAIR_COST'; houseCost: number; hotelCost: number }
  | { command: 'CASH_ALL_PLAYERS'; amountPerPlayer: number }
)

// prettier-ignore
export const CARDS: Card[] = [
  { id: 'CH_01', deck: 'bottle', title: '顺风归航', text: '季风吹拂，帆船全速返航！立刻前进至「阳光码头」，并领取 $200 航运补给。', command: 'MOVE_TO', target: 0, passGoBonus: true },
  { id: 'CH_02', deck: 'bottle', title: '观鲸之约', text: '蓝鲸群现身北岸海域！立刻前进至「观鲸崖」，若途中经过阳光码头，领取 $200。', command: 'MOVE_TO', target: 24, passGoBonus: true },
  { id: 'CH_03', deck: 'bottle', title: '雨林探幽', text: '前往西岸雨林考察新航线！立刻前进至「溪流木桥」，若途中经过阳光码头，领取 $200。', command: 'MOVE_TO', target: 11, passGoBonus: true },
  { id: 'CH_04', deck: 'bottle', title: '能源紧急巡检', text: '立刻前进至最近的「岛屿基建」（海风发电站或海水淡化厂）。若无人拥有可购买；若归他人所有，重新掷双骰并支付点数的 10 倍租金。', command: 'MOVE_NEAREST', type: 'UTILITY', passGoBonus: true, rentOverride: 'DICE_X10_REROLL' },
  { id: 'CH_05', deck: 'bottle', title: '临时包船令（一）', text: '立刻前进至最近的「航运枢纽」。若无人拥有可购买；若归他人所有，支付正常船票租金的 2 倍。', command: 'MOVE_NEAREST', type: 'HUB', passGoBonus: true, rentMultiplier: 2 },
  { id: 'CH_06', deck: 'bottle', title: '临时包船令（二）', text: '环岛快线紧急调派！立刻前进至最近的「航运枢纽」。若无人拥有可购买；若归他人所有，支付正常船票租金的 2 倍。', command: 'MOVE_NEAREST', type: 'HUB', passGoBonus: true, rentMultiplier: 2 },
  { id: 'CH_07', deck: 'bottle', title: '航运贸易分红', text: '岛际航运本季盈利超出预期，银行向你派发 $50 分红。', command: 'CASH_BANK', amount: 50 },
  { id: 'CH_08', deck: 'bottle', title: '顺风救援卡', text: '获得一张海事救援凭证，可免费脱离「搁浅礁石」一次。本卡可保留至需要时使用，或出售给其他玩家。', command: 'KEEP_CARD', effect: 'GET_OUT_OF_JAIL_FREE' },
  { id: 'CH_09', deck: 'bottle', title: '暗流回推', text: '遭遇突发性海底暗流，船只被迫向后退 3 格，并结算新落点的格子效果。', command: 'MOVE_RELATIVE', steps: -3, passGoBonus: false },
  { id: 'CH_10', deck: 'bottle', title: '误闯暗礁带', text: '导航失灵，立刻移入「搁浅礁石」！不经过阳光码头，不领取 $200，回合立即结束。', command: 'GO_TO_JAIL', target: 10, passGoBonus: false },
  { id: 'CH_11', deck: 'bottle', title: '台风季加固修缮', text: '热带气旋临近，需全面加固名下产业：每栋海景小别墅支付 $25，每座奢华度假村支付 $100。', command: 'REPAIR_COST', houseCost: 25, hotelCost: 100 },
  { id: 'CH_12', deck: 'bottle', title: '近海超速罚单', text: '你的快艇在浅滩禁速区飙船，向岛屿港务局缴纳 $15 罚款。', command: 'CASH_BANK', amount: -15 },
  { id: 'CH_13', deck: 'bottle', title: '东岸渡轮首航', text: '受邀参加渡轮剪彩！立刻前进至「东岸渡轮港」，若途中经过阳光码头，领取 $200。', command: 'MOVE_TO', target: 5, passGoBonus: true },
  { id: 'CH_14', deck: 'bottle', title: '秘境豪客之行', text: '乘坐私人游艇直抵顶级离岛！立刻前进至「皇冠私人岛」。', command: 'MOVE_TO', target: 39, passGoBonus: true },
  { id: 'CH_15', deck: 'bottle', title: '当选岛屿商会会长', text: '恭喜当选本届海岛商会会长！举办庆功宴，向场上每位其他玩家各支付 $50。', command: 'CASH_ALL_PLAYERS', amountPerPlayer: -50 },
  { id: 'CH_16', deck: 'bottle', title: '珊瑚养殖期满收益', text: '你投资的生态珊瑚观光园迎来丰收，从银行领取 $150 回报。', command: 'CASH_BANK', amount: 150 },
  { id: 'CC_01', deck: 'chest', title: '满载返港', text: '环岛商船满载而归！立刻前进至「阳光码头」，并领取 $200 航运补给。', command: 'MOVE_TO', target: 0, passGoBonus: true },
  { id: 'CC_02', deck: 'chest', title: '港务结算退补', text: '岛屿银行账目核对出多收了你的港务押金，立刻返还 $200。', command: 'CASH_BANK', amount: 200 },
  { id: 'CC_03', deck: 'chest', title: '水母蛰伤诊费', text: '潜水时不慎被水母蛰伤，前往海岛诊所治疗，支付 $50 医药费。', command: 'CASH_BANK', amount: -50 },
  { id: 'CC_04', deck: 'chest', title: '珍珠拍卖成交', text: '你珍藏的一批南海黑珍珠在集市拍出高价，获得 $50 收益。', command: 'CASH_BANK', amount: 50 },
  { id: 'CC_05', deck: 'chest', title: '顺风救援卡', text: '获得一张海事救援凭证，可免费脱离「搁浅礁石」一次。本卡可保留至需要时使用，或出售给其他玩家。', command: 'KEEP_CARD', effect: 'GET_OUT_OF_JAIL_FREE' },
  { id: 'CC_06', deck: 'chest', title: '突发雷暴搁浅', text: '海面骤起雷暴，船只失控！立刻移入「搁浅礁石」，不经过阳光码头，不领取 $200。', command: 'GO_TO_JAIL', target: 10, passGoBonus: false },
  { id: 'CC_07', deck: 'chest', title: '旅游旺季补贴', text: '海岛黄金周客流爆满，旅游局向每位岛主发放 $100 旺季补贴。', command: 'CASH_BANK', amount: 100 },
  { id: 'CC_08', deck: 'chest', title: '关税退税到账', text: '上季度进口建材多缴了关税，海关向你退还 $20。', command: 'CASH_BANK', amount: 20 },
  { id: 'CC_09', deck: 'chest', title: '椰子丰收庆典', text: '今天是你的海岛周年庆典！向场上每位其他玩家各收取 $10 贺礼。', command: 'CASH_ALL_PLAYERS', amountPerPlayer: 10 },
  { id: 'CC_10', deck: 'chest', title: '航海保险满期', text: '你早年投保的远洋航海基金正式到期，从银行领取 $100。', command: 'CASH_BANK', amount: 100 },
  { id: 'CC_11', deck: 'chest', title: '急救直升机费用', text: '岛上游客突发急症，动用急救直升机转运，你分摊 $100 救援费。', command: 'CASH_BANK', amount: -100 },
  { id: 'CC_12', deck: 'chest', title: '海洋环保捐款', text: '资助本地海龟保育与红树林修复项目，向环保基金支付 $50。', command: 'CASH_BANK', amount: -50 },
  { id: 'CC_13', deck: 'chest', title: '岛屿规划顾问费', text: '邻岛邀请你指导度假区选址，你获得 $25 顾问咨询费。', command: 'CASH_BANK', amount: 25 },
  { id: 'CC_14', deck: 'chest', title: '海岸防波堤摊派', text: '市政修筑环岛防波堤，按资产规模摊派：每栋海景小别墅支付 $40，每座奢华度假村支付 $115。', command: 'REPAIR_COST', houseCost: 40, hotelCost: 115 },
  { id: 'CC_15', deck: 'chest', title: '摄影大赛亚军', text: '你拍摄的灯塔落日照片荣获海岛风光摄影大赛第二名，获得 $10 奖金。', command: 'CASH_BANK', amount: 10 },
  { id: 'CC_16', deck: 'chest', title: '打捞沉船宝箱', text: '潜水队在礁石区发现一只古老的沉船木箱，变现后你净赚 $100。', command: 'CASH_BANK', amount: 100 },
]

export function mortgage(tile: Tile): number {
  return (tile.price ?? 0) / 2
}

export function redeem(tile: Tile): number {
  return Math.ceil((mortgage(tile) * 11) / 10)
}

const lots = CORAL_TILES.filter((t) => t.build).length
export function supply(match: Match) {
  // Independent lots can exhaust the classic bank before any lot reaches four villas.
  // Reserve enough for every lot to develop without waiting for another owner to sell.
  let houses = match.mode === 'build40' ? lots * 4 : HOUSE_LIMIT
  let hotels = match.mode === 'build40' ? lots : HOTEL_LIMIT
  for (const property of Object.values(match.properties)) {
    if (property.level === 5) hotels--
    else houses -= property.level
  }
  return { houses, hotels }
}

const districts = CORAL_COLORS.map((_, n) => CORAL_TILES.filter((t) => t.district === n))
export function groupFor(tile: Tile): Tile[] {
  if (tile.district !== undefined) return districts[tile.district]
  return CORAL_TILES.filter((t) => t.kind === tile.kind)
}

// Also used to preview a purchase or the next building level.
export function landRent(match: Match, tile: Tile, owner: number, level: number): number {
  const double = (level === 0 || match.mode === 'build40') &&
    groupFor(tile).every((t) => t.id === tile.id || match.properties[t.id]?.owner === owner)
  return tile.rents![level] * (double ? 2 : 1)
}

export function coralRent(match: Match, tile: Tile, diceTotal = match.die): number {
  const deed = match.properties[tile.id]
  if (!deed || deed.mortgaged) return 0
  if (tile.rents) return landRent(match, tile, deed.owner, deed.level)
  const owned = groupFor(tile).map((t) => match.properties[t.id])
  const count = owned.filter((p) => p?.owner === deed.owner && !p.mortgaged).length
  if (tile.kind === 'hub') return 25 * 2 ** (count - 1)
  if (tile.kind === 'utility') return diceTotal * (count === 2 ? 10 : 4)
  return 0
}

// Construction, liquidation and transfer restrictions use the same boundary.
export function developmentGroup(match: Match, tile: Tile): Tile[] {
  return match.mode === 'build40' ? [tile] : groupFor(tile)
}

export function canTradeTile(match: Match, id: number, tileId: number): boolean {
  const tile = CORAL_TILES[tileId]
  if (!tile?.price || match.properties[tileId]?.owner !== id) return false
  return developmentGroup(match, tile).every((t) => !match.properties[t.id]?.level)
}

// Net out matching cash and cards so a token refund cannot hide a one-way transfer.
export function isGift(give: Bundle, take: Bundle): boolean {
  return !take.tiles.length && take.cash <= give.cash && take.cards <= give.cards &&
    (give.tiles.length > 0 || give.cash > take.cash || give.cards > take.cards)
}

export function describeBundle(bundle: Bundle): string {
  const items = bundle.tiles.map((id) => CORAL_TILES[id].name)
  if (bundle.cash) items.push(bundle.cash + ' 金币')
  if (bundle.cards) items.push(bundle.cards + ' 张救援卡')
  return items.join('、')
}

export function transferInterest(match: Match, tiles: number[]) {
  return tiles.reduce((sum, id) => {
    const tile = CORAL_TILES[id]
    return sum + (match.properties[id]?.mortgaged ? redeem(tile) - mortgage(tile) : 0)
  }, 0)
}

export function manager(match: Match) {
  if (match.mode === 28) return null
  if (match.phase === 'roll' || match.phase === 'choice') return match.turn
  if (match.phase === 'debt') return match.debt!.player
  if (match.phase === 'auction') return match.auction!.actor
  return null
}

function hasBuildingStock(match: Match, level: number): boolean {
  const stock = supply(match)
  return level < 4 ? stock.houses > 0 : level === 4 && stock.hotels > 0
}

export function canManage(match: Match, id: number, action: Management, tileId: number): boolean {
  const player = match.players.find((p) => p.id === id)
  const deed = match.properties[tileId]
  const tile = CORAL_TILES[tileId]
  if (!player || player.out || manager(match) !== id || !tile?.price || deed?.owner !== id) return false
  const upgrading = match.phase === 'choice' && match.choice?.upgrade && match.choice.tile === tileId
  if (upgrading && action !== 'build') return false
  if (action === 'mortgage') return !deed.mortgaged && canTradeTile(match, id, tileId)
  if (action === 'redeem') {
    return match.phase === 'roll' && !!deed.mortgaged && player.cash >= redeem(tile)
  }
  if (!tile.build || deed.mortgaged) return false
  const group = developmentGroup(match, tile).map((t) => match.properties[t.id])
  if (action === 'sell') {
    return (
      deed.level > 0 && group.every((p) => p?.level <= deed.level) && (deed.level < 5 || supply(match).houses >= 4)
    )
  }
  return (
    action === 'build' &&
    (match.mode === 'build40' ? !!upgrading && player.position === tileId : match.phase === 'roll') &&
    player.cash >= tile.build &&
    deed.level < 5 &&
    group.every((p) => p?.owner === id && !p.mortgaged && p.level >= deed.level) &&
    hasBuildingStock(match, deed.level)
  )
}

export function liquidationValue(match: Match, id: number): number {
  const player = match.players.find((p) => p.id === id)
  if (!player) return 0
  return CORAL_TILES.reduce((value, tile) => {
    const deed = match.properties[tile.id]
    if (deed?.owner !== id) return value
    return value + (deed.mortgaged ? 0 : mortgage(tile)) + (deed.level * (tile.build ?? 0)) / 2
  }, player.cash)
}
