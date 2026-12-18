import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Tint = string | number | T.Material
const palette = new Map<string | number, T.MeshStandardMaterial>()
const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.79 })
export function paint(color: Tint) {
  if (color instanceof T.Material) return color
  if (!palette.has(color)) palette.set(color, new T.MeshStandardMaterial({ color, roughness: 0.78 }))
  return palette.get(color)!
}

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function solid(parent: T.Object3D, geometry: T.BufferGeometry, tint: Tint, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, paint(tint))
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
export function box(
  parent: T.Object3D,
  w: number,
  h: number,
  d: number,
  r: number,
  tint: Tint,
  x = 0,
  y = 0,
  z = 0,
) {
  return solid(parent, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), tint, x, y, z)
}
export function bead(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  tint: Tint,
) {
  const m = solid(parent, new T.SphereGeometry(1, 16, 10), tint, x, y, z)
  m.scale.set(rx, ry, rz)
  return m
}
export function cylinder(
  parent: T.Object3D,
  r: number,
  h: number,
  tint: Tint,
  x = 0,
  y = 0,
  z = 0,
  rb = r,
  n = 32,
) {
  return solid(parent, new T.CylinderGeometry(r, rb, h, n), tint, x, y, z)
}
export function hoop(parent: T.Object3D, r: number, tube: number, tint: Tint, x = 0, y = 0, z = 0) {
  return solid(parent, new T.TorusGeometry(r, tube, 8, 36), tint, x, y, z)
}
export function link(parent: T.Object3D, a: number[], b: number[], r: number, tint: Tint) {
  const dir = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
  const m = cylinder(
    parent,
    r,
    dir.length(),
    tint,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    r,
    10,
  )
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  return m
}
export function relief(
  parent: T.Object3D,
  points: number[][],
  depth: number,
  bevel: number,
  tint: Tint,
  x = 0,
  y = 0,
  z = 0,
) {
  const shape = new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)))
  return solid(
    parent,
    new T.ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 }),
    tint,
    x,
    y,
    z,
  )
}

// Bake static toy parts into one vertex-colored mesh, preserving smooth normals.
export function bake(parent: T.Group) {
  const parts: T.BufferGeometry[] = []
  parent.updateWorldMatrix(true, true)
  const worldToLocal = parent.matrixWorld.clone().invert()
  parent.traverse((child) => {
    if (!(child instanceof T.Mesh)) return
    const geo: T.BufferGeometry = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(worldToLocal, child.matrixWorld))
    geo.deleteAttribute('uv')
    if (!geo.hasAttribute('color')) {
      const c = child.material.color
      const colors = new Float32Array(geo.getAttribute('position').count * 3)
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
      geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
    parts.push(geo)
  })
  parent.clear()
  const combined = mergeGeometries(parts)
  solid(parent, combined, matte)
  return parent
}

export const cream = 0xfff6d8,
  navy = 0x1e4267,
  red = 0xff4c36,
  honey = 0xffab07,
  gold = 0xffdd34,
  snow = 0xfffef7

export function makeDie() {
  const cube = new T.Group()
  box(cube, 1, 1, 1, 0.157, snow)
  const dots = [
    [[0, 0]],
    [
      [-1, 1],
      [1, -1],
    ],
    [
      [-1, 1],
      [0, 0],
      [1, -1],
    ],
    [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ],
    [
      [-1, 1],
      [1, 1],
      [0, 0],
      [-1, -1],
      [1, -1],
    ],
    [
      [-1, 1],
      [1, 1],
      [-1, 0],
      [1, 0],
      [-1, -1],
      [1, -1],
    ],
  ]
  dots.forEach((points, i) => {
    const side = group(cube)
    side.rotation.set(...dieFaces[i])
    for (const [x, y] of points) {
      const r = i === 0 ? 0.132 : 0.084
      bead(side, x * 0.25, y * 0.25, 0.498, r, r, 0.016, i === 0 || i === 3 ? 0xf63729 : 0x213758)
    }
  })
  return bake(cube)
}
const dieFaces: [number, number, number][] = [
  [0, 0, 0],
  [0, Math.PI / 2, 0],
  [-Math.PI / 2, 0, 0],
  [Math.PI / 2, 0, 0],
  [0, -Math.PI / 2, 0],
  [0, Math.PI, 0],
]

// Pips are drawn in the local +Z plane. Undo the selected face's rotation,
// then lift its normal from +Z to +Y so any yaw keeps that number on top.
const faceUp = dieFaces.map((angles) =>
  new T.Quaternion()
    .setFromEuler(new T.Euler(-Math.PI / 2, 0, 0))
    .multiply(new T.Quaternion().setFromEuler(new T.Euler(...angles)).invert()),
)

export function poseDie(mesh: T.Object3D, value: number, lane: -1 | 0 | 1, progress: number) {
  const side = lane || -1
  const t = Math.min(1, progress / 0.53)
  const spin = (1 - t) ** 2
  const arc = (u: number) => 4 * u * (1 - u)
  const hop = t < 0.7 ? arc(t / 0.7) : 0.18 * arc((t - 0.7) / 0.3)
  mesh.rotation.set(spin * (10 + side), side * (0.28 + spin * 12), side * spin * 7, 'YXZ')
  mesh.quaternion.multiply(faceUp[value - 1])
  mesh.position.set(lane * (0.77 + 0.3 * spin + 0.16 * hop), 1.2 * hop, 0.82 * spin - 0.27 * hop)
  const scale = Math.min(1, progress / 0.11, (1 - progress) / 0.09)
  mesh.scale.setScalar(scale * (1.06 + 0.14 * hop))
}

export function coin() {
  const c = new T.Group()
  cylinder(c, 0.5, 0.16, 0xff9900).rotation.x = Math.PI / 2
  for (const side of [1, -1]) {
    cylinder(c, 0.46, 0.02, 0xffc300, 0, 0, side * 0.086).rotation.x = Math.PI / 2
    hoop(c, 0.441, 0.052, gold, 0, 0, side * 0.09)
  }
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.135 : 0.256
    return [Math.sin(a) * r, Math.cos(a) * r]
  })
  relief(c, pts, 0.016, 0.022, 0xfff282, 0, 0, 0.106)
  return bake(c)
}

export function house(color: Tint, level = 1) {
  const h = new T.Group(),
    top = 0.42 + (level - 1) * 0.27
  box(h, 0.88, 0.105, 0.79, 0.05, color, 0, 0.05)
  box(h, 0.73, top, 0.62, 0.035, cream, 0, 0.09 + top / 2)
  const gable = relief(
    h,
    [
      [-0.346, 0],
      [0.346, 0],
      [0, 0.29],
    ],
    0.59,
    0.015,
    cream,
    0,
    top + 0.075,
    -0.295,
  )
  gable.castShadow = false
  for (const side of [-1, 1]) {
    box(h, 0.614, 0.122, 0.815, 0.04, color, side * 0.211, top + 0.223, 0).rotation.z = -side * 0.661
    for (let i = 0; i < level; i++) {
      box(h, 0.135, 0.158, 0.045, 0.02, navy, side * 0.214, 0.29 + i * 0.272, 0.311)
      box(h, 0.16, 0.04, 0.067, 0.01, snow, side * 0.214, 0.21 + i * 0.272, 0.31)
      box(h, 0.045, 0.182, 0.19, 0.02, navy, side * 0.36, 0.28 + i * 0.272, 0)
    }
  }
  box(h, 0.15, 0.29, 0.054, 0.018, 0x995032, 0, 0.225, 0.317)
  bead(h, 0.044, 0.21, 0.355, 0.019, 0.019, 0.019, gold)
  box(h, 0.115, 0.25, 0.126, 0.015, 0xd65a37, 0.225, top + 0.305, -0.172)
  cylinder(h, 0.065, 0.035, navy, 0, top + 0.177, 0.32).rotation.x = Math.PI / 2
  return bake(h)
}
