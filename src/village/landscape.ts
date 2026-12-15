import * as T from 'three'
import { Contacts, Model, type P, type XZ } from './model'

const sand = 0xf6c577
const grass = 0x90d952
const warmPath = 0xffde93

function terrace(m: Model, size: number, top: number, height: number, tint: number) {
  const r = 0.28,
    h = size / 2 - 0.033
  const shape = new T.Shape()
  shape.moveTo(-h + r, -h)
  shape.lineTo(h - r, -h)
  shape.quadraticCurveTo(h, -h, h, -h + r)
  shape.lineTo(h, h - r)
  shape.quadraticCurveTo(h, h, h - r, h)
  shape.lineTo(-h + r, h)
  shape.quadraticCurveTo(-h, h, -h, h - r)
  shape.lineTo(-h, -h + r)
  shape.quadraticCurveTo(-h, -h, -h + r, -h)
  const geo = new T.ExtrudeGeometry(shape, {
    depth: height - 0.066,
    bevelSegments: 3,
    curveSegments: 5,
    bevelSize: 0.033,
    bevelThickness: 0.033,
  })
  m.add(geo, tint, [0, top - height + 0.033, 0], undefined, [-Math.PI / 2, 0, 0])
}

// Each level of the coast is sampled from the same contour, displaced along its normal.
function contour(m: Model, anchors: XZ[], layers: [number, number, number][]) {
  const spline = new T.CatmullRomCurve3(
    anchors.map(([x, z]) => new T.Vector3(x, 0, z)),
    true,
  )
  const points: T.Vector3[] = [],
    normals: T.Vector3[] = []
  for (let k = 0; k < anchors.length * 6; k++) {
    const t = k / (anchors.length * 6)
    const tangent = spline.getTangent(t)
    points.push(spline.getPoint(t))
    normals.push(new T.Vector3(tangent.z, 0, -tangent.x))
  }
  for (const [offset, elev, tint] of layers) {
    const shape = new T.Shape(
      points.map((p, i) => new T.Vector2(p.x + normals[i].x * offset, -p.z - normals[i].z * offset)),
    )
    m.add(new T.ShapeGeometry(shape), tint, [0, elev, 0], undefined, [-Math.PI / 2, 0, 0])
  }
}

function bridge(m: Model, contacts: Contacts) {
  contacts.at(0, 0.035, 0.39, 1.04, 0.68, 0.32)
  const wood = 0xb46431
  const plank = 0xf9ad54
  m.local([0, 0, 0.39], 0.07, () => {
    const arch = (x: number) => 0.28 - 0.29 * x * x
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.154
      m.box([x, arch(x), 0], [0.148, 0.085, 0.73], i % 2 ? plank : 0xe69246, 0.017, [0, 0, -0.54 * x])
    }
    for (const z of [-0.324, 0.324]) {
      for (let i = -2; i <= 2; i++) {
        const x = 0.39 * i
        m.post([x, -0.002, z], [x, arch(x) + 0.35, z], 0.052, wood)
        m.post([x, arch(x) + 0.24, z], [x, arch(x) + 0.305, z], 0.06, 0xffe6ac)
        m.ball([x, arch(x) + 0.35, z], [0.06, 0.034, 0.06], plank)
        if (i === 2) break
        m.post([x, arch(x) + 0.2, z], [x + 0.39, arch(x + 0.39) + 0.2, z], 0.033, plank)
        m.post([x, arch(x) - 0.069, z], [x + 0.39, arch(x + 0.39) - 0.069, z], 0.056, wood)
      }
    }
  })
}

function frond(length: number, height: number, drop: number) {
  const pos: number[] = [],
    idx: number[] = []
  const widths = [0.02, 0.089, 0.134, 0.15, 0.128, 0.083, 0]
  for (let i = 0; i < widths.length; i++) {
    const t = i / (widths.length - 1)
    const y = height * Math.sin(t * Math.PI) - drop * t * t
    const w = widths[i]
    pos.push(-w, y, length * t, 0, y + w * 0.47, length * t, w, y, length * t, 0, y - w * 0.18, length * t)
    if (!i) continue
    for (let j = 0; j < 4; j++) {
      const a = (i - 1) * 4 + j
      const b = (i - 1) * 4 + ((j + 1) % 4)
      idx.push(a, a + 4, b, b, a + 4, b + 4)
    }
  }
  const leaf = new T.BufferGeometry()
  leaf.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  leaf.setIndex(idx)
  leaf.computeVertexNormals()
  return leaf
}

const lowLeaf = frond(0.64, 0.14, 0.305)
const highLeaf = frond(0.53, 0.212, 0.07)
export function palm(m: Model) {
  let bottom: P = [0, -0.018, 0]
  for (let i = 1; i <= 8; i++) {
    const y = i * 0.151
    const end: P = [0.125 * y * y, y, 0.044 * y]
    m.post(bottom, end, 0.115 - i * 0.006, i % 2 ? 0xc77a34 : 0xe68d41, 0.128 - i * 0.006, 9)
    bottom = end
  }
  for (let i = 0; i < 6; i++) {
    const az = (i * Math.PI) / 3
    m.add(lowLeaf, i % 2 ? 0x27af4a : 0x16a764, bottom, undefined, [0, az, 0])
    m.add(highLeaf, i % 2 ? 0x94d934 : 0x5acb3d, bottom, undefined, [0, az + 0.52, 0])
  }
  for (let i = 0; i < 3; i++) {
    m.ball(
      [bottom[0] + Math.sin(i * 2) * 0.094, bottom[1] - 0.062, bottom[2] + Math.cos(i * 2) * 0.094],
      [0.079, 0.095, 0.079],
      i === 1 ? 0xffb92e : 0xf7952e,
    )
  }
}

export function shrub(
  m: Model,
  c: Contacts,
  x: number,
  z: number,
  size: number,
  tint: number,
  flowers = 0,
  y = 0.01,
) {
  c.at(x, y + 0.008, z, size * 1.67, size * 1.31)
  m.local(
    [x, y, z],
    x + z,
    () => {
      m.ball([0, 0.44, 0], [0.9, 0.81, 0.88], tint)
      m.ball([0.61, 0.3, 0.24], [0.62, 0.68, 0.61], tint)
      m.ball([-0.52, 0.24, 0.58], [0.68, 0.53, 0.59], tint)
      if (flowers) {
        for (const [dx, dy, dz] of [
          [0.45, 1.05, 0.36],
          [-0.31, 0.78, 0.78],
          [-0.1, 1.2, -0.13],
        ]) {
          m.ball([dx, dy, dz], [0.17, 0.155, 0.17], flowers)
        }
      }
    },
    size,
  )
}

export function landscape(m: Model, c: Contacts) {
  terrace(m, 7.7, -0.072, 0.108, sand)
  terrace(m, 7.63, 0, 0.09, grass)

  // Sunlit patchwork in the grass and small cobbled trails.
  for (const [x, z, a, b] of [
    [-2.35, -2.68, 1.13, 0.82],
    [-0.97, -3.16, 0.77, 0.33],
    [2.23, -2.41, 1.37, 1.08],
    [2.84, 2.04, 0.8, 1.37],
    [-2.87, 1.75, 0.79, 1.26],
    [-2.67, 3.08, 0.96, 0.53],
    [-3.13, -0.1, 0.56, 0.82],
  ]) {
    m.oval(x, 0.002, z, a, b, 0xa1e45a)
  }
  contour(
    m,
    [
      [-1.35, 0.42],
      [-0.61, 0.12],
      [-0.63, 0.69],
      [-1.09, 0.83],
      [-1.52, 1.2],
      [-2.04, 1.98],
      [-2.22, 2.78],
      [-2.66, 3.4],
      [-2.94, 3.28],
      [-2.67, 2.52],
      [-2.46, 1.71],
      [-1.96, 0.93],
    ],
    [
      [0.025, 0.006, 0xdeb060],
      [0, 0.009, warmPath],
    ],
  )
  contour(
    m,
    [
      [0.61, 0.05],
      [0.99, -0.26],
      [1.17, -1.11],
      [1.68, -2.32],
      [2.26, -2.1],
      [2.69, -0.55],
      [3.47, 0.44],
      [3.37, 1.28],
      [2.81, 1.63],
      [2.46, 2.74],
      [1.58, 3.19],
      [1.12, 2.91],
      [1.29, 1.85],
      [1.14, 0.88],
      [0.64, 0.62],
    ],
    [
      [0.032, 0.006, 0xe2b267],
      [0, 0.009, warmPath],
    ],
  )
  for (const [x, z] of [
    [-2.57, 2.96],
    [-2.43, 2.53],
    [-2.15, 1.91],
    [-1.65, 1.17],
    [-1.22, 0.74],
    [1.16, 0.33],
    [1.74, 0.44],
    [2.23, 0.82],
    [1.56, 2.82],
    [2.05, 2.85],
    [2.63, 1.25],
    [2.88, 0.98],
  ]) {
    m.oval(x, 0.012, z, 0.105, 0.061, 0xffedb9)
    m.oval(x - 0.079, 0.012, z + 0.093, 0.052, 0.04, 0xf7bd6e)
  }

  // Sandy beach, shallow shelf, and deeper lagoon.
  contour(
    m,
    [
      [-0.17, -3.42],
      [0.31, -3.15],
      [0.4, -2.38],
      [0.23, -1.74],
      [0.64, -0.92],
      [0.43, 0.33],
      [0.75, 1.09],
      [0.71, 1.73],
      [0.85, 2.6],
      [0.38, 3.17],
      [-0.24, 3.35],
      [-1.06, 3.2],
      [-1.69, 2.72],
      [-1.59, 2.05],
      [-1.14, 1.6],
      [-0.44, 1.31],
      [-0.53, 0.57],
      [-0.26, -0.57],
      [-0.54, -1.56],
      [-0.36, -2.43],
      [-0.57, -2.97],
    ],
    [
      [0.168, 0.014, 0xf4bf6d],
      [0.14, 0.017, 0xffe59b],
      [0.059, 0.02, 0xfff6c6],
      [0, 0.023, 0x72ebd8],
      [-0.1, 0.026, 0x28d9da],
      [-0.21, 0.029, 0x14bdda],
    ],
  )
  for (const [x, z, s] of [
    [-0.32, 2.98, 0.22],
    [0.39, 2.35, 0.125],
    [-1.12, 2.28, 0.16],
    [-0.28, 1.83, 0.137],
    [0.39, 1.52, 0.088],
    [0.15, -0.44, 0.114],
    [-0.136, -1.77, 0.128],
    [-0.14, -2.91, 0.106],
  ]) {
    m.oval(x, 0.033, z, s, 0.023, 0x98ffed)
    m.oval(x + 0.15, 0.033, z + 0.071, s * 0.46, 0.016, 0x98ffed)
  }
  bridge(m, c)

  for (const [x, z, h, r] of [
    [-2.92, -2.27, 1.33, 1.1],
    [-3.05, -1.93, 0.92, -1.2],
    [2.94, -2.52, 1.27, -1],
    [3.08, 1.93, 0.96, -0.6],
    [-2.98, 1.92, 1.22, 1.7],
    [-3.09, 2.25, 0.77, -1.7],
    [0.59, -2.96, 0.94, -0.72],
  ]) {
    c.at(x, 0.011, z, h * 0.42, h * 0.36, 0.44)
    m.local([x, 0, z], r, () => palm(m), h)
  }

  // The plant clusters deliberately leave clear grass between the landmarks.
  for (const [x, z, r, flower] of [
    [-3.14, 2.76, 0.34, 0xfff8db],
    [-2.9, 1.45, 0.26, 0xff9851],
    [-3.34, 1.87, 0.21, 0],
    [-3.06, -1.69, 0.28, 0],
    [-2.71, -2.52, 0.36, 0xf85754],
    [-2.24, -2.78, 0.23, 0],
    [-1.35, -2.78, 0.39, 0xffeb53],
    [-0.99, -2.56, 0.19, 0],
    [0.63, -2.33, 0.267, 0],
    [1.27, -3.15, 0.27, 0xfff6d8],
    [2.9, -2.91, 0.36, 0xffcc45],
    [3.23, -2.08, 0.23, 0],
    [3.32, -0.98, 0.25, 0xffef9c],
    [3.27, 1.64, 0.23, 0xfe7772],
    [3.16, 2.28, 0.27, 0],
    [2.85, 2.91, 0.24, 0xffe83e],
    [1.02, 3.11, 0.188, 0],
    [0.93, 1.34, 0.22, 0xffec6d],
    [-1.23, 1.31, 0.17, 0xffed6a],
    [-0.95, 1.18, 0.145, 0],
    [-1.72, 3.07, 0.237, 0xffffff],
    [-2.09, 3.25, 0.155, 0],
    [-3.24, 0.21, 0.265, 0xffd842],
  ]) {
    shrub(m, c, x, z, r, x * z > 0 ? 0x55c739 : 0x2fb454, flower)
  }
  for (const [x, z] of [
    [-3.31, 3.32],
    [-1.4, 3.42],
    [0.59, 3.36],
    [-3.33, -2.93],
    [-1.93, -3.27],
    [-3.36, 0.89],
    [3.3, 3.21],
    [2.33, 3.33],
    [3.42, -1.44],
    [0.74, -1.95],
    [0.51, -3.37],
  ]) {
    for (let i = -1; i <= 1; i++) {
      m.ball(
        [x + i * 0.05, 0.068, z],
        [0.034, 0.105 - 0.019 * Math.abs(i), 0.033],
        i === 0 ? 0x469e45 : 0x61b941,
        [0, 0, -i * 0.65],
      )
    }
  }
}
