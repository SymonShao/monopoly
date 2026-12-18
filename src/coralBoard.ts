import * as T from 'three'
import { createLandFocus } from './landFocus'
import { createBandNames } from './tileNames'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { FontLoader, type FontData } from 'three/addons/loaders/FontLoader.js'
import fontData from 'three/examples/fonts/helvetiker_bold.typeface.json'
import { CORAL_COLORS, CORAL_TILES, type GameState, type Tile, type TileKind } from '../shared/game'
import { group, box, cream } from './toys'
import { Model } from './village/model'
import { deckStack, CORAL_DECKS } from './coralBoard/cards'
import { development } from './coralBoard/development'
import { landmark } from './coralBoard/landmarks'

export { CORAL_DECKS, createCardBack } from './coralBoard/cards'

const HEIGHT = 0.18,
  EDGE = 5.025,
  SPACING = 0.95
const landWidth = 0.896, landDepth = 1.55
const strip = {
  width: 0.813, height: 0.073, depth: 0.347, y: 0.006, z: -0.543,
  yaw: (side: number) => (-side * Math.PI) / 2,
}
const AXIS = new T.Vector3(0, 1, 0)
const font = new FontLoader().parse(fontData as unknown as FontData)
const tones: Partial<Record<TileKind, number>> = {
  start: 0xff5e52,
  chest: 0xffc325,
  bottle: 0x328ff3,
  tax: 0xff8550,
  hub: 0x2ac1da,
  utility: 0x58d7a4,
  storm: 0x7764d0,
  reef: 0x38c8fb,
  beach: 0x53dba4,
}

export function coralCenter(i: number) {
  const n = i % 10
  return new T.Vector3(n === 0 ? EDGE : (5 - n) * SPACING, HEIGHT, EDGE).applyAxisAngle(
    AXIS,
    (-Math.floor(i / 10) * Math.PI) / 2,
  )
}

function shape(id: number) {
  const side = Math.floor(id / 10)
  const corner = id % 10 === 0
  const vertical = side % 2 === 1 && !corner
  const width = corner ? 1.49 : vertical ? landDepth : landWidth
  const depth = corner ? 1.49 : vertical ? landWidth : landDepth
  return { side, corner, vertical, width, depth }
}

const labels = new Map<string, T.Mesh>()
function price(tile: Tile) {
  const fee = tile.kind === 'tax'
  const text = fee ? '-' + tile.fee : String(tile.price)
  const plain = tile.kind === 'land'
  const key = [text, plain].join('/')
  if (!labels.has(key)) {
    const m = new Model()
    const geo = new TextGeometry(text, {
      font,
      size: plain ? 0.267 : fee ? 0.195 : 0.211,
      depth: 0.017,
      curveSegments: 4,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.005,
      bevelSegments: 1,
    })
    geo.center()
    if (!plain) m.box([0, 0.022, 0], [0.752, 0.055, 0.358], cream, 0.027)
    m.add(geo, fee ? 0xab3824 : 0x274367, [0, plain ? 0.03 : 0.074, 0], undefined, [-1.45, 0, 0])
    labels.set(key, m.mesh('标价 ' + text))
  }
  return labels.get(key)!.clone()
}

function boardBase() {
  const m = new Model()
  m.box([0, -0.411, 0], [11.66, 0.42, 11.66], 0xc27230, 0.199)
  m.box([0, -0.25, 0], [11.72, 0.246, 11.72], 0xffb741, 0.112)
  m.box([0, -0.149, 0], [11.65, 0.141, 11.65], 0xffdf8b, 0.067)
  m.box([0, -0.11, 0], [11.56, 0.105, 11.56], 0xc68345, 0.05)
  for (const tile of CORAL_TILES) {
    const { x, z } = coralCenter(tile.id)
    const { width, depth, side } = shape(tile.id)
    const color = tones[tile.kind] ?? 0xfffaea
    m.box([x, HEIGHT - 0.147, z], [width, 0.261, depth], color, 0.093)
    m.box([x, HEIGHT - 0.055, z], [width - 0.016, 0.11, depth - 0.016], color, 0.054)
    if (tile.kind === 'land') {
      m.local([x, HEIGHT, z], strip.yaw(side), () => {
        const district = new T.Color(CORAL_COLORS[tile.district!]).getHex()
        m.box([0, strip.y, strip.z], [strip.width, strip.height, strip.depth], district, 0.036)
      })
    }
  }
  return m.mesh('珊瑚岛环海棋盘')
}

// Picking uses light box proxies. All 40 tile bases can therefore share one draw call.
const unitBox = new T.BoxGeometry()
const invisible = new T.MeshBasicMaterial({ visible: false })
function hitbox(parent: T.Group, id: number, width: number, depth: number, height: number, y: number) {
  const target = new T.Mesh(unitBox, invisible)
  target.scale.set(width, height, depth)
  target.position.y = y
  target.userData.tile = id
  parent.add(target)
  return target
}

export function createCoralBoard(scene: T.Scene | T.Group) {
  scene.add(boardBase())
  const { highlightLand, select } = createLandFocus(scene, CORAL_TILES, coralCenter, strip.yaw, landWidth, landDepth)
  const updateNames = createBandNames(scene, CORAL_TILES, CORAL_COLORS, coralCenter, strip)
  const targets: T.Mesh[] = []
  const animations: ((t: number) => void)[] = []
  const spaces = CORAL_TILES.map((tile) => {
    const { id } = tile
    const p = group(scene)
    p.name = tile.name
    p.position.copy(coralCenter(id))
    const layout = shape(id)
    const { side, vertical, width, depth } = layout
    const tileHit = hitbox(p, id, width, depth, 0.313, -0.115)
    targets.push(tileHit)
    const objects = group(p)
    // Tall roofs and landmark tops can project over a neighboring tile.
    // Include their actual silhouettes in the hit test at every viewing angle.
    const baseHit = tileHit.raycast.bind(tileHit)
    tileHit.raycast = (ray, hits) => {
      baseHit(ray, hits)
      const start = hits.length
      objects.traverseVisible((child) => {
        if (child instanceof T.Mesh) child.raycast(ray, hits)
      })
      for (let i = start; i < hits.length; i++) hits[i].object = tileHit
    }
    const mark = landmark(tile)
    const caption = tile.price || tile.kind === 'tax' ? price(tile) : undefined
    const sign = side === 1 ? -1 : 1
    if (caption) {
      const offset = tile.kind === 'land' ? 0.162 : vertical ? 0.352 : side === 2 ? 0.261 : 0.475
      caption.position.set(
        vertical ? sign * offset : 0,
        0,
        vertical ? 0 : side === 2 && tile.kind === 'land' ? -offset : offset,
      )
      p.add(caption)
    }
    if (mark) {
      objects.add(mark.root)
      animations.push(...mark.animate)
      if (caption)
        mark.root.position.set(
          vertical ? -sign * 0.332 : 0,
          0,
          vertical ? 0.078 : side === 2 ? -0.291 : -0.128,
        )
      else if (tile.kind === 'bottle' && side === 0) mark.root.position.z = 0.183
    }
    return {
      tile,
      layout,
      p,
      objects,
      caption,
      sign,
      occupied: 0,
      building: undefined as T.Mesh | undefined,
      birth: -Infinity,
    }
  })

  let pointer = -1
  for (const kind of ['bottle', 'chest'] as const) {
    const { stack, top } = deckStack(kind)
    const id = kind === 'bottle' ? -2 : -3
    scene.add(stack)
    targets.push(hitbox(stack, id, 0.937, 1.204, 0.439, 0.429))
    animations.push((t) => {
      const lift = pointer === id ? 0.123 + 0.024 * Math.sin(t * 4) : 0
      top.position.y += (CORAL_DECKS[kind].y + lift - top.position.y) * 0.18
    })
  }

  const hover = group(scene)
  const glow = box(
    hover,
    1,
    0.06,
    1,
    0.03,
    new T.MeshBasicMaterial({ color: 0xffeb68, transparent: true, opacity: 0.35, depthWrite: false }),
  )
  glow.castShadow = glow.receiveShadow = false
  hover.visible = false
  function highlight(id: number) {
    pointer = id
    const space = spaces[id]
    hover.visible = !highlightLand(id) && !!space
    if (!hover.visible) return
    hover.position.copy(space.p.position)
    hover.position.y += 0.054
    hover.scale.set(space.layout.width, 1, space.layout.depth)
  }

  let clock = 0
  function sync(state: GameState) {
    for (const space of spaces) space.occupied = 0
    for (const player of state.players) if (!player.out) spaces[player.position].occupied++
    for (const space of spaces) {
      const { tile, objects, building, layout, caption, sign } = space
      const property = state.properties[tile.id]
      if (caption) caption.visible = !property && !space.occupied
      if (
        building &&
        (!property ||
          property.owner !== building.userData.owner ||
          property.level !== building.userData.level ||
          !!property.mortgaged !== !!building.userData.mortgaged)
      ) {
        building.removeFromParent()
        space.building = undefined
      }
      if (!property || space.building) continue
      const model = development(property, layout.vertical)
      if (tile.kind === 'land') {
        const offset = 0.174
        model.position.set(
          layout.vertical ? sign * offset : 0,
          0,
          layout.vertical ? 0 : layout.side === 2 ? -offset : offset,
        )
      } else {
        model.position.set(
          layout.vertical ? sign * 0.367 : 0,
          0,
          layout.vertical ? 0 : layout.side === 2 ? 0.291 : 0.482,
        )
      }
      objects.add(model)
      space.building = model
      space.birth = clock
    }
  }

  function update(t: number) {
    clock = t
    for (const animate of animations) animate(t)
    for (const { tile, occupied, objects, layout, building, birth } of spaces) {
      if (!objects.children.length) continue
      if (building) {
        const growth = Math.min(1, Math.max(0, (t - birth) / 0.441))
        const k = 1 - (1 - growth) ** 2 * Math.cos(growth * 5)
        building.scale.setScalar(k * (tile.kind === 'land' ? 1 : 0.647))
        if (!building.userData.mortgaged && !building.userData.level) {
          building.rotation.y = -0.147 + 0.092 * Math.sin(t * 2.3 + tile.id)
        }
      }
      if (!occupied) {
        objects.position.set(0, 0, 0)
        objects.scale.setScalar(1)
      } else if (tile.id === 0) {
        objects.position.set(0.01, 0.009, 0.541)
        objects.scale.set(0.51, 0.524, 0.331)
      } else if (layout.corner) {
        objects.position.set(0.491, 0.01, occupied > 2 ? 0 : 0.357)
        objects.scale.setScalar(occupied > 2 ? 0.335 : 0.371)
      } else if (layout.vertical) {
        objects.position.set(0.49, 0.01, 0)
        objects.scale.setScalar(occupied > 2 ? 0.369 : 0.469)
      } else {
        objects.position.set(0, 0.01, 0.475)
        objects.scale.setScalar(occupied > 2 ? 0.362 : 0.444)
      }
    }
  }
  return { targets, highlight, select, sync, update, updateNames }
}
