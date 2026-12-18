import * as T from 'three'
import { createLandFocus } from './landFocus'
import { createBandNames } from './tileNames'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { FontLoader, type FontData } from 'three/addons/loaders/FontLoader.js'
import fontData from 'three/examples/fonts/helvetiker_bold.typeface.json'
import { COLORS, DISTRICTS, TILES, type GameState } from '../shared/game'
import {
  bake,
  bead,
  box,
  coin,
  cream,
  cylinder,
  gold,
  group,
  honey,
  hoop,
  house,
  link,
  navy,
  red,
  relief,
  snow,
  solid,
} from './toys'

export const HEIGHT = 0.18,
  EDGE = 4.83,
  SPACING = 1.3
const landWidth = 1.245, landDepth = 1.81
const strip = {
  width: 1.176, height: 0.087, depth: 0.403, y: 0.008, z: -0.645,
  yaw: (side: number) => (side * Math.PI) / 2,
}
export function tileCenter(i: number) {
  const n = i % 7,
    along = n === 0 ? -EDGE : (n - 3.5) * SPACING
  return new T.Vector3(along, HEIGHT, EDGE).applyAxisAngle(
    new T.Vector3(0, 1, 0),
    (Math.floor(i / 7) * Math.PI) / 2,
  )
}
const font = new FontLoader().parse(fontData as unknown as FontData)
function letters(parent: T.Group, word: string, size: number, color: number, height = 0.025, bevel = 0.006) {
  const geo = new TextGeometry(word, {
    font,
    size,
    depth: height,
    curveSegments: 5,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  })
  geo.center()
  return solid(parent, geo, color)
}
function treasure(parent: T.Group) {
  box(parent, 0.91, 0.46, 0.66, 0.065, 0xa84a16, 0, 0.23)
  const lid = cylinder(parent, 0.33, 0.91, 0xde6521, 0, 0.425)
  lid.rotation.z = Math.PI / 2
  for (const x of [-0.37, 0.37]) {
    cylinder(parent, 0.345, 0.112, gold, x, 0.43).rotation.z = Math.PI / 2
    box(parent, 0.11, 0.46, 0.686, 0.022, honey, x, 0.24)
  }
  box(parent, 0.925, 0.065, 0.7, 0.023, 0xffc120, 0, 0.43)
  box(parent, 0.246, 0.233, 0.132, 0.025, gold, 0, 0.419, 0.344)
  cylinder(parent, 0.052, 0.035, navy, 0, 0.425, 0.417).rotation.x = Math.PI / 2
  box(parent, 0.925, 0.07, 0.69, 0.022, 0xffc331, 0, 0.055)
}
function anchor(parent: T.Group) {
  const g = group(parent, 0, 0.1)
  g.rotation.x = -Math.PI / 2
  const color = snow
  hoop(g, 0.184, 0.069, color, 0, 0.43)
  box(g, 0.144, 0.845, 0.14, 0.052, color, 0, -0.118)
  box(g, 0.744, 0.142, 0.148, 0.052, color, 0, 0.12)
  const path = new T.CatmullRomCurve3(
    [
      [-0.529, -0.138],
      [-0.41, -0.391],
      [0, -0.585],
      [0.41, -0.391],
      [0.529, -0.138],
    ].map(([x, y]) => new T.Vector3(x, y, 0)),
  )
  solid(g, new T.TubeGeometry(path, 25, 0.082, 10, false), color)
  for (const d of [-1, 1]) {
    relief(
      g,
      [
        [-0.15, -0.11],
        [0.15, -0.11],
        [0, 0.14],
      ],
      0.105,
      0.025,
      color,
      0.517 * d,
      -0.146,
      -0.048,
    ).rotation.z = -d * 0.247
  }
}
function shop(parent: T.Group) {
  const g = group(parent)
  box(g, 1.2, 0.48, 0.757, 0.05, 0xa85826, 0, 0.245)
  box(g, 1.245, 0.096, 0.824, 0.034, 0xf8a944, 0, 0.5)
  for (const s of [-1, 1]) box(g, 0.072, 0.91, 0.07, 0.015, cream, s * 0.534, 0.688, -0.098)
  for (let i = -3; i <= 3; i++) {
    const color = i % 2 ? red : snow
    box(g, 0.204, 0.113, 1, 0.036, color, i * 0.2, 1.11).rotation.x = 0.2
    bead(g, i * 0.2, 0.994, 0.454, 0.104, 0.119, 0.055, color)
  }
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1])
      bead(g, (i - 2) * 0.218, 0.616, s * 0.144, 0.11, 0.108, 0.11, [red, gold, 0x84cf20][i % 3])
}
function amusement(parent: T.Group) {
  for (const d of [-1, 1])
    for (const z of [-0.12, 0.12]) link(parent, [d * 0.426, 0.049, z], [0, 0.83, 0], 0.055, cream)
  box(parent, 1.1, 0.119, 0.59, 0.05, 0xfe4967, 0, 0.059)
  const wheel = group(parent, 0, 0.83, 0.085)
  hoop(wheel, 0.66, 0.046, red)
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i,
      x = 0.636 * Math.cos(a),
      y = 0.636 * Math.sin(a)
    link(wheel, [0, 0, 0], [x, y, 0], 0.025, snow)
    bead(wheel, x, y, 0.06, 0.134, 0.134, 0.125, [0xff5139, gold, 0x23b8fe, 0xfe8180][i % 4])
  }
  cylinder(wheel, 0.156, 0.117, gold, 0, 0, 0.076).rotation.x = Math.PI / 2
  return bake(wheel)
}

export function createBoard(scene: T.Scene) {
  const base = group(scene)
  box(base, 11.66, 0.42, 11.66, 0.209, 0xcf7d35, 0, -0.411)
  box(base, 11.72, 0.246, 11.72, 0.115, 0xffbf58, 0, -0.25)
  box(base, 11.65, 0.141, 11.65, 0.067, 0xffdf8b, 0, -0.149)
  box(base, 11.56, 0.105, 11.56, 0.05, 0xc68345, 0, -0.11)
  bake(base)
  const { highlightLand, select } = createLandFocus(scene, TILES, tileCenter, strip.yaw, landWidth, landDepth)
  const updateNames = createBandNames(scene, TILES, DISTRICTS, tileCenter, strip)
  const spaces: T.Group[] = [],
    labels: T.Group[] = [],
    specials: T.Group[] = [],
    targets: T.Mesh[] = []
  const coins = coin()
  let wheel: T.Group
  for (const tile of TILES) {
    const i = tile.id,
      side = Math.floor(i / 7),
      corner = i % 7 === 0
    const tint =
      tile.kind === 'land'
        ? 0xfff9e7
        : (
            {
              start: 0xff6950,
              chance: 0xa26bfa,
              harbor: 0x34bcff,
              tax: 0xff8857,
              bonus: 0xffc226,
              market: 0xffce38,
              park: 0x56dea6,
            } as Record<string, number>
          )[tile.kind]
    const p = group(scene)
    p.position.copy(tileCenter(i))
    spaces.push(p)
    const w = corner || side % 2 ? landDepth : landWidth,
      d = corner || !(side % 2) ? landDepth : landWidth
    const foundation = group(p)
    box(foundation, w, 0.263, d, 0.094, tint, 0, -0.145)
    box(foundation, w - 0.022, 0.115, d - 0.022, 0.057, tint, 0, -0.0575)
    if (tile.kind === 'land') {
      const band = group(foundation)
      band.rotation.y = strip.yaw(side)
      box(band, strip.width, strip.height, strip.depth, 0.043, DISTRICTS[tile.district!], 0, strip.y, strip.z)
    }
    bake(foundation)
    const target = foundation.children[0] as T.Mesh
    target.userData.tile = tile.id
    targets.push(target)
    const label = group(p),
      obj = group(p)
    labels.push(label)
    specials.push(obj)
    switch (tile.kind) {
      case 'land': {
        const digits = letters(label, String(tile.price), 0.24, 0x395371)
        digits.rotation.x = -Math.PI / 2
        digits.position.set(0, 0.024, 0.16)
        if (side % 2 === 1) {
          digits.position.set(side === 1 ? 0.18 : -0.18, 0.024, 0)
          digits.rotation.z = Math.PI * 0.5 * (side === 1 ? 1 : -1)
        } else if (side === 2) digits.position.z = -0.165
        break
      }
      case 'chance': {
        const m = letters(obj, '?', 0.756, snow, 0.101, 0.032)
        m.rotation.x = -1.28
        m.position.y = 0.21
        break
      }
      case 'bonus':
        treasure(obj)
        obj.rotation.y = -0.21
        break
      case 'harbor':
        anchor(obj)
        obj.rotation.y = -0.29
        break
      case 'tax':
        for (let i = 0; i < 4; i++) {
          const c = coins.clone()
          c.scale.setScalar(0.642)
          c.rotation.x = -Math.PI / 2
          c.position.set(-0.165, 0.09 + i * 0.133, 0)
          obj.add(c)
        }
        {
          const c = coins.clone()
          c.scale.setScalar(0.751)
          c.rotation.set(-0.75, 0.31, -0.11)
          c.position.set(0.297, 0.359, 0.1)
          obj.add(c)
        }
        break
      case 'market':
        shop(obj)
        obj.rotation.y = 0.19
        break
      case 'park':
        wheel = amusement(obj)
        obj.rotation.y = 0.34
        break
      case 'start': {
        const arrow = relief(
          obj,
          [
            [-0.66, -0.137],
            [0.12, -0.137],
            [0.12, -0.396],
            [0.678, 0],
            [0.12, 0.396],
            [0.12, 0.137],
            [-0.66, 0.137],
          ],
          0.026,
          0.023,
          snow,
        )
        arrow.position.y = 0.023
        arrow.rotation.x = -Math.PI / 2
        break
      }
    }
    if (obj.children.length && tile.kind !== 'park') bake(obj)
  }
  const buildingTypes = COLORS.map(() => new Map<number, T.Group>())
  const buildings = new Map<number, T.Group>()
  const occupied = new Map<number, number>()
  const spawn = new Map<number, number>()
  const hover = group(scene)
  box(
    hover,
    1,
    0.052,
    1,
    0.026,
    new T.MeshBasicMaterial({ color: 0xffe474, transparent: true, opacity: 0.33, depthWrite: false }),
  )
  hover.visible = false
  function highlight(id: number) {
    hover.visible = !highlightLand(id) && id >= 0
    if (!hover.visible) return
    hover.position.copy(spaces[id].position)
    hover.position.y += 0.05
    const side = Math.floor(id / 7)
    hover.scale.set(id % 7 === 0 || side % 2 ? 1.8 : 1.24, 1, id % 7 === 0 || side % 2 === 0 ? 1.8 : 1.24)
  }
  function sync(state: GameState) {
    occupied.clear()
    for (const p of state.players) if (!p.out) occupied.set(p.position, (occupied.get(p.position) ?? 0) + 1)
    for (const tile of TILES) {
      const id = tile.id,
        a = state.properties[id],
        current = buildings.get(id)
      if (current && (!a || current.userData.level !== a.level || current.userData.owner !== a.owner)) {
        current.removeFromParent()
        buildings.delete(id)
      }
      labels[id].visible = !a
      if (a && !buildings.has(id)) {
        if (!buildingTypes[a.owner].has(a.level))
          buildingTypes[a.owner].set(a.level, house(COLORS[a.owner], a.level))
        const model = buildingTypes[a.owner].get(a.level)!.clone()
        model.userData = { ...a }
        model.rotation.y = -0.15
        spaces[id].add(model)
        buildings.set(id, model)
        spawn.set(id, performance.now() / 1000)
      }
    }
  }
  function update(time: number) {
    wheel.rotation.z = time * 0.26
    specials.forEach((o, id) => {
      const taken = occupied.has(id)
      const object = buildings.get(id) ?? o
      const birth = time - (spawn.get(id) ?? -5)
      const k = birth < 0.44 ? Math.max(0, 1 - Math.pow(1 - birth / 0.44, 2) * Math.cos(10 * birth)) : 1
      const count = occupied.get(id) ?? 0
      const side = Math.floor(id / 7) % 2 === 1 && id % 7 !== 0
      const scale = taken ? (id === 0 ? 0.43 : count > 2 ? 0.4 : 0.59) : 1
      object.scale.setScalar(scale * k)
      object.position.x = taken ? (id === 0 ? 0.27 : side ? 0.55 : count === 1 ? 0.23 : 0) : 0
      object.position.z = taken ? (id === 0 ? 0.717 : side ? 0.248 : count > 2 ? 0.662 : 0.562) : 0
    })
  }
  return { targets, highlight, select, sync, update, updateNames }
}
