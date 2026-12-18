import * as T from 'three'
import type { Tile } from '../shared/game'

type Band = {
  width: number
  depth: number
  height: number
  y: number
  z: number
  yaw: (side: number) => number
}

// Print all names in one draw call. Only the ink is transparent-mapped;
// the existing rounded district strip supplies the background and lighting.
export function createBandNames(
  scene: T.Object3D,
  tiles: Tile[],
  colors: string[],
  center: (id: number) => T.Vector3,
  band: Band,
) {
  const lands = tiles.filter((tile) => tile.kind === 'land')
  const canvas = document.createElement('canvas')
  const row = 80
  const font = 64
  canvas.width = 512
  canvas.height = row * lands.length
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.font = `700 ${font}px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.fillStyle = 'white'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const vertices: number[] = []
  const inks: number[] = []
  const uv = new T.BufferAttribute(new Float32Array(lands.length * 8), 2)
  const up = new T.Vector3(0, 1, 0)
  const names = lands.map((tile, i) => {
    const yaw = band.yaw(Math.floor(tile.id / (tiles.length / 4)))
    const across = new T.Vector3(1, 0, 0).applyAxisAngle(up, yaw)
    const down = new T.Vector3(0, 0, 1).applyAxisAngle(up, yaw)
    const origin = center(tile.id).addScaledVector(down, band.z)
    origin.y += band.y + band.height / 2 + 0.002
    const textWidth = ctx.measureText(tile.name).width
    ctx.fillText(tile.name, canvas.width / 2, (i + 0.5) * row)
    const scale = Math.min((band.width - 0.072) / textWidth, (band.depth * 0.72) / font)
    const background = new T.Color(colors[tile.district!])
    const lightness = background.r * 0.2126 + background.g * 0.7152 + background.b * 0.0722
    const ink = new T.Color(lightness < 0.19 ? 0xffffff : 0x102239)
    const halfWidth = (textWidth / 2 + 2) * scale
    const halfDepth = (font / 2 + 2) * scale
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = origin.clone().addScaledVector(across, x * halfWidth).addScaledVector(down, z * halfDepth)
      vertices.push(p.x, p.y, p.z)
      inks.push(ink.r, ink.g, ink.b)
    }
    return {
      origin,
      across,
      right: origin.clone().addScaledVector(across, font * scale),
      bottom: origin.clone().addScaledVector(down, font * scale),
      du: (textWidth / 2 + 2) / canvas.width,
      v: 1 - (i + 0.5) * row / canvas.height,
    }
  })

  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 4
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(inks, 3))
  geometry.setAttribute('uv', uv)
  const index = new T.BufferAttribute(new Uint16Array(names.length * 6), 1)
  geometry.setIndex(index)
  const material = new T.MeshBasicMaterial({
    alphaMap: map,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = '地产色条印字'
  mesh.visible = false
  scene.add(mesh)

  // Measure one projected glyph in CSS pixels whenever the camera changes.
  // Omit the whole name if either axis becomes too small to read.
  return function updateNames(camera: T.Camera, width: number, height: number, hovered: number, dragging: boolean) {
    mesh.visible = dragging || tiles[hovered]?.kind === 'land'
    if (!mesh.visible) return
    const project = (p: T.Vector3) => {
      const v = p.clone().project(camera)
      return new T.Vector2(v.x * width / 2, -v.y * height / 2)
    }
    let count = 0
    const cameraRight = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    names.forEach(({ origin, across, right, bottom, du, v }, i) => {
      if (!dragging && lands[i].id !== hovered) return
      const start = project(origin)
      const x = project(right).sub(start)
      const y = project(bottom).sub(start)
      const glyphWidth = x.length()
      if (glyphWidth < 8 || Math.abs(x.cross(y)) / glyphWidth < 8) return
      // Keep a whole edge oriented alike, even when viewed end-on.
      const flip = across.dot(cameraRight) < -0.5 ? -1 : 1
      const u = du * flip
      const dv = ((font / 2 + 2) / canvas.height) * flip
      const n = i * 4
      uv.setXY(n, 0.5 - u, v + dv)
      uv.setXY(n + 1, 0.5 + u, v + dv)
      uv.setXY(n + 2, 0.5 + u, v - dv)
      uv.setXY(n + 3, 0.5 - u, v - dv)
      index.set([n, n + 2, n + 1, n, n + 3, n + 2], count)
      count += 6
    })
    geometry.setDrawRange(0, count)
    index.needsUpdate = uv.needsUpdate = true
  }
}
