import * as T from 'three'
import { Contacts, Model } from './model'
import { shrub } from './landscape'

const ivory = 0xfff7dc
const gold = 0xffb416
const navy = 0x205078
const red = 0xf73624
const trim = 0xb6242b
const sea = 0x039eb5
const x = -1.61,
  z = -0.79
const pavilionY = 2.5

function lookout(m: Model) {
  const shaft = (y: number, height: number, radius: number, tint: number, top = radius) =>
    m.post([0, y, 0], [0, y + height, 0], radius, tint, top, 32)
  shaft(0.478, 0.129, 0.68, 0xe7ae77, 0.635)
  shaft(0.565, 0.081, 0.633, ivory)
  // Tapered, continuous enamel stripes.
  for (let i = 0; i < 4; i++) {
    shaft(0.64 + i * 0.393, 0.394, 0.592 - 0.043 * i, i % 2 ? ivory : red, 0.592 - 0.043 * (i + 1))
  }
  shaft(2.197, 0.085, 0.454, ivory, 0.548)
  shaft(2.282, 0.087, 0.547, navy, 0.652)
  shaft(2.369, 0.056, 0.652, red)
  shaft(2.425, 0.04, 0.636, ivory)
  shaft(2.462, 0.084, 0.366, navy)
  shaft(2.54, 0.467, 0.32, 0xffbd26)
  shaft(3.005, 0.074, 0.37, navy)
  shaft(3.065, 0.073, 0.48, trim)
  shaft(3.124, 0.353, 0.481, red, 0.082)
  shaft(3.45, 0.103, 0.084, navy)
  shaft(3.521, 0.309, 0.02, navy)
  m.ball([0, 3.864, 0], [0.05, 0.05, 0.05], gold)

  // Port lights face out from the cylindrical wall.
  for (const [yaw, y] of [
    [0, 1.617],
    [1.33, 1.257],
    [-1.32, 1.257],
    [Math.PI, 1.617],
  ]) {
    const r = 0.593 - (y - 0.64) * 0.109
    m.local([0, 0, 0], yaw, () => {
      m.post([0, y, r - 0.042], [0, y, r + 0.026], 0.132, ivory, 0.129, 20)
      m.post([0, y, r + 0.025], [0, y, r + 0.053], 0.103, navy, 0.103, 20)
      m.ball([-0.036, y + 0.032, r + 0.056], [0.031, 0.026, 0.011], 0x86e7ff)
    })
  }
  for (const [r, col, offset] of [
    [0.188, ivory, 0.005],
    [0.136, sea, 0.039],
  ]) {
    m.box([0, 0.773, 0.547 + offset], [r * 2, 0.32, 0.104], col)
    m.post([0, 0.93, 0.485 + offset], [0, 0.93, 0.599 + offset], r, col, r, 20)
  }
  m.ball([0.084, 0.802, 0.65], [0.026, 0.026, 0.026], gold)
  for (let i = 0; i < 2; i++)
    m.box([0, 0.535 + i * 0.047, 0.731 - i * 0.071], [0.458, 0.063, 0.175], 0xfbe8c9, 0.013)

  for (let i = 0; i < 12; i++) {
    m.local([0, 0, 0], (Math.PI * i) / 6, () => {
      m.post([0, 2.455, 0.589], [0, 2.673, 0.589], 0.017, navy)
      if (i % 2 === 1) m.post([0, 2.522, 0.314], [0, 3.025, 0.314], 0.028, navy)
    })
  }
  for (const y of [2.559, 2.67]) {
    m.add(new T.TorusGeometry(0.59, 0.017, 6, 36), navy, [0, y, 0], undefined, [Math.PI / 2, 0, 0])
  }
}

function lighthouseHill(m: Model, c: Contacts) {
  c.at(x, 0.032, z, 1.72, 1.72, 0.37)
  m.local([x, 0, z], 0, () => {
    m.post([0, 0.002, 0], [0, 0.418, 0], 1.285, 0xe3a96c, 1.073, 20)
    m.post([0, 0.369, 0], [0, 0.448, 0], 1.099, 0x76b335, 1.095, 20)
    m.post([0, 0.448, 0], [0, 0.503, 0], 1.096, 0xadce43, 1.022, 20)
    m.oval(0, 0.507, 0, 0.889, 0.859, 0xffda8e)
    m.oval(0.17, 0.511, 0.692, 0.302, 0.335, 0xffda8e)

    for (let i = 0; i < 17; i++) {
      if (i === 0 || i === 1) continue
      const a = (i * 2 * Math.PI) / 17
      const d = 1.09 + 0.081 * Math.sin(i * 11)
      m.local([Math.sin(a) * d, 0.103, Math.cos(a) * d], a, () => {
        m.ball(
          [0, 0.044, 0],
          [0.265, 0.245 + 0.079 * Math.sin(i * 6.5), 0.197],
          i % 2 ? 0xf4cf8f : 0xe6b67c,
          [0, 0, 0.33 * Math.cos(a * 5)],
        )
      })
    }
  })

  for (let i = 0; i < 6; i++) {
    m.box(
      [x + 0.21 + i * 0.036, 0.451 - i * 0.082, z + 0.923 + i * 0.128],
      [0.54, 0.138, 0.169],
      i % 2 ? 0xfae6be : 0xffefcb,
      0.025,
      [0, 0.263, 0],
    )
  }
  c.at(x, 0.515, z, 0.992, 0.927, 0.42)
  for (const [dx, dz, r] of [
    [-0.79, 0.43, 0.22],
    [0.66, -0.47, 0.221],
    [-0.44, -0.71, 0.196],
    [0.65, 0.51, 0.164],
  ])
    shrub(m, c, x + dx, z + dz, r, 0x42af44, dz > 0 ? 0xffd944 : 0, 0.508)
  for (const [dx, dz, r] of [
    [-0.39, 1.25, 0.237],
    [-0.87, 0.963, 0.245],
    [-1.27, 0.483, 0.173],
    [0.93, 0.79, 0.212],
  ])
    shrub(m, c, x + dx, z + dz, r, 0x68c23c, dx > 0 ? 0xff7054 : 0)
}

export function lighthouse(m: Model, c: Contacts, root: T.Group) {
  lighthouseHill(m, c)
  m.local([x, 0, z], 0.212, () => lookout(m))

  // The pennant swivels with the sea breeze.
  const flag = new Model()
  const shape = new T.Shape([new T.Vector2(0, 0), new T.Vector2(0.422, -0.101), new T.Vector2(0, -0.225)])
  flag.add(
    new T.ExtrudeGeometry(shape, { depth: 0.012, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }),
    gold,
    [0, 0, 0],
  )
  const pennant = flag.mesh('风向旗')
  pennant.position.set(x, 3.788, z)

  const light = new Model()
  light.ball([0, 0.28, 0.299], [0.117, 0.167, 0.054], 0xfffed5)
  light.ball([0, 0.28, -0.299], [0.117, 0.167, 0.054], 0xfffed5)
  const beacon = light.mesh('旋转灯', new T.MeshBasicMaterial({ vertexColors: true }))
  beacon.castShadow = beacon.receiveShadow = false
  beacon.position.set(x, pavilionY, z)
  root.add(pennant, beacon)
  return (t: number) => {
    pennant.rotation.y = -0.16 + Math.sin(2.05 * t) * 0.15 + Math.sin(4.35 * t) * 0.085
    beacon.rotation.y = t * 1.25
  }
}
