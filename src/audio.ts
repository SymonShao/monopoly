let ctx: AudioContext | undefined
let enabled = localStorage.getItem('island:sound') !== 'off'
export function unlock() {
  if (!enabled || !window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}
export function toggleSound() {
  enabled = !enabled
  localStorage.setItem('island:sound', enabled ? 'on' : 'off')
  if (enabled) {
    unlock()
    jingle('turn')
  }
}
export function hasSound() {
  return enabled
}
const pitches = {
  tap: [760],
  step: [330, 505],
  roll: [352, 479, 390, 541, 640],
  turn: [587, 784, 988],
  cash: [659, 988, 1318],
  loss: [440, 370, 293],
  end: [523, 659, 784, 1047, 988, 784, 1047],
}
export function jingle(name: keyof typeof pitches) {
  if (!ctx || !enabled || ctx.state !== 'running') return
  const ac = ctx
  pitches[name].forEach((pitch, i) => {
    const start = ac.currentTime + i * (name === 'step' ? 0.041 : name === 'end' ? 0.148 : 0.079)
    const osc = ac.createOscillator()
    const vol = ac.createGain()
    osc.type = name === 'roll' ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(pitch, start)
    osc.frequency.exponentialRampToValueAtTime(pitch * (name === 'step' ? 1.15 : 1.007), start + 0.055)
    vol.gain.setValueAtTime(0.0001, start)
    vol.gain.exponentialRampToValueAtTime(name === 'step' ? 0.032 : 0.067, start + 0.008)
    const duration = name === 'step' || name === 'tap' ? 0.083 : name === 'roll' ? 0.112 : 0.296
    vol.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(vol).connect(ac.destination)
    osc.start(start)
    osc.stop(start + duration + 0.02)
  })
}
