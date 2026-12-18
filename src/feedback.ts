import './feedback.css'
import { Bug, Lightbulb, MessagesSquare, Send, X } from 'lucide'
import { img, svg, type Icons } from './coralUI'
import { jingle } from './audio'

export function createFeedback(icons: Icons) {
  const dialog = document.createElement('dialog')
  dialog.id = 'feedback-dialog'
  dialog.setAttribute('aria-label', '意见反馈')
  dialog.innerHTML = `
    <button type="button" class="close" aria-label="关闭反馈">${svg(X, 20)}</button>
    <form>
      <h2>意见反馈</h2>
      <fieldset>
        <legend>反馈类型</legend>
        <label><input type="radio" name="category" value="idea" checked>${svg(Lightbulb, 18)}建议</label>
        <label><input type="radio" name="category" value="bug">${svg(Bug, 18)}问题</label>
        <label><input type="radio" name="category" value="other">${svg(MessagesSquare, 18)}其他</label>
      </fieldset>
      <label for="feedback-text">反馈内容 <span id="feedback-count">0 / 1000</span></label>
      <textarea id="feedback-text" name="message" rows="5" required aria-describedby="feedback-count"
        placeholder="希望增加什么玩法？遇到了什么问题？"></textarea>
      <p class="feedback-info">匿名提交，请勿填写密码或个人联系方式。</p>
      <p class="feedback-error" role="alert" hidden></p>
      <button class="primary wide" type="submit" disabled>${svg(Send, 18)}提交反馈</button>
    </form>
    <div class="feedback-thanks" role="status" hidden>
      ${img(icons.rides[0])}
      <h2>感谢你的反馈！</h2>
      <p>意见已保存，反馈编号 <b></b></p>
      <button class="primary wide" type="button">完成</button>
    </div>`
  document.getElementById('game')!.append(dialog)
  const form = dialog.querySelector('form')!
  const message = form.querySelector('textarea')!
  const choice = form.querySelector('fieldset')!
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  const counter = form.querySelector('#feedback-count')!
  const error = form.querySelector<HTMLElement>('.feedback-error')!
  const thanks = dialog.querySelector<HTMLElement>('.feedback-thanks')!
  let draftId = ''
  let sending = false

  function update() {
    const length = Array.from(message.value).length
    counter.textContent = length + ' / 1000'
    submit.disabled = sending || !message.value.trim() || length > 1000
    if (length > 1000) {
      error.textContent = '反馈内容最多 1000 字，请缩短后再提交。'
      error.hidden = false
    }
  }
  function setSending(value: boolean) {
    sending = value
    choice.disabled = message.readOnly = sending
    submit.innerHTML = sending ? '正在提交…' : svg(Send, 18) + '提交反馈'
    update()
  }
  form.oninput = () => {
    draftId = ''
    error.hidden = true
    update()
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (submit.disabled) return
    const category = new FormData(form).get('category')
    // getRandomValues also works over HTTP on a local network. Reuse on timeout.
    draftId ||= crypto.getRandomValues(new Uint32Array(4)).join('-')
    error.hidden = true
    setSending(true)
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 10000)
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: draftId, category, message: message.value.trim() }),
        signal: controller.signal,
      })
      const receipt = await response.json()
      if (!response.ok || receipt.ok !== true || !receipt.id) {
        error.textContent = receipt.error || '提交失败，请稍后重试。'
        error.hidden = false
        return
      }
      thanks.querySelector('b')!.textContent = receipt.id.slice(0, 8)
      draftId = ''
      form.reset()
      form.hidden = true
      thanks.hidden = false
      if (dialog.open) {
        jingle('cash')
        thanks.querySelector('button')!.focus()
      }
    } catch {
      error.textContent = '暂时无法确认提交结果，请检查网络后重试。'
      error.hidden = false
    } finally {
      window.clearTimeout(timer)
      setSending(false)
    }
  }
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick =
    thanks.querySelector('button')!.onclick = () => dialog.close()
  dialog.onclose = () => {
    // Cancelled forms keep the draft in memory, without writing it to browser storage.
    form.hidden = false
    thanks.hidden = true
  }
  return { open: () => dialog.showModal(), visible: () => dialog.open }
}
