import { MODES, type Mode } from '../shared/game'
import { img, type Icons } from './coralUI'

const names = { 40: '40 格经典版', build40: '40 格单地版', 28: '28 格轻量版' }
const descriptions = {
  40: '双骰 · 集齐同色后均匀建造',
  build40: '双骰 · 回访升级 · 集齐同色租金翻倍',
  28: '单骰 · 20 回合 · 5,000 金币',
}

export const modeName = (mode: Mode) => names[mode]
export const readMode = (value: FormDataEntryValue | null): Mode =>
  MODES.find((mode) => String(mode) === value) ?? 40

export function modeOption(mode: Mode, icons: Icons) {
  const icon = mode === 28 ? icons.die : mode === 'build40' ? icons.house : icons.dual
  return `${img(icon)}<div><b>${modeName(mode)}</b><span>${descriptions[mode]}</span></div>`
}
