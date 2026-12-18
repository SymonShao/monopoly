import * as T from 'three'
import { Model, type P, type XZ } from '../village/model'

/** Embossed enamel shapes. The contour is in XY, with +Z toward the viewer. */
export function emblem(
  m: Model,
  points: XZ[],
  at: P,
  tint: number,
  depth: number,
  bevel = 0.012,
  rotation?: P,
) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  const relief = new T.ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
  m.add(relief, tint, at, undefined, rotation)
}

export function star(m: Model, at: P, radius: number, tint: number, points = 5, rotation?: P) {
  const contour: XZ[] = []
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points,
      r = i % 2 ? radius * 0.41 : radius
    contour.push([Math.sin(angle) * r, Math.cos(angle) * r])
  }
  emblem(m, contour, at, tint, 0.014, 0.004, rotation)
}

export function ring(m: Model, at: P, radius: number, tube: number, tint: number, rotate?: P) {
  m.add(new T.TorusGeometry(radius, tube, 6, 24), tint, at, undefined, rotate)
}
