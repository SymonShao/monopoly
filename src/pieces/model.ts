import * as T from 'three'
import { bake, solid } from '../toys'

export type Point = [number, number, number]
export type RideBuilder = (base: T.Group, seat: T.Group) => (time: number, moving: boolean) => void

const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.37 })
const brass = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.29, metalness: 0.2 })

/** Combine the geometry of a single rigid part, preserving the moving joints. */
export function finish(part: T.Group, metallic = false) {
  bake(part)
  const mesh = part.children[0] as T.Mesh
  mesh.material = metallic ? brass : enamel
}

export function mount(seat: T.Group, at: Point, scale: number) {
  seat.position.set(...at)
  seat.scale.setScalar(scale)
}

/** Sample a two-parameter surface. The optional tint function paints the vertices. */
export function surface(
  parent: T.Group,
  nx: number,
  ny: number,
  shape: (u: number, v: number) => Point,
  tint: number | ((u: number, v: number) => number),
  reverse = false,
) {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const color = new T.Color()
  for (let y = 0; y <= ny; y++) {
    for (let x = 0; x <= nx; x++) {
      const u = x / nx,
        v = y / ny
      vertices.push(...shape(u, v))
      color.set(typeof tint === 'function' ? tint(u, v) : tint)
      colors.push(color.r, color.g, color.b)
      if (!x || !y) continue
      const a = (nx + 1) * y + x,
        b = a - nx - 1
      if (reverse) indices.push(b - 1, a, b, a, b - 1, a - 1)
      else indices.push(b - 1, b, a, a, a - 1, b - 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  solid(parent, geometry, 0xffffff)
}

export function cord(parent: T.Group, points: Point[], radius: number, color: number, closed = false) {
  const path = new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    closed,
  )
  solid(parent, new T.TubeGeometry(path, Math.max(12, points.length * 2), radius, 7, closed), color)
}

export const tau = Math.PI * 2
