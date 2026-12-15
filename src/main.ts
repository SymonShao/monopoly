import './style.css'
import { io, type Socket } from 'socket.io-client'
import {
  createElement,
  type IconNode,
  Sun,
  UsersRound,
  Volume2,
  VolumeX,
  Settings,
  BookOpen,
  ScrollText,
  Scan,
  Box,
  Grid2X2,
  X,
  Bot,
  Clock3,
  Copy,
  Link2,
  House,
  ArrowRight,
  RotateCcw,
  Trophy,
  HandCoins,
  LogOut,
  CircleHelp,
  Crown,
} from 'lucide'
import {
  COLORS,
  DISTRICTS,
  MAX_ROUNDS,
  TILES,
  netWorth,
  rent,
  upgradePrice,
  type GameState,
  type Action,
  type ServerEvents,
  type ClientEvents,
} from '../shared/game'
import { createWorld } from './world'
import { hasSound, jingle, toggleSound, unlock } from './audio'

const $ = (id: string) => document.getElementById(id)!
const html = (id: string, text: string) => {
  const e = $(id)
  if (e.innerHTML !== text) e.innerHTML = text
}
const svg = (node: IconNode, size = 22) =>
  createElement(node, { width: size, height: size, 'stroke-width': 2.45, 'aria-hidden': 'true' }).outerHTML
const img = (url: string, style = '') =>
  '<img class="' + style + '" src="' + url + '" alt="" draggable="false">'
const safe = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const format = (value: number) => value.toLocaleString('en-US')
const dialog = $('dialog') as HTMLDialogElement
const canvas = $('scene') as HTMLCanvasElement
if (!canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' })) {
  $('splash').innerHTML = '<strong>海岛大亨</strong>请开启浏览器图形加速并使用支持 WebGL 2 的浏览器。'
  throw new Error('WebGL 2 unavailable')
}
const world = createWorld(
  canvas,
  (tile) => open('tile', tile),
  () => jingle('step'),
)
const icons = world.icons
const money = (v: number) => img(icons.coin, 'coin') + format(v)
const socket: Socket<ServerEvents, ClientEvents> = io({ autoConnect: false })
let state: GameState
let lastSync = 0
let nickname = localStorage.getItem('island:name') ?? ''
let waitingResume = false
let panel = '',
  target = -1,
  fillBots = true
const invited = new URLSearchParams(location.search).get('room')
let invite = invited && /^\d{6}$/.test(invited) ? invited : ''
const nameOf = (id: number) => safe(state.players.find((p) => p.id === id)?.name || '玩家')
const self = () => state.players.find((p) => p.id === state.me)!
const ownTurn = () => state.me === state.turn
const host = () => state.me === state.host
const canAct = () => ownTurn() && state.phase === 'roll'
const canBuy = () => ownTurn() && state.phase === 'choice'
const inviteBase = new URL(location.pathname, location.origin)
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  fetch('/api/invite-host')
    .then((r) => r.json())
    .then(({ host }) => {
      if (host) inviteBase.hostname = host
    })
    .catch(() => {}) // Keep this origin when no local address is available.
}
const roomLink = () => inviteBase.href + '?room=' + state.code
const roomInfo = (lobby: boolean) =>
  '<div class="share"><span>房间号</span><b>' +
  state.code +
  '</b><button data-do="code" aria-label="复制房间号">' +
  svg(Copy, 18) +
  '</button>' +
  (lobby ? '<button data-do="link">' + svg(Link2, 17) + '邀请好友</button>' : '') +
  '</div>'
const closeButton = '<button class="close" data-do="close" aria-label="关闭">' + svg(X, 21) + '</button>'
const botBadge = '<span class="bot" title="电脑玩家">' + svg(Bot, 15) + '</span>'
const timeTag = () =>
  state.deadline && ownTurn() ? '<small class="timer">' + svg(Clock3, 15) + '<i></i></small>' : ''
let toastTimer = 0
function toast(message: string) {
  clearTimeout(toastTimer)
  const box = $('toast')
  box.textContent = message
  box.hidden = false
  if (dialog.open) dialog.append(box)
  else $('game').append(box)
  toastTimer = window.setTimeout(() => {
    box.hidden = true
  }, 2350)
}
function send(action: Action) {
  if (!socket.connected) return toast('网络连接中，请稍候')
  socket.emit('action', action)
}
socket.on('connect', () => {
  $('connection').hidden = true
  const raw = sessionStorage.getItem('island:seat')
  if (raw) {
    const { code, token } = JSON.parse(raw)
    waitingResume = true
    send({ type: 'resume', code, token })
  } else send({ type: 'solo', name: nickname })
})
socket.on('disconnect', () => {
  $('connection').hidden = false
})
socket.on('connect_error', () => {
  $('connection').hidden = false
  if (!state)
    $('splash').innerHTML = '<strong>海岛大亨</strong><div class="loading"></div>正在重新连接游戏服务器…'
})
socket.on('notice', (message) => {
  if (waitingResume) {
    waitingResume = false
    sessionStorage.removeItem('island:seat')
    send({ type: 'solo', name: nickname })
  }
  toast(message)
})
socket.on('left', () => {
  sessionStorage.removeItem('island:seat')
  send({ type: 'solo', name: nickname })
})
socket.on('state', (s) => {
  const prev = state
  state = s
  waitingResume = false
  lastSync = performance.now()
  sessionStorage.setItem('island:seat', JSON.stringify({ code: s.code, token: s.token }))
  world.sync(s)
  $('splash')?.remove()
  const changedRoom = prev?.code !== s.code
  const changedPhase = prev?.phase !== s.phase
  if (changedRoom) fillBots = true
  if (changedPhase || changedRoom) {
    if (canAct()) jingle('turn')
    else if (s.phase === 'moving') jingle('roll')
    else if (s.phase === 'over') jingle('end')
    else if (s.phase === 'result') {
      const before = prev?.players.find((p) => p.id === s.turn)?.cash
      const after = s.players.find((p) => p.id === s.turn)?.cash
      if (before !== undefined && after !== undefined && before !== after)
        jingle(after < before && !prev.choice ? 'loss' : 'cash')
    }
  }
  render()
  if (s.phase === 'lobby') open('lobby')
  else if (s.phase === 'over' && (changedPhase || changedRoom || panel === 'over')) open('over')
  else if (changedRoom || prev?.phase === 'lobby' || prev?.phase === 'over' || (changedPhase && canBuy()))
    close()
  else if (['log', 'profile', 'tile', 'room'].includes(panel)) open(panel, target)
  if (invite) {
    const code = invite
    invite = ''
    history.replaceState({}, '', location.pathname)
    if (code !== s.code) {
      open('join')
      ;($('code') as HTMLInputElement).value = code
    }
  }
})
function render() {
  const s = state
  html(
    'round',
    svg(Sun, 22) + '<span>第 <strong>' + s.round + '</strong><i>/</i>' + MAX_ROUNDS + ' 回合</span>',
  )
  html('play', svg(UsersRound, 21) + (s.solo ? '联机对战' : '房间 ' + s.code))
  html(
    'roster',
    s.players
      .map((p) => {
        const count = Object.values(s.properties).filter((prop) => prop.owner === p.id).length
        const active = s.turn === p.id && s.phase !== 'lobby'
        return (
          '<button data-player="' +
          p.id +
          '" class="player ' +
          (active ? 'active ' : '') +
          (p.out ? 'out' : '') +
          '" style="--color:' +
          COLORS[p.id] +
          '">' +
          '<div class="face">' +
          img(icons.players[p.id]) +
          '</div>' +
          '<div class="details"><div class="person"><b>' +
          safe(p.name) +
          '</b>' +
          (p.id === s.me
            ? '<span class="you">我</span>'
            : p.bot
              ? botBadge
              : !p.online
                ? '<small>离线</small>'
                : '') +
          '</div>' +
          '<div class="balance">' +
          (p.out ? '已破产' : money(p.cash)) +
          '</div></div>' +
          '<span class="owns" title="地产数量">' +
          img(icons.house) +
          count +
          '</span></button>'
        )
      })
      .join(''),
  )
  let content = ''
  if (canAct())
    content =
      '<button id="roll" class="roll" data-do="roll" title="掷骰子（空格键）">' +
      img(icons.die) +
      '<b>掷骰子</b>' +
      timeTag() +
      '</button>'
  else if (s.phase === 'choice' && canBuy()) {
    const choice = s.choice!,
      tile = TILES[choice.tile],
      level = (s.properties[choice.tile]?.level || 0) + 1
    content =
      '<div class="choice paper"><div class="deal">' +
      img(icons.house) +
      '<div><strong>' +
      tile.name +
      ' · ' +
      level +
      ' 级</strong><span>每次租金 ' +
      money(rent(tile, level)) +
      '</span></div></div>' +
      '<div class="buy-buttons"><button class="secondary" data-do="pass">跳过</button><button class="primary" data-do="buy">' +
      (choice.upgrade ? '升级' : '购买') +
      money(choice.price) +
      timeTag() +
      '</button></div></div>'
  } else if (s.phase === 'over')
    content = '<button class="primary" data-do="over">' + svg(Trophy) + '查看结果</button>'
  else if (s.phase !== 'lobby') {
    const label =
      s.phase === 'result'
        ? safe(s.logs[0]?.text || '')
        : s.phase === 'moving'
          ? nameOf(s.turn) + ' 掷出 ' + s.die + ' 点'
          : nameOf(s.turn) + (s.phase === 'choice' ? ' 正在考虑购买…' : ' 的回合')
    content = '<div class="status glass">' + img(icons.players[s.turn]) + '<b>' + label + '</b></div>'
  }
  if (s.phase === 'moving' && s.move && s.now - s.move.at < 820) {
    const rollId = s.move.id
    const pending =
      '<div class="status glass">' +
      img(icons.players[s.turn]) +
      '<b>' +
      nameOf(s.turn) +
      ' 正在掷骰…</b></div>'
    html('controls', pending)
    window.setTimeout(
      () => {
        if (state.phase === 'moving' && state.move?.id === rollId && state.code === s.code)
          html('controls', content)
      },
      820 - (s.now - s.move.at),
    )
  } else html('controls', content)
  updateTimer()
}
function updateTimer() {
  if (!state?.deadline) return
  const seconds = Math.max(0, Math.ceil((state.deadline - state.now - performance.now() + lastSync) / 1000))
  document.querySelectorAll<HTMLElement>('.timer i').forEach((el) => {
    el.textContent = seconds + 's'
  })
}
setInterval(updateTimer, 250)
function close() {
  if (dialog.open) dialog.close()
  panel = ''
}
function open(which: string, id = -1) {
  if (!state) return
  const s = state
  const same = panel === which
  panel = which
  target = id
  let title = '',
    body = '',
    canClose = true
  switch (which) {
    case 'join':
      title = '联机对战'
      body =
        '<div class="intro">' +
        icons.full.map((url) => img(url)).join('') +
        '</div>' +
        '<label>你的昵称<input id="nickname" type="text" autocomplete="nickname" maxlength="12" value="' +
        safe(nickname) +
        '" placeholder="留空使用角色默认昵称"></label>' +
        '<button class="primary wide" data-do="create">' +
        svg(UsersRound) +
        '创建房间</button>' +
        '<div class="separate">或加入好友房间</div>' +
        '<div class="row"><input id="code" placeholder="6 位房间号" inputmode="numeric" maxlength="6" autocomplete="off"><button class="blue" data-do="join">加入' +
        svg(ArrowRight, 18) +
        '</button></div>' +
        '<p class="note">支持 2–4 人在线对战' +
        (s.round > 1 || s.die ? '，进入新房间将退出当前对局。' : '，空位可由电脑玩家补齐。') +
        '</p>'
      break
    case 'room':
    case 'lobby': {
      const lobby = which === 'lobby'
      canClose = !lobby
      title = lobby ? '等待玩家加入' : '联机房间'
      body =
        roomInfo(lobby) +
        '<div class="seats">' +
        [0, 1, 2, 3]
          .map((i) => {
            const p = s.players.find((p) => p.id === i)
            return (
              '<div class="seat">' +
              (p
                ? img(icons.full[i]) +
                  '<b>' +
                  safe(p.name) +
                  '</b><small>' +
                  (p.bot
                    ? '电脑玩家'
                    : !p.online
                      ? '已掉线'
                      : p.id === s.host
                        ? '房主'
                        : p.id === s.me
                          ? '你'
                          : '在线') +
                  '</small>'
                : '<span>+</span><small>等待加入</small>') +
              '</div>'
            )
          })
          .join('') +
        '</div>'
      if (lobby && host()) {
        if (s.players.length < 4)
          body +=
            '<label class="checkbox"><input type="checkbox" id="fill" ' +
            (fillBots ? 'checked' : '') +
            '>用电脑玩家补齐 4 人</label>'
        body += '<button class="primary wide" data-do="start">开始游戏</button>'
      } else if (lobby) body += '<p class="note">等待房主开始游戏…</p>'
      else body += '<p class="note">对局进行中，如需更换玩家请新建房间。</p>'
      body +=
        '<button class="plain" data-do="' +
        (lobby ? 'leave' : 'confirm') +
        '">' +
        svg(LogOut, 17) +
        '退出房间</button>'
      break
    }
    case 'log':
      title = '对局记录'
      body =
        '<div class="log">' +
        s.logs
          .map((l) => '<div><i style="background:' + COLORS[l.player] + '"></i>' + safe(l.text) + '</div>')
          .join('') +
        '</div>'
      break
    case 'profile': {
      const p = s.players.find((p) => p.id === id)!
      title = '玩家资产'
      const lands = Object.entries(s.properties).filter(([, value]) => value.owner === id)
      body =
        '<div class="profile">' +
        img(icons.full[p.id]) +
        '<div><strong>' +
        safe(p.name) +
        '</strong><span>总资产 ' +
        money(netWorth(s, p)) +
        '</span></div></div>' +
        '<div class="stat"><div>现金 <b>' +
        money(p.cash) +
        '</b></div><div>地产 <b>' +
        lands.length +
        ' 处</b></div></div>' +
        (lands.length
          ? '<div class="log">' +
            lands
              .map(([key, v]) => {
                const tile = TILES[Number(key)]
                return (
                  '<div><i style="background:' +
                  DISTRICTS[tile.district!] +
                  '"></i>' +
                  tile.name +
                  '　' +
                  v.level +
                  ' 级<span>租金 ' +
                  money(rent(tile, v.level)) +
                  '</span></div>'
                )
              })
              .join('') +
            '</div>'
          : '<p class="note">还没有购入地产</p>')
      break
    }
    case 'tile': {
      const tile = TILES[id],
        prop = s.properties[id]
      title = tile.name
      if (tile.kind === 'land') {
        body =
          '<div class="tile-intro" style="--color:' +
          DISTRICTS[tile.district!] +
          '">' +
          img(icons.house) +
          '<b>' +
          (prop ? nameOf(prop.owner) + ' · ' + prop.level + ' 级地产' : '可购买的地产') +
          '</b></div>' +
          '<div class="stat"><div>售价 <b>' +
          money(tile.price!) +
          '</b></div><div>升级费用 <b>' +
          money(upgradePrice(tile)) +
          '</b></div></div>' +
          '<div class="log">' +
          [1, 2, 3]
            .map((level) => '<div>' + level + ' 级租金<span>' + money(rent(tile, level)) + '</span></div>')
            .join('') +
          '</div>'
      } else {
        const info = {
          start: '每次经过或停在起点，获得 800 金币。',
          chance: '抽取一次随机奇遇，可能得到奖励，也可能需要支出金币。',
          tax: '缴纳 300 金币的海岛税。',
          harbor: '在渔港出售渔获，获得 400 金币。',
          market: '每拥有一处地产就获得 150 金币，最少 150 金币。',
          park: '在乐园中奖，获得 300 金币。',
          bonus: '打开宝箱，获得 500 金币。',
        }
        body = '<p class="explain">' + info[tile.kind] + '</p>'
      }
      break
    }
    case 'settings':
      title = '游戏设置'
      body =
        '<label>我的昵称<div class="row"><input maxlength="12" id="nickname" value="' +
        safe(self().name) +
        '"><button class="blue" data-do="save">保存</button></div></label>' +
        '<div class="options"><button data-do="audio">' +
        svg(hasSound() ? Volume2 : VolumeX) +
        '游戏音效 <span>' +
        (hasSound() ? '已开启' : '已关闭') +
        '</span></button>' +
        '<button data-do="shading">' +
        svg(Sun) +
        '精细光影 <span>' +
        (world.shading() ? '已开启' : '已关闭') +
        '</span></button>' +
        '<button data-do="rules">' +
        svg(CircleHelp) +
        '游戏规则</button>' +
        '<button data-do="confirm">' +
        svg(s.solo ? RotateCcw : LogOut) +
        (s.solo ? '重新开局' : '退出房间') +
        '</button></div>'
      break
    case 'confirm':
      title = s.solo ? '重新开局？' : '退出房间？'
      body =
        '<p class="explain">' +
        (s.solo ? '本局进度将清空，重新开始人机对战。' : '退出后将返回人机对战，本局角色交由电脑接管。') +
        '</p><div class="row"><button class="secondary" data-do="close">取消</button><button class="primary" data-do="leave">确定</button></div>'
      break
    case 'rules':
      title = '游戏规则'
      body =
        '<div class="rules">' +
        [
          [
            Trophy,
            '成为海岛大亨',
            '每人拥有 5,000 金币。20 回合后，现金与地产投入之和最高者获胜。也可通过成为最后一位未破产的玩家获胜。',
          ],
          [
            ArrowRight,
            '掷骰前进',
            '轮流掷骰，按点数前进。经过起点获得 800 金币。联机时 45 秒未操作将自动掷骰，购买倒计时为 20 秒。',
          ],
          [
            House,
            '购买与升级',
            '到达空地可以购买。再次到达可花原价的一半升级，最高 3 级。其他玩家到访会支付地价 × 等级 ÷ 2 的租金。',
          ],
          [
            HandCoins,
            '探索海岛',
            '宝箱、渔港、集市和乐园提供奖励，奇遇有赚有赔。金币不足以支付费用时破产，地产重新开放。',
          ],
          [
            Box,
            '观察棋盘',
            '点击棋格查看详情，点击头像查看资产。拖动旋转，滚轮或双指缩放。按空格键也能掷骰子。',
          ],
        ]
          .map(
            ([icon, head, text]) =>
              '<section>' +
              svg(icon as IconNode, 21) +
              '<div><b>' +
              head +
              '</b><p>' +
              text +
              '</p></div></section>',
          )
          .join('') +
        '</div>'
      break
    case 'over':
      title = '本局结算'
      body =
        '<div class="winner">' +
        svg(Crown, 30) +
        img(icons.full[s.winner!]) +
        '<b>' +
        nameOf(s.winner!) +
        ' 获胜！</b></div>' +
        '<div class="log">' +
        [...s.players]
          .sort(
            (a, b) =>
              Number(b.id === s.winner) - Number(a.id === s.winner) ||
              Number(a.out) - Number(b.out) ||
              netWorth(s, b) - netWorth(s, a),
          )
          .map(
            (p, i) =>
              '<div>' +
              (i + 1) +
              '　' +
              safe(p.name) +
              '<span>' +
              (p.out ? '已破产' : money(netWorth(s, p))) +
              '</span></div>',
          )
          .join('') +
        '</div>' +
        (host()
          ? '<button class="primary wide" data-do="restart">再来一局</button>'
          : '<p class="note">等待房主开启下一局</p>') +
        (s.solo ? '' : '<button class="plain" data-do="leave">退出房间</button>')
      break
    default:
      return
  }
  if (dialog.contains($('toast'))) $('game').append($('toast'))
  const scroll = same ? dialog.querySelector('.log')?.scrollTop : 0
  dialog.innerHTML = (canClose ? closeButton : '') + '<h2>' + title + '</h2>' + body
  dialog.setAttribute('aria-label', title)
  if (!dialog.open) dialog.showModal()
  if (scroll && dialog.querySelector('.log')) dialog.querySelector('.log')!.scrollTop = scroll
}
function soundButton() {
  html('sound', svg(hasSound() ? Volume2 : VolumeX))
  $('sound').title = hasSound() ? '关闭音效' : '开启音效'
  $('sound').setAttribute('aria-label', $('sound').title)
}
function readName() {
  nickname = ($('nickname') as HTMLInputElement).value.trim()
  localStorage.setItem('island:name', nickname)
  return nickname
}
async function copy(value: string, what: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast(what + '已复制')
  } catch {
    const field = document.createElement('textarea')
    dialog.querySelector('.manual')?.remove()
    field.value = value
    dialog.append(field)
    field.select()
    if (document.execCommand('copy')) toast(what + '已复制')
    else {
      field.readOnly = true
      field.className = 'manual'
      return toast('请长按或选中下方内容复制')
    }
    field.remove()
  }
}
dialog.oncancel = (e) => {
  e.preventDefault()
  if (panel !== 'lobby') close()
}
dialog.onclick = (e) => {
  const r = dialog.getBoundingClientRect()
  if (
    panel !== 'lobby' &&
    e.target === dialog &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    close()
}
dialog.onchange = (e) => {
  if ((e.target as HTMLElement).id === 'fill') fillBots = ($('fill') as HTMLInputElement).checked
}
document.addEventListener('pointerdown', unlock)
document.addEventListener('keydown', (e) => {
  if (e.repeat || !state) return
  unlock()
  if (dialog.open) {
    if (e.key === 'Enter' && document.activeElement instanceof HTMLInputElement) {
      if (panel === 'join') dialog.querySelector<HTMLButtonElement>('[data-do="join"]')?.click()
      if (panel === 'settings') dialog.querySelector<HTMLButtonElement>('[data-do="save"]')?.click()
    }
  } else if (e.code === 'Space' && canAct()) {
    e.preventDefault()
    send({ type: 'roll' })
  }
})
document.addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest('button')
  if (!button || !state) return
  const act = button.dataset.do || button.id
  if (act !== 'sound' && act !== 'audio' && act !== 'roll') jingle('tap')
  if (button.dataset.player) return open('profile', Number(button.dataset.player))
  switch (act) {
    case 'close':
      return close()
    case 'angle':
      world.reset(!world.top())
      html('angle', svg(world.top() ? Box : Grid2X2))
      return
    case 'restore':
      world.reset()
      html('angle', svg(Grid2X2))
      return
    case 'history':
      return open('log')
    case 'help':
      return open('rules')
    case 'shading':
      world.toggleShading()
      return open('settings')
    case 'audio':
    case 'sound':
      toggleSound()
      soundButton()
      if (act === 'audio') open('settings')
      return
    case 'settings':
    case 'rules':
    case 'over':
    case 'confirm':
      return open(act)
    case 'play':
      return open(state.solo ? 'join' : 'room')
    case 'create':
      return send({ type: 'create', name: readName() })
    case 'join': {
      const code = ($('code') as HTMLInputElement).value.trim()
      if (!/^\d{6}$/.test(code)) return toast('请输入 6 位房间号')
      send({ type: 'join', code, name: readName() })
      return
    }
    case 'start':
      return send({ type: 'start', fill: fillBots })
    case 'roll':
    case 'buy':
    case 'pass':
    case 'restart':
    case 'leave':
      return send({ type: act })
    case 'save':
      send({ type: 'rename', name: readName() })
      close()
      return
    case 'code':
      return copy(state.code, '房间号')
    case 'link':
      return copy(roomLink(), '邀请链接')
  }
})
;($('mark') as HTMLImageElement).src = icons.mark
const favicon = document.createElement('link')
favicon.rel = 'icon'
favicon.href = icons.mark
document.head.append(favicon)
html('angle', svg(Grid2X2))
html('restore', svg(Scan, 24))
html('settings', svg(Settings, 22))
html('history', svg(ScrollText, 20) + '<span>对局记录</span>')
html('help', svg(BookOpen, 20) + '<span>游戏规则</span>')
soundButton()
socket.connect()
