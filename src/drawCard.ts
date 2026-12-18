import * as T from 'three'
import { box } from './toys'
import { CORAL_DECKS, createCardBack } from './coralBoard'
import type { Card } from '../shared/game'

/** One printed face reused across both decks, mounted on a solid piece of card stock. */
export function createCardDraw() {
  const paper = document.createElement('canvas')
  paper.width = 850
  paper.height = 1148
  const ctx = paper.getContext('2d')!
  const print = new T.CanvasTexture(paper)
  print.colorSpace = T.SRGBColorSpace
  print.anisotropy = 4
  print.minFilter = T.LinearFilter
  print.generateMipmaps = false
  const face = new T.Mesh(
    new T.PlaneGeometry(0.963, 1.305),
    new T.MeshBasicMaterial({ map: print, transparent: true }),
  )
  face.rotation.y = Math.PI
  face.position.z = -0.044
  const pivot = new T.Group()
  const back = { bottle: createCardBack('bottle'), chest: createCardBack('chest') }
  const rim = box(pivot, 0.995, 1.349, 0.08, 0.04, 0xfff6d7)
  rim.position.z = 0
  pivot.add(back.bottle, back.chest, face)
  for (const obj of Object.values(back)) obj.position.z = 0.039
  const scene = new T.Scene()
  scene.add(pivot, new T.HemisphereLight(0xfffbff, 0xe0f5ff, 2.1))
  const key = new T.DirectionalLight(0xfff1db, 2.35)
  key.position.set(-1, 4, 5)
  scene.add(key)
  const fade = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ color: 0x092853, transparent: true, depthWrite: false }),
  )
  fade.position.z = -2
  fade.renderOrder = -2
  scene.add(fade)
  const orthographic = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12)
  orthographic.position.z = 7
  const start = new T.Vector3(),
    original = new T.Quaternion()
  let drawn = '',
    at = 0
  function prepare(card: Card) {
    back.bottle.visible = card.deck === 'bottle'
    back.chest.visible = !back.bottle.visible
    const sea = back.bottle.visible
    const tint = sea ? '#0178b4' : '#c76c05'
    const fill = sea ? '#e2f9ff' : '#fff2c9'
    const round = (x: number, y: number, w: number, h: number, r: number, color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      ctx.fill()
    }
    ctx.clearRect(0, 0, 850, 1148)
    round(0, 0, 850, 1148, 50, tint)
    round(9, 9, 832, 1130, 44, '#fffcf0')
    round(26, 26, 798, 1096, 36, fill)
    round(44, 230, 762, 866, 32, '#fffdf6')
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    function label(s: string, y: number, size: number, color: string, weight = 900) {
      ctx.font = weight + ' ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif'
      ctx.fillStyle = color
      ctx.fillText(s, 425, y, 703)
    }
    label(sea ? '漂  流  瓶' : '海 岛 宝 箱', 132, 58, tint)
    label(card.title, 370, 77, '#143c5f')
    round(349, 463, 152, 9, 4, tint)
    ctx.font = '600 46px "PingFang SC","Microsoft YaHei",sans-serif'
    let line = ''
    const lines: string[] = []
    for (const word of card.text.match(/\$?\d+|./gu) ?? []) {
      if (ctx.measureText(line + word).width > 624 && !/[。，！；」、]/.test(word)) {
        lines.push(line)
        line = ''
      }
      line += word
    }
    lines.push(line)
    lines.forEach((l, i) => label(l, 711 + (i - (lines.length - 1) / 2) * 74, 46, '#315873', 600))
    label('✦   ' + card.id.replace('_', '  ·  ') + '   ✦', 995, 35, tint)
    print.needsUpdate = true
  }
  return (
    card: Card | null,
    renderer: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    time: number,
    w: number,
    h: number,
    x: number,
    y: number,
  ) => {
    if (!card) {
      drawn = ''
      return
    }
    if (drawn !== card.id) {
      drawn = card.id
      at = time
      prepare(card)
      start.copy(CORAL_DECKS[card.deck]).project(camera)
      original
        .setFromEuler(new T.Euler(-Math.PI * 0.5, card.deck === 'bottle' ? -0.122 : 0.139, 0, 'YXZ'))
        .premultiply(camera.quaternion.clone().invert())
    }
    const age = time - at
    const t = T.MathUtils.clamp(age / 0.624, 0, 1)
    const lift = 1 - (1 - t) ** 3
    const flip = T.MathUtils.smoothstep(t, 0.27, 1)
    const unit = Math.min(332, h * 0.518, w * 0.742)
    orthographic.left = -x / unit
    orthographic.right = (w - x) / unit
    orthographic.top = y / unit
    orthographic.bottom = (y - h) / unit
    orthographic.updateProjectionMatrix()
    const x0 = (0.5 + start.x / 2) * w - x,
      y0 = y - (0.5 - start.y / 2) * h
    pivot.position.set(
      (x0 * (1 - lift)) / unit,
      (y0 * (1 - lift)) / unit + Math.sin(t * Math.PI) * 0.14 + 0.012 * Math.sin(age * 3),
      0,
    )
    pivot.quaternion.copy(original).slerp(new T.Quaternion(), lift)
    pivot.rotateY(flip * Math.PI)
    pivot.rotateZ(Math.sin(t * Math.PI) * 0.18 + 0.022 * Math.sin(age * 2))
    pivot.scale.setScalar(0.18 + 0.82 * lift + 0.09 * Math.sin(flip * Math.PI))
    fade.position.set((w / 2 - x) / unit, (y - h / 2) / unit, -2)
    fade.scale.set(w / unit, h / unit, 1)
    fade.material.opacity = 0.47 * lift
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, orthographic)
    renderer.autoClear = true
  }
}
