import * as T from 'three'
import type { Tile } from '../shared/game'

export function districtLands(tiles: Tile[], id: number) {
  const selected = tiles[id]
  if (selected?.kind !== 'land') return []
  return tiles.filter((tile) => tile.kind === 'land' && tile.district === selected.district)
}

// The markers lie in the same local plane as the tile. Keep their centres
// open so the price, district band and any buildings remain unobstructed.
export function createLandFocus(
  scene: T.Object3D,
  tiles: Tile[],
  center: (id: number) => T.Vector3,
  yaw: (side: number) => number,
  width: number,
  depth: number,
) {
  function rect(inset: number) {
    const x = width / 2 - inset, y = depth / 2 - inset, r = Math.max(0.02, 0.09 - inset)
    const path = new T.Shape()
    path.moveTo(-x + r, -y)
    path.lineTo(x - r, -y)
    path.quadraticCurveTo(x, -y, x, -y + r)
    path.lineTo(x, y - r)
    path.quadraticCurveTo(x, y, x - r, y)
    path.lineTo(-x + r, y)
    path.quadraticCurveTo(-x, y, -x, y - r)
    path.lineTo(-x, -y + r)
    path.quadraticCurveTo(-x, -y, -x + r, -y)
    return path
  }
  function outline(inset: number, stroke: number, color: number) {
    const shape = rect(inset)
    shape.holes.push(rect(inset + stroke))
    const line = new T.Mesh(new T.ShapeGeometry(shape, 4), new T.MeshBasicMaterial({ color }))
    line.rotation.x = -Math.PI / 2
    return line
  }
  function marker(active: boolean) {
    const root = new T.Group()
    root.add(outline(-0.012, 0.018, active ? 0xffa500 : 0x0089c6))
    root.add(outline(0.006, 0.056, active ? 0xffda26 : 0x2ce6ff))
    root.add(outline(0.062, 0.016, 0xffffff))
    const tint = new T.Mesh(
      new T.PlaneGeometry(width - 0.14, depth - 0.14),
      new T.MeshBasicMaterial({
        color: active ? 0xffd43a : 0x23cdff, transparent: true, opacity: active ? 0.4 : 0.21, depthWrite: false,
      }),
    )
    tint.rotation.x = -Math.PI / 2
    tint.position.y = -0.052
    root.add(tint)
    if (active) {
      const arrow = new T.Shape()
      arrow.moveTo(-0.16, 0.06)
      arrow.lineTo(0, -0.045)
      arrow.lineTo(0.16, 0.06)
      arrow.lineTo(0.16, -0.042)
      arrow.lineTo(0, -0.15)
      arrow.lineTo(-0.16, -0.042)
      arrow.closePath()
      const tick = new T.Mesh(new T.ShapeGeometry(arrow), new T.MeshBasicMaterial({ color: 0xa95300 }))
      tick.rotation.x = -Math.PI / 2
      tick.position.z = depth / 2 - 0.27
      root.add(tick)
    }
    return root
  }
  const hover = new T.Group()
  hover.add(outline(0.008, 0.034, 0xffbd25))
  const selected = marker(true)
  const peer = marker(false)
  const peers: T.Group[] = []
  scene.add(hover, selected)
  hover.visible = selected.visible = false
  let active = -1
  let hovered = -1
  function place(root: T.Group, id: number) {
    root.visible = true
    root.position.copy(center(id))
    root.position.y += 0.058
    root.rotation.y = yaw(Math.floor(id / (tiles.length / 4)))
  }
  function highlightLand(id: number) {
    hovered = id
    const land = tiles[id]?.kind === 'land'
    hover.visible = land && tiles[active]?.district !== tiles[id].district
    if (hover.visible) place(hover, id)
    return land
  }
  function select(id: number) {
    active = id
    selected.visible = false
    for (const item of peers) item.visible = false
    let count = 0
    for (const tile of districtLands(tiles, id)) {
      if (tile.id === id) place(selected, id)
      else {
        if (!peers[count]) {
          peers.push(peer.clone())
          scene.add(peers[count])
        }
        place(peers[count++], tile.id)
      }
    }
    highlightLand(hovered)
  }
  return { highlightLand, select }
}
