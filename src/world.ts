import * as T from 'three'
import { COLORS, ROLL_MS, STEP_MS, TILES, type GameState } from '../shared/game'
import { createBoard, tileCenter } from './board'
import { createCharacter } from './characters'
import { createShading } from './shading'
import { createOcean } from './ocean'
import { createPalm, createVillage } from './village'
import { bead, coin, cylinder, dieFaces, group, hoop, house, makeDie } from './toys'

function light(scene: T.Scene, shadow = false) {
  scene.add(new T.HemisphereLight(0xfffbff, 0xc2d9ff, 1.75))
  const sun = new T.DirectionalLight(0xfff1df, 1.86)
  sun.position.set(-7, 10, 5)
  sun.castShadow = shadow
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 30 })
  sun.shadow.normalBias = 0.013
  sun.shadow.bias = -0.00014
  sun.shadow.radius = 3
  const rim = new T.DirectionalLight(0xe2f8ff, 0.48)
  rim.position.set(5, 5, -6)
  scene.add(sun, rim)
}

// Render the HUD pieces from the same solid toys used by the game.
function makeIcons(renderer: T.WebGLRenderer, cast: ReturnType<typeof createCharacter>[]) {
  const stage = new T.Scene()
  light(stage)
  renderer.setSize(192, 192, false)
  function portrait(obj: T.Object3D, width: number, y: number, azimuth: number, elevation: number) {
    const r = width / 2
    const camera = new T.OrthographicCamera(-r, r, r, -r, 0.1, 20)
    camera.position.setFromSphericalCoords(5, Math.PI / 2 - elevation, azimuth)
    camera.position.y += y
    camera.lookAt(0, y, 0)
    stage.add(obj)
    renderer.render(stage, camera)
    const url = renderer.domElement.toDataURL()
    stage.remove(obj)
    return url
  }
  const mark = new T.Group()
  bead(mark, 0, -0.25, 0, 0.91, 0.325, 0.69, 0xffc32e)
  bead(mark, 0.22, -0.163, -0.06, 0.53, 0.233, 0.42, 0xa1db18)
  const p = createPalm()
  p.position.x = 0.19
  p.rotation.z = -0.12
  mark.add(p)
  const d = makeDie()
  d.position.set(-0.272, 0.242, 0.307)
  d.rotation.set(0.21, 0.469, 0.17)
  d.scale.setScalar(0.935)
  mark.add(d)
  const dice = makeDie()
  dice.rotation.set(0.418, 0.546, -0.266)
  const money = coin()
  money.rotation.z = -0.15
  return {
    mark: portrait(mark, 2.21, 0.397, 0, 0.28),
    die: portrait(dice, 1.49, 0, 0, 0.09),
    coin: portrait(money, 1.08, 0, 0.236, 0.086),
    house: portrait(house(0xf95a31), 1.245, 0.481, 0.39, 0.369),
    players: cast.map((c) => portrait(c.root, 1.087, 0.934, 0.171, 0.219)),
    full: cast.map((c) => portrait(c.root, 1.527, 0.718, -0.29, 0.184)),
  }
}

export function createWorld(canvas: HTMLCanvasElement, onTile: (i: number) => void, onStep: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const cast = COLORS.map((_, i) => createCharacter(i))
  const icons = makeIcons(renderer, cast)
  const scene = new T.Scene()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  light(scene, true)
  const ocean = createOcean(scene)
  const board = createBoard(scene)
  const village = createVillage()
  scene.add(village.root)

  const pieces = cast.map(({ root }, i) => {
    const token = group(scene)
    cylinder(token, 0.41, 0.105, COLORS[i], 0, 0.067, 0, 0.417)
    hoop(token, 0.377, 0.041, 0xfffbe5, 0, 0.118).rotation.x = Math.PI / 2
    root.position.y = 0.132
    token.add(root)
    return token
  })
  // Reuse the same coin meshes for rent, prizes, and purchases.
  const reward = group(scene)
  const tokenCoin = coin()
  const shower = Array.from({ length: 9 }, () => {
    const c = tokenCoin.clone()
    reward.add(c)
    return c
  })
  let rewardStart = -Infinity
  function animateReward(t: number) {
    const u = t - rewardStart
    reward.visible = u >= 0 && u < 1.1
    if (!reward.visible) return
    shower.forEach((c, i) => {
      const f = Math.min(1, Math.max(0, (u - i * 0.025) / 0.83))
      const a = i * 2.4,
        r = 0.19 + 0.64 * f
      c.position.set(Math.cos(a) * r, 0.4 + (1 - f) * f * (4.5 + (i % 3) * 0.78), Math.sin(a) * r)
      c.rotation.set(-0.55, az + f * 5.3 + i, 0.24)
      c.scale.setScalar(0.215 * Math.sin(Math.PI * f) ** 0.54)
    })
  }
  const diceScene = new T.Scene()
  light(diceScene)
  const die = makeDie()
  diceScene.add(die)
  const diceCamera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 25)
  diceCamera.position.z = 7
  const view = new T.PerspectiveCamera(19, 1, 0.5, 140)
  const shade = createShading(renderer, view)
  let richShadows = localStorage.getItem('island:shading') !== 'off'
  function toggleShading() {
    richShadows = !richShadows
    localStorage.setItem('island:shading', richShadows ? 'on' : 'off')
  }
  const homes = { az: -0.185, el: 0.816, zoom: 1 }
  let az = homes.az,
    el = homes.el,
    zoom = 1,
    angle = az,
    elevation = el,
    magnify = zoom
  const pointer = document.getElementById('pointer')!
  const bounds = Array.from(
    { length: 8 },
    (_, i) => new T.Vector3(i & 1 ? 5.86 : -5.86, i & 2 ? 0.29 : -0.55, i & 4 ? 5.86 : -5.86),
  )
  let w = 0,
    h = 0,
    portrait = false,
    centerX = 0,
    centerY = 0
  function frameScene() {
    const dist = 34
    view.aspect = w / h
    view.clearViewOffset()
    view.position.setFromSphericalCoords(dist, Math.PI / 2 - el, az)
    view.lookAt(0, 0, 0)
    view.zoom = 1
    view.updateProjectionMatrix()
    view.updateMatrixWorld()
    const box = new T.Box3().setFromPoints(bounds.map((p) => p.clone().project(view)))
    const top = portrait ? Math.min(158, h * 0.21) : Math.min(98, h * 0.127)
    const bottom = portrait ? Math.min(163, h * 0.208) : Math.min(124, h * 0.148)
    const left = portrait ? 6 : Math.min(246, w * 0.186)
    const right = portrait ? 6 : Math.min(88, w * 0.06)
    const usableW = w - left - right,
      usableH = h - top - bottom
    const size = box.getSize(new T.Vector3()),
      center = box.getCenter(new T.Vector3())
    view.zoom = Math.min(usableW / ((size.x * w) / 2), usableH / ((size.y * h) / 2)) * zoom
    centerX = left + usableW * 0.5
    centerY = top + usableH * 0.5
    view.setViewOffset(
      w,
      h,
      w / 2 - centerX + (center.x * view.zoom * w) / 2,
      h / 2 - centerY - (center.y * view.zoom * h) / 2,
      w,
      h,
    )
    document.documentElement.style.setProperty('--board-center', centerX + 'px')
  }
  function resize() {
    w = window.innerWidth
    h = window.innerHeight
    portrait = w / h < 1.06
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(3800000 / (w * h))))
    renderer.setSize(w, h, false)
    frameScene()
  }
  resize()
  window.addEventListener('resize', resize)
  const inputs = new Map<number, T.Vector2>()
  let travel = 0,
    distance = 0
  const ray = new T.Raycaster()
  function pick(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((2 * x) / w - 1, 1 - (y * 2) / h), view)
    const hit = ray.intersectObjects(board.targets, false)[0]
    return hit ? Number(hit.object.userData.tile) : -1
  }
  function zoomBy(k: number) {
    magnify = T.MathUtils.clamp(magnify * k, 0.77, 1.79)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoomBy(Math.exp(-e.deltaY * 0.0011))
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    inputs.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    if (inputs.size === 1) travel = 0
    else {
      travel = 99
      const [a, b] = [...inputs.values()]
      distance = a.distanceTo(b)
    }
    board.highlight(-1)
  }
  canvas.onpointermove = (e) => {
    const prev = inputs.get(e.pointerId)
    if (!prev) {
      const id = pick(e.clientX, e.clientY)
      board.highlight(id)
      canvas.style.cursor = id < 0 ? 'grab' : 'pointer'
      return
    }
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y
    prev.set(e.clientX, e.clientY)
    travel += Math.hypot(dx, dy)
    if (inputs.size > 1) {
      const [a, b] = [...inputs.values()]
      if (distance > 1) zoomBy(a.distanceTo(b) / distance)
      distance = a.distanceTo(b)
    } else if (travel > 5) {
      angle -= dx * 0.0055
      elevation = T.MathUtils.clamp(elevation + dy * 0.004, 0.45, 1.47)
      canvas.style.cursor = 'grabbing'
    }
  }
  canvas.onpointerup = (e) => {
    if (travel < 6 && inputs.has(e.pointerId)) {
      const id = pick(e.clientX, e.clientY)
      if (id >= 0) onTile(id)
    }
    inputs.delete(e.pointerId)
    canvas.style.cursor = 'grab'
  }
  canvas.onpointercancel = (e) => inputs.delete(e.pointerId)
  canvas.onpointerleave = () => board.highlight(-1)
  function reset(top = false) {
    const desired = top ? 0 : homes.az
    angle = desired + Math.round((az - desired) / (Math.PI * 2)) * Math.PI * 2
    elevation = top ? 1.445 : homes.el
    magnify = 1
  }
  let state: GameState | undefined,
    received = 0
  let lastStep = -1
  function sync(next: GameState) {
    if (state?.move?.id !== next.move?.id) lastStep = -1
    const previous = state
    state = next
    received = performance.now()
    if (previous?.code === next.code && previous?.phase !== next.phase) {
      const changed = next.players.find((p) => p.cash !== previous.players.find((v) => v.id === p.id)?.cash)
      if (changed && (next.phase === 'choice' || next.phase === 'result')) {
        rewardStart = received / 1000
        reward.position.copy(tileCenter(next.players.find((p) => p.id === next.turn)!.position))
      } else rewardStart = -Infinity
    }
    board.sync(next)
    pointer.style.setProperty('--tint', COLORS[next.turn])
    pointer.textContent =
      next.turn === next.me ? '你' : (next.players.find((p) => p.id === next.turn)?.name.slice(0, 6) ?? '')
  }
  function updatePieces(s: GameState, t: number, elapsed: number) {
    const walking = elapsed >= ROLL_MS && s.phase === 'moving'
    if (s.players.some((p) => p.id === s.turn && p.out)) pointer.hidden = true
    const groups = TILES.map((tile) =>
      s.players.filter((p) => !p.out && p.position === tile.id && !(p.id === s.turn && walking)),
    )
    pieces.forEach((piece, id) => {
      const player = s.players.find((p) => p.id === id)
      piece.visible = !!player && !player.out
      if (!piece.visible || !player) return
      const active = s.turn === id
      const from = player.position
      const same = groups[from]
      const ix = same.indexOf(player)
      const base = tileCenter(from)
      const n = same.length
      const width = from % 7 === 0 ? 1 : 0.72
      let size = n <= 1 ? (active ? 0.99 : 0.84) : n === 2 ? 0.756 * width + 0.08 : 0.688 * width
      let dir = az
      if (n > 1) {
        const x = n === 2 ? (ix - 0.5) * 0.861 : ((ix % 2) - 0.5) * 0.889
        const z = n === 2 ? 0 : (ix < 2 ? 0.5 : -0.5) * 0.901
        base.x += width * x
        base.z += width * z + 0.071
      } else if (s.properties[from] || TILES[from].kind !== 'land') {
        base.x -= 0.184
        base.z += 0.117
      }
      // Reserve the front of an occupied plot for its house or event model.
      if (from !== 0 && (s.properties[from] || TILES[from].kind !== 'land')) {
        const side = from % 7 !== 0 && Math.floor(from / 7) % 2 === 1
        if (n === 1) {
          base.x -= side ? 0.13 : 0
          base.z -= side ? 0.17 : 0.335
          size *= 0.91
        } else {
          base.x -= side ? 0.22 : 0
          base.z -= side ? 0.068 : 0.181
        }
      }
      if (active && walking && s.move) {
        const u = Math.min((elapsed - ROLL_MS) / STEP_MS, s.move.steps - 0.00001)
        const step = Math.floor(u),
          f = u - step
        const i = (from + step) % TILES.length
        const start = tileCenter(i),
          end = tileCenter((i + 1) % TILES.length)
        base.lerpVectors(start, end, f * f * (3 - 2 * f))
        base.y += 0.485 * 4 * f * (1 - f)
        dir = Math.atan2(end.x - start.x, end.z - start.z)
        size = 0.96
        if (step !== lastStep) {
          lastStep = step
          onStep()
        }
      }
      piece.position.copy(base)
      piece.rotation.y = dir
      piece.scale.setScalar(size)
      cast[id].update(
        t,
        s.winner === id || (active && s.phase === 'result')
          ? 'celebrate'
          : active && walking
            ? 'walk'
            : active && s.phase === 'roll' && t % 5 < 1.38
              ? 'wave'
              : 'idle',
      )
      if (active) {
        const pos = base.clone()
        pos.y += size * 1.54
        pos.project(view)
        const crowded = n > 2 && !walking
        pointer.classList.toggle('side', crowded && !portrait)
        const px = (w * (1 + pos.x)) / 2,
          py = (h * (1 - pos.y)) / 2 - size * 12
        pointer.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-100%)'
        pointer.hidden =
          (crowded && (portrait || ix === 1)) ||
          s.phase === 'lobby' ||
          s.phase === 'over' ||
          (el > 1.23 && walking)
      }
    })
  }
  const q = new T.Quaternion()
  function renderDice(ms: number, roll: number) {
    const f = Math.min(1, ms / 820),
      spin = (1 - f) ** 2
    const r = Math.min(1, ms / 155, (ROLL_MS - ms) / 145)
    q.setFromEuler(new T.Euler(...dieFaces[roll - 1])).invert()
    die.quaternion
      .setFromEuler(new T.Euler(0.177 + spin * 11, 0.163 + spin * 16, -0.12 + spin * 10))
      .multiply(q)
    die.position.y = Math.sin(f * Math.PI) * 0.79 + 0.17 * Math.abs(Math.sin(f * Math.PI * 2)) * (1 - f)
    die.scale.setScalar(r * (1.06 + Math.sin(f * Math.PI) * 0.22))
    const unit = Math.min(h * 0.166, w * 0.214)
    diceCamera.left = -centerX / unit
    diceCamera.right = (w - centerX) / unit
    diceCamera.top = centerY / unit
    diceCamera.bottom = (centerY - h) / unit
    diceCamera.updateProjectionMatrix()
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(diceScene, diceCamera)
    renderer.autoClear = true
  }

  let last = 0
  function draw(now: number) {
    requestAnimationFrame(draw)
    if (now - last < 1000 / 63 || document.hidden) return
    const t = now / 1000,
      alpha = 1 - Math.exp((last - now) * 0.016)
    last = now
    if (Math.abs(az - angle) + Math.abs(el - elevation) + Math.abs(zoom - magnify) > 0.00015) {
      az += (angle - az) * alpha
      el += (elevation - el) * alpha
      zoom += (magnify - zoom) * alpha
      frameScene()
    }
    ocean(t)
    village.update(t)
    board.update(t)
    animateReward(t)
    const elapsed = state?.move ? Math.max(0, state.now - state.move.at + now - received) : 0
    if (state) updatePieces(state, t, elapsed)
    else pieces.forEach((p) => (p.visible = false))
    if (richShadows) shade(scene)
    else renderer.render(scene, view)
    if (state?.phase === 'moving' && elapsed < ROLL_MS) renderDice(elapsed, state.die)
  }
  requestAnimationFrame(draw)
  return { sync, icons, reset, toggleShading, shading: () => richShadows, top: () => elevation > 1.28 }
}
