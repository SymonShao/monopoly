import {
  CARDS,
  DISTRICTS,
  tilesFor,
  rent,
  upgradePrice,
  CORAL_COLORS,
  CORAL_TILES as tiles,
  canManage,
  canTradeTile,
  coralRent,
  describeBundle,
  developmentGroup,
  isGift,
  groupFor,
  landRent,
  liquidationValue,
  manager,
  mortgage,
  netWorth,
  redeem,
  supply,
  transferInterest,
  type Bundle,
  type GameState,
  type Player,
  type Tile,
  type Trade,
} from '../shared/game'
import { offerLimit } from './reoffer'
import { districtLands } from './landFocus'
import type { createWorld } from './world'
import {
  createElement,
  type IconNode,
  ArrowRightLeft,
  ChevronRight,
  X,
  Clock3,
  Landmark,
  Gavel,
  LifeBuoy,
  Sailboat,
  Dices,
  House,
  Trophy,
  BookOpen,
  HandCoins,
  ArrowLeft,
} from 'lucide'

export type Icons = ReturnType<typeof createWorld>['icons']
export const safe = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const svg = (node: IconNode, size = 22) =>
  createElement(node, { width: size, height: size, 'stroke-width': 2.45, 'aria-hidden': 'true' }).outerHTML
export const img = (url: string, style = '') =>
  '<img class="' + style + '" src="' + url + '" alt="" draggable="false">'
const format = (n: number) => n.toLocaleString('en-US')
const player = (s: GameState, id = s.me) => s.players.find((p) => p.id === id)!
const label = (s: GameState, id: number) => safe(player(s, id).name)
const rideNames = ['双体帆船', '海螺', '海龟', '冲浪板', '棕榈树', '复古罗盘']
const districts = [
  '渔村浅滩',
  '阳光沙滩',
  '热带雨林',
  '港湾小镇',
  '悬崖海景',
  '火山温泉',
  '贵族庄园',
  '传奇秘境',
]
const color = (t: Tile) => CORAL_COLORS[t.district ?? -1] ?? (t.kind === 'hub' ? '#196caa' : '#108a82')
const tag = (t: Tile) => '<i class="swatch" style="background:' + color(t) + '"></i>'
const kind = (t: Tile) =>
  t.kind === 'hub' ? '航运枢纽' : t.kind === 'utility' ? '岛屿基建' : districts[t.district!]
export const currentActor = (s: GameState) => s.trade?.to ?? s.auction?.actor ?? s.debt?.player ?? s.turn
export const myTradeTurn = (s: GameState) => s.me === manager(s) && (s.phase === 'roll' || s.phase === 'debt')
export const timer = (s: GameState) =>
  s.deadline && currentActor(s) === s.me ? '<small class="timer">' + svg(Clock3, 15) + '<i></i></small>' : ''
const deedState = (s: GameState, t: Tile) => {
  const d = s.properties[t.id]
  return !d
    ? '待售'
    : d.mortgaged
      ? '已抵押'
      : t.kind !== 'land'
        ? kind(t)
        : d.level === 5
          ? '度假村'
          : d.level
            ? d.level + ' 栋别墅'
            : '空地'
}
function listing(s: GameState, t: Tile) {
  const deed = s.properties[t.id]
  if (!deed) return '售价 ' + format(t.price!)
  if (deed.mortgaged) return '赎回 ' + format(redeem(t))
  return t.kind === 'utility' ? '点数 × ' + coralRent(s, t, 1) : '租金 ' + format(coralRent(s, t))
}
const rules = (single: boolean): [IconNode, string, string][] => [
  [
    Trophy,
    '成为最后的岛主',
    '每人 1,500 金币，从阳光码头顺时针出发。经过或停在码头领取 200 金币。没有回合上限，其他岛主都破产时你就获胜。',
  ],
  [
    Dices,
    '双骰与豹子',
    '按空格键或点按钮掷两颗骰子，按朝上的点数之和前进。掷出相同点数可以再掷一次，连续第三次掷出豹子会直接搁浅。',
  ],
  [
    Gavel,
    '购地与公开拍卖',
    '到达无主地可以按标价买入。放弃购买或超时则公开拍卖，所有岛主都能竞价。出价必须高于现价，退出竞拍后不能再加价。',
  ],
  [
    House,
    single ? '单地升级与同色加成' : '成组开发',
    single
      ? '每次回到自己的未抵押彩色地产，可付造价升一级，放弃或超时就跳过。四栋别墅再升级可换度假村，房源不限。集齐同色地契后，全组各级租金翻倍，拆散后恢复原价。'
      : '同色地齐全后，空地租金翻倍。掷骰前点「地产」或地块进行管理。同组没有抵押时可以均匀增建，任意两地相差最多一级。四栋别墅再升一级可换度假村，别墅退回银行。全岛共 32 栋别墅、12 座度假村。',
  ],
  [
    Sailboat,
    '枢纽与基建',
    '持有 1 至 4 座航运枢纽，船票为 25、50、100、200。持有 1 或 2 处基建，租金为骰子点数的 4 或 10 倍。抵押中的枢纽和基建不计入持有数量。',
  ],
  [
    LifeBuoy,
    '搁浅与脱困',
    '风暴会将你直接送到礁石，途中不领补给。可付 50、用救援卡或尝试掷豹子。第三次失败要付 50。用豹子脱困后按点数前进，不再加掷。搁浅期间可收租、交易' + (single ? '' : '、建造') + '。正常路过礁石无事。',
  ],
  [
    HandCoins,
    '抵押与周转',
    (single ? '每块地可独立折半拆售，清空该地建筑即可抵押或转让。' : '按建造成本的一半均匀出售建筑，清空同组建筑后才能抵押或转让地产。') +
      '抵押得售价一半，赎回付抵押金的 110%，向上取整。抵押地不收租。现金不足时可变卖资产、与人交易或自动筹款。',
  ],
  [
    ArrowRightLeft,
    '岛主交易',
    '掷骰前或需要筹款时可用现金、地契和顺风救援卡交换。接收抵押地产须额外支付抵押金 10% 的利息。',
  ],
  [
    BookOpen,
    '海岛事件',
    '蓝色漂流瓶与金色海岛宝箱各有 16 张卡。点岛上两副牌可查阅卡册。椰林海滩只供休息，不发金币。',
  ],
  [
    Clock3,
    '联机限时',
    '掷骰 45 秒，购地' + (single ? '或升级' : '') + ' 20 秒，竞价 15 秒，交易 30 秒，筹款 60 秒。拖动旋转视角，滚轮或双指缩放，点击棋格查阅地契。',
  ],
]

export function renderRules(single = false) {
  return (
    '<div class="rules">' +
    rules(single)
      .map(
        ([icon, title, text]) =>
          '<section>' + svg(icon, 21) + '<div><b>' + title + '</b><p>' + text + '</p></div></section>',
      )
      .join('') +
    '</div>'
  )
}

export function readBundle(form: HTMLElement, side: 'give' | 'take'): Bundle {
  const value = (key: string) =>
    Number(form.querySelector<HTMLInputElement>('#' + side + '-' + key)?.value ?? 0)
  const tiles = Array.from(
    form.querySelectorAll<HTMLInputElement>('input[name="' + side + '"]:checked'),
    (el) => Number(el.value),
  )
  return { cash: value('cash'), cards: value('cards'), tiles }
}

export function updateTradePreview(form: HTMLElement, edited?: EventTarget | null) {
  const gift = form.querySelector<HTMLInputElement>('#confirm-gift')
  if (!gift) return
  const give = readBundle(form, 'give')
  const take = readBundle(form, 'take')
  const gifting = isGift(give, take)
  if (edited !== gift) gift.checked = false
  gift.closest('label')!.hidden = !gifting
  form.querySelector<HTMLElement>('#trade-receive')!.textContent = gifting
    ? '我方将赠送 ' + describeBundle(give) + '。如要求购，请勾选对方地契。'
    : '我方将获得 ' + (describeBundle(take) || '无')
  form.querySelector<HTMLButtonElement>('[data-do=propose]')!.disabled = gifting && !gift.checked
}

export function updateReoffer(form: HTMLElement) {
  const amount = form.querySelector<HTMLInputElement>('#reoffer-cash')
  if (!amount) return
  const valid = amount.validity.valid && Number.isSafeInteger(amount.valueAsNumber)
  const buttons = form.querySelectorAll<HTMLButtonElement>('[data-do="raise-by"]')
  const preset = Array.from(buttons).find(b => Number(b.value) === amount.valueAsNumber)
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === preset))
  form.querySelector('[data-do="custom-raise"]')!.setAttribute('aria-pressed', String(!preset))
  form.querySelector<HTMLButtonElement>('[data-do="resubmit"]')!.disabled = !valid
  amount.setAttribute('aria-invalid', String(!valid))
  const hint = form.querySelector<HTMLElement>('#reoffer-hint')!
  hint.textContent = valid
    ? '最高可报 ' + format(Number(amount.max)) + ' 金币，成交后才扣款'
    : '请输入 ' + format(Number(amount.min)) + ' 至 ' + format(Number(amount.max)) + ' 之间的整数'
}

export function coralUI(icons: Icons) {
  const cash = (n: number) => img(icons.coin, 'coin') + format(n)
  const stock = (s: GameState) => {
    if (s.mode === 'build40') return ''
    const bank = supply(s)
    return `<div class="stock">${svg(Landmark, 18)} 银行余量 <b>别墅 ${bank.houses}/32</b><b>度假村 ${bank.hotels}/12</b></div>`
  }
  function special(s: GameState, t: Tile) {
    const copy: Partial<Record<Tile['kind'], string>> = {
      start: '经过或停留领取 200 金币的航运补给。从风暴直接前往礁石时不领取补给。',
      tax: '向银行缴纳 ' + t.fee + ' 金币。',
      beach: '在椰树下休息片刻。安全格没有奖励也没有费用。',
      reef: '正常路过只观光。搁浅后可付 50 金币、使用救援卡或在三回合内掷出豹子脱困。搁浅时可正常收租和交易。',
      storm: '直接前往搁浅礁石，立即结束回合，不领取航运补给。',
      bottle: '抽取一张漂流瓶卡，可能遇到新航线、修缮任务或海事救援。',
      chest: '开启一只海岛宝箱，抽取一张岛务事件卡。',
    }
    const deck = t.kind === 'bottle' || t.kind === 'chest' ? t.kind : null
    return {
      title: t.name,
      body: `${deck ? img(icons[deck], 'deck-art') : ''}<p class="explain">${copy[t.kind]}</p>
    ${deck ? '<button class="blue wide" data-do="deck" data-id="' + (deck === 'bottle' ? -2 : -3) + '">查阅 16 张卡牌</button>' : ''}
    <p class="note">第 ${t.id} 格 · ${
      s.players
        .filter((p) => !p.out && p.position === t.id)
        .map((p) => safe(p.name))
        .join('、') || '暂无岛主停留'
    }</p>`,
    }
  }
  function deed(s: GameState, t: Tile) {
    if (!t.price) return special(s, t)
    const prop = s.properties[t.id]
    const own = prop?.owner === s.me
    const group = groupFor(t)
    const title = t.name
    const single = s.mode === 'build40'
    const upgrading = s.choice?.upgrade && s.choice.tile === t.id
    const doubled = single && prop && t.rents && landRent(s, t, prop.owner, 0) > t.rents[0]
    const rental = t.rents
      ? t.rents.map((rent, level) => [
          level === 0 ? '空地' : level === 5 ? '奢华度假村' : level + ' 栋别墅',
          doubled ? rent * 2 : rent,
        ])
      : t.kind === 'hub'
        ? [
            ['1 座枢纽', 25],
            ['2 座枢纽', 50],
            ['3 座枢纽', 100],
            ['4 座枢纽', 200],
          ]
        : [
            ['1 处基建', '点数 × 4'],
            ['2 处基建', '点数 × 10'],
          ]
    if (t.rents && !single) rental.splice(1, 0, ['同色齐全', t.rents[0] * 2])
    const actions = [
      ['build', prop?.level === 4 ? '建度假村' : '建别墅', t.build],
      ['sell', '拆售一级', (t.build ?? 0) / 2],
      ['mortgage', '抵押', mortgage(t)],
      ['redeem', '赎回', redeem(t)],
    ] as const
    const visible = actions.filter(([a]) => canManage(s, s.me, a, t.id))
    const hasBuildings = !upgrading && developmentGroup(s, t).some((t) => s.properties[t.id]?.level > 0)
    const hints: string[] = []
    if (own) {
      if (manager(s) !== s.me) hints.push('轮到你时可管理地产')
      else if (prop.mortgaged) hints.push('已暂停收租，掷骰前可赎回')
      else if (t.build) {
        if (single) {
          if (!upgrading && prop.level < 5) hints.push('踩回此地时可升级')
          else if (upgrading && player(s).cash < t.build) hints.push('现金不足，可变卖其他地产的建筑或抵押筹款')
        } else if (!group.every((t) => s.properties[t.id]?.owner === s.me)) hints.push('收齐同色地契后可建造')
        else if (group.some((t) => s.properties[t.id]?.mortgaged)) hints.push('先赎回同色组内的抵押地')
        else if (!canManage(s, s.me, 'build', t.id) && prop.level < 5) {
          if (group.some((t) => s.properties[t.id]?.level < prop.level))
            hints.push('请先升级同组等级较低的地块')
          else if (s.phase !== 'roll') hints.push('掷骰前可建造')
          else if (player(s).cash < t.build) hints.push('现金不足以建造')
          else hints.push('银行建筑余量不足')
        }
      }
    }
    return {
      title,
      body: `
      <div class="deed-summary" style="--tint:${color(t)}">
        <b>${kind(t)} · ${t.id} 号地契</b><span>${prop ? label(s, prop.owner) + ' · ' + deedState(s, t) : '待售'}</span>
      </div>
      <div class="numbers"><div>地价<b>${cash(t.price)}</b></div><div>抵押<b>${cash(mortgage(t))}</b></div><div>赎回<b>${cash(redeem(t))}</b></div>${t.build ? '<div>造价<b>' + cash(t.build) + '</b></div>' : ''}</div>
      ${single && t.rents ? '<p class="note">' + (doubled ? '同色已集齐 · 下列租金已翻倍' : '集齐同色地契，全组各级租金翻倍') + '</p>' : ''}
      <div class="rent-grid">${rental.map(([item, n]) => '<div><span>' + item + '</span><b>' + (typeof n === 'number' ? format(n) : n) + '</b></div>').join('')}</div>
      <div class="district">${group.map((stop) => `<button data-do="tile" data-id="${stop.id}" class="${stop.id === t.id ? 'selected' : ''}">${tag(stop)}${stop.name}</button>`).join('')}</div>
      ${
        own
          ? `<div class="my-money">可用现金 ${cash(player(s).cash)}</div>
      ${visible.length ? `<div class="property-actions">${visible.map(([a, text, price]) => `<button data-do="${a}" data-id="${t.id}" class="${a === 'build' || a === 'redeem' ? 'primary' : 'blue'}">${text} ${cash(price!)}</button>`).join('')}</div>` : ''}
      ${hasBuildings && manager(s) === s.me ? '<button data-do="liquidation" data-id="' + t.id + '" class="plain">出售本' + (single ? '地' : '色组') + '全部建筑</button>' : ''}
      ${hints.length ? '<p class="note">' + hints.join('，') + '</p>' : ''}
      <button class="plain" data-do="assets">${svg(ArrowLeft, 16)}我的地产</button>`
          : prop && canTradeTile(s, prop.owner, t.id) && myTradeTurn(s)
            ? `<button class="blue wide" data-do="trade" data-id="${prop.owner}" data-deed="${t.id}">向 ${label(s, prop.owner)} 求购此地</button>`
            : ''
      }
    `,
    }
  }

  function profile(s: GameState, id: number) {
    const p = player(s, id)
    const owned = tiles.filter((t) => s.properties[t.id]?.owner === id)
    const mine = id === s.me
    return {
      title: mine ? '我的地产' : '玩家资产',
      body: `
      <div class="portfolio">${img(icons.players[id])}<div><b>${safe(p.name)}</b><small>${p.out ? '已破产' : p.stranded ? '搁浅礁石 · ' + p.attempts + ' 次脱困失败' : tiles[p.position].name} · 救援卡 ${p.cards}</small></div></div>
      <div class="numbers"><div>现金<b>${cash(p.cash)}</b></div><div>总资产<b>${cash(netWorth(s, p))}</b></div><div>地契<b>${owned.length} 张</b></div></div>
      ${stock(s)}
      <div class="holdings">${owned.map((t) => `<button data-do="tile" data-id="${t.id}">${tag(t)}<strong>${t.name}</strong><small>${deedState(s, t)}</small><b>${listing(s, t)}</b></button>`).join('')}</div>
      ${owned.length ? '<p class="note">点选地契查看租金与可用操作。</p>' : '<p class="note">还没有购入地产。抵达空地或参与拍卖即可获得地契。</p>'}
      ${!mine && myTradeTurn(s) && !p.out ? `<button class="blue wide" data-do="trade" data-id="${id}">与 ${safe(p.name)} 交易</button>` : ''}
      ${mine ? '<button class="secondary wide" data-do="ledger">查看全部地契</button>' : ''}
    `,
    }
  }
  function deck(index: number) {
    const active = index === -2 ? 'bottle' : 'chest'
    return {
      title: '海岛卡册',
      body: `
      <div class="deck-tabs">${(['bottle', 'chest'] as const).map((k) => `<button data-do="deck" data-id="${k === 'bottle' ? -2 : -3}" class="${active === k ? 'selected' : ''}">${img(icons[k])}${k === 'bottle' ? '漂流瓶' : '海岛宝箱'} · 16</button>`).join('')}</div>
      <div class="card-list">${CARDS.filter((c) => c.deck === active)
        .map((c) => `<article><b>${c.title}</b><small>${c.id}</small><p>${c.text}</p></article>`)
        .join('')}</div>
    `,
    }
  }
  function offerFields(s: GameState, p: Player, side: 'give' | 'take', requested?: number) {
    const options = tiles.filter((t) => canTradeTile(s, p.id, t.id))
    return `<section class="offer-fields"><b>${side === 'give' ? '我方付出' : '我方获得'}</b>
      <label>金币<input type="number" inputmode="numeric" min="0" max="${p.cash}" step="1" placeholder="0" id="${side}-cash"></label>
      <small>最多 ${format(p.cash)} 金币</small>
      ${p.cards ? `<label>救援卡<input type="number" min="0" max="${p.cards}" placeholder="0" inputmode="numeric" id="${side}-cards"></label><small>持有 ${p.cards} 张</small>` : ''}
      ${options.length ? options.map((t) => `<label><input name="${side}" type="checkbox" value="${t.id}" ${t.id === requested ? 'checked' : ''}>${tag(t)}${t.name}${s.properties[t.id].mortgaged ? '（押）' : ''}</label>`).join('') : '<small>无可交易地契</small>'}
    </section>`
  }
  function trade(s: GameState, to: number, requested?: number) {
    const others = s.players.filter((p) => p.id !== s.me && !p.out)
    const p = others.find((p) => p.id === to) ?? others[0]
    if (!myTradeTurn(s) || !p)
      return {
        title: '岛主交易',
        body: '<p class="explain">可在自己掷骰前或筹款时，用金币、地契和顺风救援卡与其他岛主交易。</p>',
      }
    return {
      title: '岛主交易',
      body: `
      <div class="trade-players">${others.map((q) => `<button data-do="trade" data-id="${q.id}" class="${p.id === q.id ? 'selected' : ''}">${img(icons.players[q.id])}<b>${safe(q.name)}</b></button>`).join('')}</div>
      <div class="negotiation">${offerFields(s, player(s), 'give')}${offerFields(s, p, 'take', requested)}</div>
      <div class="trade-receipt">
        <div id="trade-receive" aria-live="polite"></div>
        <label class="checkbox" hidden><input type="checkbox" id="confirm-gift">确认单向赠送，我不会获得任何资产</label>
      </div>
      <p class="note">${s.mode === 'build40' ? '有建筑的地块' : '有建筑的色组'}暂不可交易。接收抵押地需支付抵押金 10% 的利息。</p>
      <button class="primary wide" data-do="propose" data-id="${p.id}">${svg(ArrowRightLeft, 18)}发送交易方案 ${timer(s)}</button>
    `,
    }
  }
  function reoffer(s: GameState, tr: Trade) {
    const limit = offerLimit(s, tr)
    const last = tr.give.cash
    const interest = transferInterest(s, tr.take.tiles)
    const extra = describeBundle({ ...tr.give, cash: 0 })
    const receive = describeBundle({ ...tr.take, tiles: [] })
    const details = `
      <div class="reoffer-details">
        <div>${img(icons.players[tr.to])}向 ${label(s, tr.to)} 求购</div>
        <strong>${tr.take.tiles.map(id => `<span>${tag(tiles[id])}${tiles[id].name}${s.properties[id].mortgaged ? '（已抵押）' : ''}</span>`).join('')}</strong>
        ${receive ? `<p>另获得 ${receive}</p>` : ''}
        ${extra ? `<p>另付出 ${extra}</p>` : ''}
        ${interest ? `<p>另付抵押利息 ${interest} 金币</p>` : ''}
      </div>
      <div class="reoffer-last">上次报价 <b>${cash(last)} 金币</b></div>`
    return {
      title: '交易未达成',
      body: details + (limit <= last
        ? `<p class="note">可用金币不足，无法继续加价。</p><button class="secondary wide" data-do="close">放弃求购</button>`
        : `<label class="reoffer-value">本次报价
             <input type="number" id="reoffer-cash" min="${last + 1}" max="${limit}" required step="1"
               value="${Math.min(last + 50, limit)}" inputmode="numeric" aria-describedby="reoffer-hint">
             金币
           </label>
           <div class="reoffer-options" role="group" aria-label="在上次报价基础上加价">
             ${[10, 50, 100].map(n => `<button data-do="raise-by" value="${last + n}" ${last + n > limit ? 'disabled' : ''}>+${n}</button>`).join('')}
             <button data-do="custom-raise">自定义</button>
           </div>
           <p id="reoffer-hint" aria-live="polite"></p>
           <div class="row reoffer-actions">
             <button class="secondary" data-do="close">放弃求购</button>
             <button class="primary" data-do="resubmit">重新报价 ${timer(s)}</button>
           </div>`),
    }
  }
  function offer(s: GameState) {
    const tr = s.trade!
    const bundle = (b: Bundle) => {
      const lines = b.tiles.map(
        (id) => tag(tiles[id]) + tiles[id].name + (s.properties[id].mortgaged ? '（已抵押）' : ''),
      )
      if (b.cash) lines.unshift(cash(b.cash) + ' 金币')
      if (b.cards) lines.push(b.cards + ' 张顺风救援卡')
      return lines.length ? lines.map((x) => '<span>' + x + '</span>').join('') : '无'
    }
    const incoming = s.me === tr.to
    const interest = transferInterest(s, incoming ? tr.give.tiles : tr.take.tiles)
    return {
      title: incoming ? '收到交易方案' : '交易方案',
      body: `
      ${[tr.from, tr.to].map((i, index) => `<div class="offer-summary"><b>${img(icons.players[i])}${i === s.me ? '你' : label(s, i)} 付出</b>${bundle(index ? tr.take : tr.give)}</div>`).join('')}
      ${incoming && isGift(tr.take, tr.give) ? '<p class="note">接受后你将单向赠送资产，不会获得任何回报。</p>' : ''}
      ${interest ? '<p class="note">接收抵押地需另付利息 ' + interest + ' 金币</p>' : ''}
      ${incoming ? `<div class="row"><button class="secondary" data-do="decline">拒绝</button><button class="primary" data-do="accept">接受 ${timer(s)}</button></div>` : tr.from === s.me ? '<button class="secondary wide" data-do="cancel">撤回交易</button>' : ''}`,
    }
  }
  function panels(s: GameState, which: string, id: number, requested?: number): { title: string; body: string } | undefined {
    switch (which) {
      case 'rules':
        return { title: s.mode === 'build40' ? '单地版规则' : '珊瑚岛规则', body: renderRules(s.mode === 'build40') }
      case 'tile':
        return id < 0 ? deck(id) : deed(s, tiles[id])
      case 'deck':
        return deck(id)
      case 'assets':
        return profile(s, s.me)
      case 'profile':
        return profile(s, id)
      case 'ledger':
        return {
          title: '全部地契',
          body:
            stock(s) +
            '<div class="holdings">' +
            tiles
              .filter((t) => t.price)
              .map(
                (t) =>
                  `<button data-do="tile" data-id="${t.id}">${tag(t)}<strong>${t.name}</strong><small>${s.properties[t.id] ? label(s, s.properties[t.id].owner) : kind(t)}</small><b>${listing(s, t)}</b></button>`,
              )
              .join('') +
            '</div>',
        }
      case 'trade':
        return trade(s, id, requested)
      case 'offer':
        if (s.trade) return offer(s)
        break
      case 'liquidation': {
        const single = s.mode === 'build40'
        const amount = developmentGroup(s, tiles[id]).reduce(
          (n, t) => n + ((s.properties[t.id]?.level || 0) * t.build!) / 2,
          0,
        )
        return {
          title: single ? '出售此地全部建筑？' : '出售整组建筑？',
          body: `<p class="explain">拆除【${single ? tiles[id].name : kind(tiles[id])}】全部建筑，收回 ${amount} 金币。地契归属不变。</p><div class="row"><button class="secondary" data-do="tile" data-id="${id}">返回</button><button class="primary" data-do="liquidate" data-id="${id}">确定出售</button></div>`,
        }
      }
      case 'rides':
        return {
          title: '选择海岛棋子',
          body: `<div class="rides">${rideNames.map((name, i) => `<button class="${(player(s).ride ?? s.me) === i ? 'selected' : ''}" data-do="ride" data-id="${i}">${img(icons.rides[i])}${name}</button>`).join('')}</div>`,
        }
      case 'payoff':
        if (s.debt) {
          const broke = liquidationValue(s, s.me) < s.debt.amount
          return {
            title: broke ? '确认破产？' : '自动筹款？',
            body: `<p class="explain">${broke ? '全部资产变现后仍不足以支付。确认后本局出局，或返回尝试交易筹款。' : '系统会优先抵押空地，再视需要出售建筑，筹够费用后自动结算。'}</p>
        <div class="row"><button class="secondary" data-do="close">返回</button><button class="primary" data-do="${broke ? 'bankrupt' : 'settle'}">${broke ? '确认破产' : '确认筹款'}</button></div>`,
          }
        }
    }
  }
  function controls(s: GameState) {
    const me = player(s),
      mine = currentActor(s) === s.me
    const p = player(s, s.turn)
    const status = (copy: string, action = '', btn = '') =>
      `<div class="status glass">${img(icons.players[currentActor(s)])}<b>${copy}</b>${action ? '<button class="primary" data-do="' + action + '">' + btn + '</button>' : ''}</div>`
    switch (s.phase) {
      case 'roll': {
        if (!mine)
          return status(
            label(s, s.turn) + (p.stranded ? ' 正在尝试脱困' : s.doubles ? ' 豹子加掷' : ' 的回合'),
          )
        if (me.stranded)
          return `<div class="choice paper special-choice"><div class="deal">${svg(LifeBuoy, 30)}搁浅 · 第 ${me.attempts + 1} 次</div><div class="buy-buttons">${me.cards ? '<button class="blue" data-do="rescue">救援卡</button>' : ''}<button class="secondary" data-do="pay" ${me.cash < 50 ? 'disabled' : ''}>支付 ${cash(50)}</button><button class="primary" data-do="roll">掷豹子 ${timer(s)}</button></div></div>`
        return `<button id="roll" class="roll" data-do="roll" title="掷双骰（空格键）">${img(icons.dual)}<b>${s.doubles ? '再掷一次' : '掷骰子'}</b>${timer(s)}</button>`
      }
      case 'choice': {
        const { tile, price, upgrade } = s.choice!
        const t = tiles[tile]
        if (!mine) return status(label(s, s.turn) + (upgrade ? ' 正在考虑升级' : ' 正在考虑购买') + t.name)
        const level = upgrade ? s.properties[tile].level + 1 : 0
        const verb = !upgrade ? '购买' : level === 5 ? '建度假村' : '建别墅'
        let income = t.kind === 'hub' ? '基础船票 ' + cash(25) : '基础租金为点数 × 4'
        if (t.rents) {
          const rent = landRent(s, t, s.me, level)
          const bonus = rent > t.rents[level] ? '同色 ×2 · ' : ''
          income = bonus + (upgrade ? '租金 ' + format(coralRent(s, t)) + ' → ' : '租金 ') + cash(rent)
        }
        return `<div class="choice paper"><button class="deal${upgrade ? ' upgrade' : ''}" data-do="tile" data-id="${t.id}">${img(t.kind === 'land' ? icons.house : icons.rides[t.kind === 'hub' ? 0 : 5])}<div><strong>${t.name}</strong><span>${income}</span></div></button>
        <div class="buy-buttons"><button class="secondary" data-do="pass">${upgrade ? '暂不升级' : '公开拍卖'}</button>${me.cash < price ? '<button class="blue" data-do="assets">筹款 ' + timer(s) + '</button>' : '<button class="primary" data-do="buy">' + verb + ' ' + cash(price) + timer(s) + '</button>'}</div></div>`
      }
      case 'auction': {
        const a = s.auction!,
          t = tiles[a.tile]
        const suggest = Math.min(me.cash, a.bid + 10)
        return `<div class="choice paper bid"><button class="deal" data-do="tile" data-id="${t.id}">${svg(Gavel, 24)}<div><strong>${t.name} · 拍卖</strong><span>${a.bidder === null ? '原价 ' + cash(t.price!) : label(s, a.bidder) + ' 领先 ' + cash(a.bid)}</span></div></button>
        ${mine ? `<div class="buy-buttons"><button class="secondary" data-do="pass">退出竞拍</button>${a.bid < me.cash ? `<input type="number" id="bid-value" aria-label="出价金额" min="${a.bid + 1}" max="${me.cash}" value="${suggest}" inputmode="numeric"><button class="primary" data-do="bid">出价 ${timer(s)}</button>` : '<button class="blue" data-do="assets">筹款 ' + timer(s) + '</button>'}</div>` : '<strong>' + label(s, a.actor) + ' 正在出价…</strong>'}</div>`
      }
      case 'card':
        return mine
          ? `<button class="primary continue" data-do="continue">继续 ${timer(s)}</button>`
          : status(label(s, s.turn) + ' 翻开了' + (s.card?.deck === 'bottle' ? '漂流瓶' : '海岛宝箱'))
      case 'debt': {
        const d = s.debt!
        if (!mine) return status(label(s, d.player) + ' 正在筹款')
        return `<div class="choice paper debt"><div class="deal"><div><b>${safe(d.reason)} · 待付 ${format(d.amount)}</b><span>还差 ${cash(d.amount - me.cash)} ${timer(s)}</span></div></div>
        <div class="buy-buttons"><button class="secondary" data-do="payoff">${liquidationValue(s, s.me) < d.amount ? '破产' : '自动筹款'}</button><button class="blue" data-do="trade">交易</button><button class="primary" data-do="assets">管理地产</button></div></div>`
      }
      case 'trade':
        return status(label(s, s.trade!.from) + ' 向 ' + label(s, s.trade!.to) + ' 发起交易', 'offer', '查看')
      case 'moving': {
        const move = s.move!
        if (!move.rollMs) return status(label(s, p.id) + ' 前往' + tiles[move.to!].name)
        return status(
          label(s, p.id) +
            ' 掷出 ' +
            s.dice.join(' + ') +
            ' = ' +
            s.die +
            ' 点' +
            (s.dice[0] === s.dice[1] ? ' · 豹子' : ''),
        )
      }
      case 'over':
        return '<button class="primary" data-do="over">' + svg(Trophy) + '查看结果</button>'
      case 'result':
        return status(safe(s.logs[0]?.text ?? ''))
      default:
        return ''
    }
  }
  return { panels, controls, reoffer }
}

export function landInfo(s: GameState, id: number) {
  const tiles = tilesFor(s.mode)
  const tile = tiles[id]
  const light = s.mode === 28
  const group = districtLands(tiles, id)
  // The first row of the 40-space board runs right to left.
  if (!light && id < 10) group.reverse()
  const prop = s.properties[id]
  const status = prop ? (light ? prop.level + ' 级' : deedState(s, tile)) : '待售'
  const tint = light ? DISTRICTS[tile.district!] : color(tile)
  return `
    <button class="land-dismiss" data-do="unselect" aria-label="关闭同色定位">${svg(X, 19)}</button>
    <div class="land-caption"><i style="background:${tint}"></i>${light ? '海岛地产' : kind(tile)}　·　${id} 号地契</div>
    <div class="land-title"><strong>${tile.name}</strong><span>${status}</span></div>
    ${prop ? `<div class="land-owner">业主　${label(s, prop.owner)}</div>` : ''}
    <div class="land-stats">
      <div>地价<b>${tile.price}</b></div>
      <div>${light ? '1 级租金' : '基础租金'}<b>${light ? rent(tile, 1) : tile.rents![0]}</b></div>
      <div>${light ? '升级费用' : '造价'}<b>${light ? upgradePrice(tile) : tile.build}</b></div>
    </div>
    <div class="land-count">同色地产<small>共 ${group.length} 块</small></div>
    <div class="land-group" aria-label="同色地产">${group.map((t) =>
      `<button data-do="locate" data-id="${t.id}" aria-pressed="${t.id === id}"><small>${t.id} 号</small>${t.name}</button>`
    ).join('')}</div>
    <button class="land-more" data-do="tile" data-id="${id}">查看完整地契${svg(ChevronRight, 17)}</button>`
}
