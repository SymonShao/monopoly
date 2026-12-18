import './hall.css'
import {
  ArrowRight, Bot, Check, ChevronRight, Hash, LockKeyhole, MessageSquareText, Pencil, Plus, RefreshCw, UsersRound, Volume2, VolumeX, X,
} from 'lucide'
import { MODES, type HallRoom, type Mode } from '../shared/game'
import { modeName, modeOption, readMode } from './modes'
import { hasSound, jingle, toggleSound } from './audio'
import { img, safe, svg, type Icons } from './coralUI'

type HallActions = {
  refresh: () => void
  feedback: () => void
  create: (name: string, mode: Mode, hidden: boolean) => void
  join: (name: string, code: string) => void
  practice: (name: string, mode: Mode) => void
  resume: () => void
}

const $ = (id: string) => document.getElementById(id)!

export function createHall(icons: Icons, actions: HallActions) {
  const root = $('hall')
  const dialog = $('hall-dialog') as HTMLDialogElement
  let preferred: Mode = 40
  let canResume = false
  let connected = false
  ;($('hall-mark') as HTMLImageElement).src = icons.mark
  $('hall-card').innerHTML = `
    <div class="hall-title">
      ${img(icons.house)}
      <h2>游戏大厅</h2>
      <span id="hall-status"></span>
      <button id="hall-sound"></button>
    </div>
    <label class="hall-name">
      <b>昵称</b>
      <input id="hall-name" type="text" autocomplete="nickname" maxlength="12" placeholder="留空使用角色昵称">
      ${svg(Pencil, 17)}
    </label>
    <div class="hall-actions">
      <button class="primary" id="open-create">${svg(Plus)}创建房间</button>
      <button class="blue" id="open-join">${svg(Hash, 20)}房号加入</button>
    </div>
    <div class="hall-list-title">
      <h3>公开房间 <span id="room-count"></span></h3>
      <button id="refresh-rooms">${svg(RefreshCw, 15)}刷新</button>
    </div>
    <div id="room-list" aria-live="polite" aria-label="可加入的房间"></div>
    <div class="hall-footer">
      <button id="practice"></button>
      <button id="hall-feedback">${svg(MessageSquareText, 19)}意见反馈</button>
    </div>`
  const name = $('hall-name') as HTMLInputElement
  const list = $('room-list')
  const sound = $('hall-sound')
  function soundButton() {
    sound.innerHTML = svg(hasSound() ? Volume2 : VolumeX, 20)
    sound.title = hasSound() ? '关闭音效' : '开启音效'
    sound.setAttribute('aria-label', sound.title)
  }

  function show(nickname: string, mode: Mode, resume: boolean) {
    preferred = mode
    canResume = resume
    name.value = nickname
    $('practice').innerHTML =
      svg(Bot, 21) + (resume ? '继续人机对战' : '人机对战') + svg(ChevronRight, 17)
    root.hidden = false
    soundButton()
    connection(false)
  }

  function hide() {
    dialog.close()
    root.hidden = true
  }

  function connection(online: boolean) {
    connected = online
    root.classList.toggle('offline', !online)
    $('hall-status').textContent = online ? '2–4 人联机' : '连接中'
    if (!online) {
      $('room-count').textContent = ''
      list.innerHTML = '<div class="no-rooms">正在连接大厅…</div>'
    }
  }

  function rooms(items: HallRoom[]) {
    if (!connected) connection(true)
    $('room-count').textContent = String(items.length)
    if (!items.length) {
      list.innerHTML = `<div class="no-rooms">${img(icons.rides[0])}
        <b>暂无公开房间</b><span>创建房间，邀请好友一起玩吧</span></div>`
      return
    }
    const focused = document.activeElement instanceof HTMLButtonElement && document.activeElement.dataset.join
    list.innerHTML = items.map(({ host, code, count, mode }) => `
      <button class="hall-room" data-join="${code}" aria-label="加入 ${safe(host)} 的房间 ${code}，${modeName(mode)}，已有 ${count} 人">
        ${img(mode === 28 ? icons.die : icons.dual)}
        <span class="room-owner"><b>${safe(host)}的房间</b><small>${modeName(mode)} · #${code}</small></span>
        <span class="seat-count">${svg(UsersRound, 16)}${count}/4</span>
        <strong>加入</strong>
      </button>`).join('')
    if (focused) list.querySelector<HTMLButtonElement>(`[data-join="${focused}"]`)?.focus({ preventScroll: true })
  }

  function unavailable() {
    connection(false)
    list.innerHTML = '<div class="no-rooms"><b>房间列表暂时不可用</b><span>请点击刷新重试</span></div>'
  }

  function setup(kind: 'create' | 'join' | 'solo', code = '') {
    const join = kind === 'join'
    const host = kind === 'create'
    const title = join ? '房号加入' : host ? '创建房间' : '人机对战'
    const boardOptions = MODES.map((m) => `
      <label class="mode-option">
        <input type="radio" name="mode" value="${m}" ${preferred === m ? 'checked' : ''}>
        ${modeOption(m, icons)}${svg(Check, 19)}
      </label>`).join('')
    const warning = canResume ? '<p class="note">进入房间后，当前人机对局将结束。</p>' : ''
    dialog.setAttribute('aria-label', title)
    dialog.innerHTML = `
      <button type="button" class="close" aria-label="关闭">${svg(X, 21)}</button>
      <h2>${title}</h2>
      <form>
        ${join ? `
          <label>你的昵称<input id="invite-name" type="text" autocomplete="nickname" maxlength="12" value="${safe(name.value)}" placeholder="留空使用角色昵称"></label>
          <label>房间号<input id="code" type="text" placeholder="6 位房间号" pattern="[0-9]{6}" inputmode="numeric" maxlength="6" value="${code}" required autocomplete="off"></label>
        ` : `<fieldset><legend>选择棋盘</legend>${boardOptions}</fieldset>`}
        ${host ? `
          <label class="checkbox private-room"><input id="private" type="checkbox">${svg(LockKeyhole, 16)}仅限邀请</label>
          <p id="privacy-hint">公开显示在大厅，其他玩家可直接加入。</p>
        ` : ''}
        ${warning}
        <button type="submit" class="primary wide">${host ? '确认创建' : join ? '加入房间' : '开始游戏'}${svg(ArrowRight, 18)}</button>
      </form>`
    if (host) {
      const hidden = $('private') as HTMLInputElement
      hidden.onchange = () => {
        $('privacy-hint').textContent = hidden.checked
          ? '大厅不展示，凭房号或邀请链接加入。'
          : '公开显示在大厅，其他玩家可直接加入。'
      }
    }
    dialog.querySelector('form')!.onsubmit = (event) => {
      event.preventDefault()
      jingle('tap')
      if (join) {
        name.value = ($('invite-name') as HTMLInputElement).value
        return actions.join(name.value.trim(), ($('code') as HTMLInputElement).value)
      }
      const mode = readMode(new FormData(event.currentTarget as HTMLFormElement).get('mode'))
      if (host) actions.create(name.value.trim(), mode, ($('private') as HTMLInputElement).checked)
      else actions.practice(name.value.trim(), mode)
    }
    dialog.showModal()
    if (join && !code) $('code').focus()
  }

  // Keep form values and focus intact while the public room directory changes.
  root.onclick = (event) => {
    const button = (event.target as Element).closest('button')
    if (!button) return
    if (button !== sound) jingle('tap')
    if (button.dataset.join) {
      if (canResume) return setup('join', button.dataset.join)
      return actions.join(name.value.trim(), button.dataset.join)
    }
    switch (button.id) {
      case 'hall-sound':
        toggleSound()
        return soundButton()
      case 'hall-feedback':
        return actions.feedback()
      case 'open-create':
        return setup('create')
      case 'open-join':
        return setup('join')
      case 'practice':
        return canResume ? actions.resume() : setup('solo')
      case 'refresh-rooms':
        button.querySelector('svg')?.animate([{ transform: 'rotate(360deg)' }], { duration: 450 })
        return actions.refresh()
    }
  }
  dialog.onclick = (event) => {
    if ((event.target as Element).closest('.close')) dialog.close()
    if (event.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
      dialog.close()
  }
  return { show, hide, rooms, connection, unavailable, invite: (code: string) => setup('join', code), visible: () => !root.hidden }
}
