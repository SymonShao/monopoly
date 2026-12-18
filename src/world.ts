import * as T from 'three'
import { COLORS, ROLL_MS, STEP_MS, tilesFor, type GameState } from '../shared/game'
import { createBoard, tileCenter } from './board'
import { coralCenter, createCoralBoard, createCardBack } from './coralBoard'
import { createRide } from './pieces'
import { createCardDraw } from './drawCard'
import { createCharacter } from './characters'
import { createShading } from './shading'
import { createOcean } from './ocean'
import { createHallIsland } from './hallIsland'
import { createPalm, createVillage } from './village'
import { bead, coin, cylinder, group, hoop, house, makeDie, poseDie } from './toys'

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
  const dual = new T.Group()
  for (const side of [-1, 1]) {
    const copy = dice.clone()
    copy.position.set(side * 0.417, -side * 0.162, side * 0.353)
    if (side === 1) copy.rotateY(-Math.PI * 0.5)
    dual.add(copy)
  }
  const coins = new T.Group()
  for (let i = 0; i < 6; i++) {
    const c = money.clone()
    if (i < 5) {
      c.position.set(-0.148, 0.213 * i, 0)
      c.rotation.x = -Math.PI / 2
    } else {
      c.position.set(0.292, 0.362, 0.39)
      c.rotation.x = -0.45
    }
    coins.add(c)
  }
  const rideIcons = Array.from({ length: 6 }, (_, k) => {
    const ride = createRide(k)
    ride.update(0, false)
    return portrait(
      ride.root,
      [1.78, 1.51, 1.39, 1.51, 1.65, 1.22][k],
      [0.71, 0.3, 0.244, 0.323, 0.68, 0.347][k],
      -0.48,
      0.47,
    )
  })
  return {
    rides: rideIcons,
    dual: portrait(dual, 2.37, 0, 0, 0.03),
    coins: portrait(coins, 1.6, 0.424, -0.24, 0.38),
    bottle: portrait(createCardBack('bottle'), 1.52, 0, -0.38, 0.27),
    chest: portrait(createCardBack('chest'), 1.52, 0, -0.38, 0.27),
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
  const table = group(scene)
  const hall = createHallIsland()
  hall.root.visible = false
  scene.add(hall.root)
  const drawCard = createCardDraw()
  const boards = new Map<number, { layer: T.Scene; board: ReturnType<typeof createBoard> }>()
  let board: ReturnType<typeof createBoard> | undefined
  let state: GameState | undefined,
    received = 0
  let center = tileCenter
  const village = createVillage()
  table.add(village.root)

  const rides = cast.map(() => new Map<number, ReturnType<typeof createRide>>())
  const activeRides = cast.map<ReturnType<typeof createRide> | undefined>(() => undefined)
  const pieces = cast.map(({ root }, i) => {
    const token = group(table)
    cylinder(token, 0.41, 0.105, COLORS[i], 0, 0.067, 0, 0.417)
    hoop(token, 0.377, 0.041, 0xfffbe5, 0, 0.118).rotation.x = Math.PI / 2
    root.position.y = 0.132
    token.add(root)
    return token
  })
  function setRide(index: number, kind: number | undefined) {
    const part = pieces[index],
      actor = cast[index].root
    if (activeRides[index] && activeRides[index] === rides[index].get(kind ?? -1)) return
    activeRides[index]?.root.removeFromParent()
    activeRides[index] = undefined
    if (kind === undefined) {
      actor.position.y = 0.132
      part.add(actor)
      return
    }
    const cache = rides[index]
    if (!cache.has(kind)) cache.set(kind, createRide(kind))
    const ride = cache.get(kind)!
    activeRides[index] = ride
    actor.position.set(0, 0, 0)
    ride.seat.add(actor)
    ride.root.position.y = 0.124
    part.add(ride.root)
  }
  // Reuse the same coin meshes for rent, prizes, and purchases.
  const reward = group(table)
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
  const die2 = die.clone()
  diceScene.add(die, die2)
  const diceCamera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 25)
  // Keep the top face dominant even when the board is tilted or rotated.
  diceCamera.position.set(0, 7, 3)
  diceCamera.lookAt(0, 0, 0)
  const view = new T.PerspectiveCamera(19, 1, 0.5, 140)
  const shade = createShading(renderer, view)
  let richShadows = localStorage.getItem('island:shading') !== 'off'
  function toggleShading() {
    richShadows = !richShadows
    localStorage.setItem('island:shading', richShadows ? 'on' : 'off')
  }
  const homes = { az: -0.185, el: 0.816, zoom: 1 }
  let big = false
  let az = homes.az,
    el = homes.el,
    zoom = 1,
    angle = az,
    elevation = el,
    magnify = zoom
  const pointer = document.getElementById('pointer')!
  const info = document.getElementById('land-info')!
  let reservedWidth = 0
  const stage = document.getElementById('hall-stage')!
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
    if (hall.root.visible) {
      // Keep the entire animated diorama in the space reserved by the lobby layout.
      const area = stage.getBoundingClientRect()
      const distance = 56
      const scale = Math.min(area.width / 13.6, area.height / 7.95)
      view.position.setFromSphericalCoords(distance, Math.PI / 2 - 0.387, 0)
      view.position.y += 1.75
      view.lookAt(0, 1.75, 0)
      view.zoom = (2 * distance * Math.tan((view.fov * Math.PI) / 360) * scale) / h
      view.setViewOffset(w, h, w / 2 - area.left - area.width / 2, h / 2 - area.top - area.height / 2, w, h)
      return
    }
    view.position.setFromSphericalCoords(dist, Math.PI / 2 - el, az)
    view.lookAt(0, 0, 0)
    view.zoom = 1
    view.updateProjectionMatrix()
    view.updateMatrixWorld()
    const box = new T.Box3().setFromPoints(bounds.map((p) => p.clone().project(view)))
    const top = portrait ? Math.min(230, 190 + Math.max(0, w - 320) * 0.136) : Math.min(98, h * 0.127)
    const bottom = portrait ? Math.min(177, h * 0.245) : Math.min(124, h * 0.148)
    const left = portrait ? 6 : Math.min(246, w * 0.186)
    const right = portrait ? 6 : reservedWidth || (big ? Math.min(137, w * 0.111) : Math.min(88, w * 0.06))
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
    if (mouse) hoverAt(mouse, true)
    else updateNames()
    document.documentElement.style.setProperty('--board-center', centerX + 'px')
  }
  function measurePanel() {
    reservedWidth = info.hidden || portrait ? 0 : w - info.getBoundingClientRect().left + 16
  }
  function select(id: number) {
    board?.select(id)
    const previous = reservedWidth
    measurePanel()
    if (previous !== reservedWidth) frameScene()
  }
  function resize() {
    w = window.innerWidth
    h = window.innerHeight
    portrait = w / h <= 1.06
    measurePanel()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(3800000 / (w * h))))
    renderer.setSize(w, h, false)
    frameScene()
  }
  const tip = document.createElement('div')
  tip.id = 'tile-tip'
  tip.hidden = true
  document.getElementById('game')!.append(tip)
  function showHall(visible: boolean) {
    table.visible = !visible
    hall.root.visible = visible
    tip.hidden = true
    if (visible) clearInput()
    frameScene()
  }
  function describe(id: number, e: PointerEvent) {
    tip.hidden =
      id === -1 || e.pointerType === 'touch' || !state || state.phase === 'card' || state.phase === 'moving'
    if (tip.hidden || !state) return
    const tile = tilesFor(state.mode)[id]
    if (tile?.kind === 'land') {
      tip.hidden = true
      return
    }
    const owner = state.properties[id]?.owner
    const details =
      owner !== undefined
        ? state.players.find((p) => p.id === owner)?.name
        : tile?.price
          ? tile.price + ' 金币'
          : undefined
    tip.textContent = tile
      ? tile.name + (details ? ' · ' + details : '')
      : (id === -2 ? '漂流瓶' : '海岛宝箱') + ' · 查看卡册'
    tip.style.left = Math.max(10, Math.min(w - tip.offsetWidth - 10, e.clientX + 14)) + 'px'
    tip.style.top = (e.clientY < 115 ? e.clientY + 16 : e.clientY - tip.offsetHeight - 14) + 'px'
  }
  const inputs = new Map<number, T.Vector2>()
  let mouse: PointerEvent | undefined
  let hovered = -1
  let dragging = false
  let travel = 0,
    distance = 0
  const ray = new T.Raycaster()
  function pick(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((2 * x) / w - 1, 1 - (y * 2) / h), view)
    if (!board || hall.root.visible || state?.phase === 'card') return -1
    const hit = ray.intersectObjects(board.targets, false)[0]
    return hit ? Number(hit.object.userData.tile) : -1
  }
  function updateNames() {
    board?.updateNames(view, w, h, hovered, dragging && state?.phase !== 'card')
  }
  function hoverAt(e?: PointerEvent, refresh = false) {
    mouse = e
    const id = e ? pick(e.clientX, e.clientY) : -1
    if (id !== hovered) {
      hovered = id
      board?.highlight(id)
      refresh = true
    }
    if (refresh) updateNames()
    if (e) describe(id, e)
    else tip.hidden = true
    canvas.style.cursor = dragging ? 'grabbing' : id === -1 ? 'grab' : 'pointer'
  }
  function clearInput() {
    inputs.clear()
    dragging = false
    hoverAt(undefined, true)
  }
  resize()
  window.addEventListener('resize', resize)
  window.addEventListener('blur', clearInput)
  new ResizeObserver(() => {
    if (hall.root.visible) frameScene()
  }).observe(stage)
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
      dragging = true
      const [a, b] = [...inputs.values()]
      distance = a.distanceTo(b)
    }
    hoverAt(undefined, dragging)
  }
  canvas.onpointermove = (e) => {
    const prev = inputs.get(e.pointerId)
    if (!prev) {
      if (!inputs.size && e.pointerType !== 'touch') hoverAt(e)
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
    } else if (dragging || travel >= 6) {
      if (!dragging) {
        dragging = true
        updateNames()
      }
      angle -= dx * 0.0055
      elevation = T.MathUtils.clamp(elevation + dy * 0.004, 0.45, 1.47)
      canvas.style.cursor = 'grabbing'
    }
  }
  canvas.onpointerup = (e) => {
    if (!inputs.delete(e.pointerId) || inputs.size) return
    const click = !dragging
    clearInput()
    if (click) {
      const before = reservedWidth
      onTile(pick(e.clientX, e.clientY))
      // Reframing for the side panel can put a different tile under a stationary cursor.
      if (reservedWidth !== before) return
    }
    if (e.pointerType !== 'touch' && document.elementFromPoint(e.clientX, e.clientY) === canvas)
      hoverAt(e)
  }
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (inputs.delete(e.pointerId) && !inputs.size) clearInput()
  }
  canvas.onpointerleave = () => {
    if (!inputs.size) hoverAt()
  }
  function reset(top = false) {
    const desired = top ? 0 : homes.az
    angle = desired + Math.round((az - desired) / (Math.PI * 2)) * Math.PI * 2
    elevation = top ? 1.445 : homes.el
    magnify = 1
  }
  let lastStep = -1
  function sync(next: GameState) {
    if (state?.move?.id !== next.move?.id) lastStep = -1
    tip.hidden = true
    const previous = state
    if (previous?.code !== next.code || previous?.mode !== next.mode || next.phase === 'card') clearInput()
    if (previous?.mode !== next.mode) {
      const size = tilesFor(next.mode).length
      big = size === 40
      if (!boards.has(size)) {
        const layer = new T.Scene()
        const boardModel = big ? createCoralBoard(layer) : createBoard(layer)
        table.add(layer)
        boards.set(size, { layer, board: boardModel })
      }
      boards.forEach(({ layer }, boardSize) => {
        layer.visible = boardSize === size
      })
      board = boards.get(size)!.board
      center = big ? coralCenter : tileCenter
      village.root.scale.set(big ? 1.096 : 1, 1, big ? 1.096 : 1)
      homes.az = big ? -0.116 : -0.185
      homes.el = big ? 0.847 : 0.816
      az = angle = homes.az
      el = elevation = homes.el
      zoom = magnify = 1
      frameScene()
    }
    next.players.forEach((p) => setRide(p.id, big ? (p.ride ?? p.id) : undefined))
    state = next
    received = performance.now()
    if (previous?.code === next.code && previous?.phase !== next.phase) {
      const changed = next.players.find((p) => p.cash !== previous.players.find((v) => v.id === p.id)?.cash)
      if (changed && (next.phase === 'choice' || next.phase === 'result')) {
        rewardStart = received / 1000
        reward.position.copy(center(next.players.find((p) => p.id === next.turn)!.position))
      } else rewardStart = -Infinity
    }
    board!.sync(next)
    pointer.style.setProperty('--tint', COLORS[next.turn])
    pointer.textContent =
      next.turn === next.me ? '你' : (next.players.find((p) => p.id === next.turn)?.name.slice(0, 6) ?? '')
  }
  function updatePieces(s: GameState, t: number, elapsed: number) {
    const rollDuration = s.move?.rollMs ?? ROLL_MS
    const walking = elapsed >= rollDuration && s.phase === 'moving' && !!s.move?.steps
    const tiles = tilesFor(s.mode)
    const edge = tiles.length / 4
    if (s.players.some((p) => p.id === s.turn && p.out)) pointer.hidden = true
    const groups = tiles.map((tile) =>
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
      const base = center(from)
      const n = same.length
      const width = from % edge === 0 ? 1 : 0.72
      let size = n <= 1 ? (active ? 0.99 : 0.84) : n === 2 ? 0.756 * width + 0.08 : 0.688 * width
      let dir = az
      if (n > 1) {
        const x = n === 2 ? (ix - 0.5) * 0.861 : ((ix % 2) - 0.5) * 0.889
        const z = n === 2 ? 0 : (ix < 2 ? 0.5 : -0.5) * 0.901
        base.x += width * x
        base.z += width * z + 0.071
      } else if (s.properties[from] || tiles[from].kind !== 'land') {
        base.x -= 0.184
        base.z += 0.117
      }
      // Reserve the front of an occupied plot for its house or event model.
      if (from !== 0 && (s.properties[from] || tiles[from].kind !== 'land')) {
        const side = from % edge !== 0 && Math.floor(from / edge) % 2 === 1
        if (n === 1) {
          base.x -= side ? 0.13 : 0
          base.z -= side ? 0.17 : 0.335
          size *= 0.91
        } else {
          base.x -= side ? 0.22 : 0
          base.z -= side ? 0.068 : 0.181
        }
      }
      if (big) {
        const corner = from % edge === 0
        const side = Math.floor(from / edge) % 2 === 1
        const hasProp = !!s.properties[from] || tiles[from].kind !== 'land'
        size = n <= 1 ? (active ? 0.803 : 0.72) : n === 2 ? (corner ? 0.59 : 0.43) : corner ? 0.532 : 0.373
        const pos = center(from)
        if (n > 1) {
          const dx = ((ix % 2) - 0.5) * (corner ? 0.751 : 0.469) * (from === 0 ? -1 : 1)
          const dz = (n <= 2 ? 0 : ix < 2 ? 0.5 : -0.5) * (corner ? 0.772 : 0.517)
          pos.x += dx
          pos.z += dz
        }
        if (hasProp && from !== 0) {
          if (corner || side) pos.x -= n <= 2 ? 0.224 : 0.12
          else pos.z -= n <= 2 ? 0.232 : 0.124
        }
        base.copy(pos)
      }
      if (active && walking && s.move) {
        const { steps, stepMs = STEP_MS, jump, to } = s.move
        const u = Math.min((elapsed - rollDuration) / stepMs, Math.abs(steps) - 0.00001)
        const step = Math.floor(u),
          f = u - step
        const i = (from + Math.sign(steps) * step + tiles.length) % tiles.length
        const start = center(i)
        const end = center(
          jump && to !== undefined ? to : (i + Math.sign(steps) + tiles.length) % tiles.length,
        )
        base.lerpVectors(start, end, f * f * (3 - 2 * f))
        base.y += (jump ? 4.65 : big ? 0.62 : 0.485) * 4 * f * (1 - f)
        dir = Math.atan2(end.x - start.x, end.z - start.z)
        size = big ? 0.757 : 0.96
        if (step !== lastStep) {
          lastStep = step
          onStep()
        }
      }
      activeRides[id]?.update(t, active && walking)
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
        pos.y += size * (big ? 1.71 : 1.54)
        pos.project(view)
        const crowded = n > 2 && !walking
        pointer.classList.toggle('side', crowded && !portrait)
        pointer.classList.toggle('right', big && from === 0)

        const px = (w * (1 + pos.x)) / 2,
          py = (h * (1 - pos.y)) / 2 - size * 12
        pointer.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-100%)'
        pointer.hidden =
          (crowded && (portrait || reservedWidth > 0 || ix === 1)) ||
          s.phase === 'lobby' ||
          s.phase === 'over' ||
          s.phase === 'card' ||
          (el > 1.23 && walking)
      }
    })
  }
  function renderDice(ms: number, s: GameState) {
    const progress = ms / (s.move?.rollMs ?? ROLL_MS)
    die2.visible = big
    poseDie(die, big ? s.dice[0] : s.die, big ? -1 : 0, progress)
    if (big) poseDie(die2, s.dice[1], 1, progress)
    const unit = Math.min(h * (big ? 0.134 : 0.166), w * 0.214)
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
    if (hall.root.visible) {
      ocean(t, true)
      hall.update(t)
      if (richShadows) shade(scene)
      else renderer.render(scene, view)
      return
    }
    if (Math.abs(az - angle) + Math.abs(el - elevation) + Math.abs(zoom - magnify) > 0.00015) {
      az += (angle - az) * alpha
      el += (elevation - el) * alpha
      zoom += (magnify - zoom) * alpha
      frameScene()
    }
    ocean(t)
    village.update(t)
    board?.update(t)
    animateReward(t)
    const elapsed = state?.move ? Math.max(0, state.now - state.move.at + now - received) : 0
    if (state) updatePieces(state, t, elapsed)
    else pieces.forEach((p) => (p.visible = false))
    if (richShadows) shade(scene)
    else renderer.render(scene, view)
    if (state?.phase === 'moving' && elapsed < (state.move?.rollMs ?? ROLL_MS)) renderDice(elapsed, state)
    drawCard(state?.phase === 'card' ? state.card : null, renderer, view, t, w, h, centerX, centerY)
  }
  requestAnimationFrame(draw)
  return { sync, icons, showHall, select, reset, toggleShading, shading: () => richShadows, top: () => elevation > 1.28 }
}
