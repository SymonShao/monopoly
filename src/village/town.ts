import * as T from 'three'
import { Contacts, Model } from './model'
import { shrub } from './landscape'

const cream = 0xfff5ce
const trim = 0xfffbed
const open = 0x1f5571
const wood = 0xa4522e
const aqua = 0x01ada9
const brick = 0xe46238
const roofs = {
  clay: [0xf96232, 0xff8742, 0xb54228],
  ocean: [0x02b0b7, 0x47d3c4, 0x006b83],
  cherry: [0xf74237, 0xff6747, 0xb73221],
}

function rooftop(m: Model, style: keyof typeof roofs, wall: number, y: number) {
  const [top, ridge, edge] = roofs[style]
  const peak = new T.Shape([new T.Vector2(-0.546, 0), new T.Vector2(0.546, 0), new T.Vector2(0, 0.401)])
  m.add(
    new T.ExtrudeGeometry(peak, { depth: 0.945, bevelThickness: 0.014, bevelSize: 0.013, bevelSegments: 1 }),
    wall,
    [0, y - 0.031, -0.4725],
  )
  for (const side of [-1, 1]) {
    const tilt = -side * 0.62
    m.box([side * 0.334, y + 0.132, 0], [0.865, 0.089, 1.216], edge, 0.021, [0, 0, tilt])
    m.box([side * 0.334, y + 0.183, 0], [0.851, 0.083, 1.207], top, 0.026, [0, 0, tilt])
    for (let i = -4; i <= 4; i++) {
      m.post([side * 0.021, y + 0.448, i * 0.139], [side * 0.669, y - 0.022, i * 0.139], 0.022, ridge)
    }
    m.post([0, y + 0.388, 0.602], [side * 0.68, y - 0.104, 0.602], 0.03, trim)
  }
  m.post([0, y + 0.436, -0.621], [0, y + 0.436, 0.621], 0.058, ridge)
  m.box([0.3, y + 0.351, -0.235], [0.168, 0.418, 0.164], brick, 0.012)
  m.box([0.3, y + 0.562, -0.235], [0.214, 0.082, 0.194], cream, 0.014)
  m.box([0.3, y + 0.613, -0.235], [0.11, 0.023, 0.102], wood)
  m.post([0, y + 0.112, 0.482], [0, y + 0.112, 0.51], 0.108, trim)
  m.post([0, y + 0.112, 0.51], [0, y + 0.112, 0.52], 0.069, open)
}

function windowPair(m: Model, x: number, y: number, z: number, sash: number) {
  m.box([x, y, z], [0.249, 0.3, 0.054], trim, 0.014)
  m.box([x, y, z + 0.03], [0.195, 0.242, 0.025], open)
  m.box([x, y, z + 0.046], [0.024, 0.25, 0.014], trim)
  m.box([x, y + 0.018, z + 0.046], [0.207, 0.022, 0.014], trim)
  m.box([x, y - 0.163, z + 0.01], [0.293, 0.043, 0.11], trim)
  for (const sign of [-1, 1]) m.box([x + sign * 0.165, y, z + 0.012], [0.069, 0.273, 0.052], sash, 0.012)
}

function door(m: Model, x: number, sash: number) {
  m.box([x, 0.259, 0.492], [0.32, 0.507, 0.066], trim, 0.03)
  m.box([x, 0.245, 0.523], [0.244, 0.464, 0.05], sash, 0.019)
  m.box([x, 0.356, 0.555], [0.155, 0.145, 0.018], open, 0.006)
  m.box([x, 0.356, 0.566], [0.014, 0.149, 0.011], trim)
  m.ball([x + 0.074, 0.199, 0.558], [0.026, 0.026, 0.026], 0xffc322)
  m.box([x, 0.032, 0.579], [0.389, 0.059, 0.147], 0xfbe1bc, 0.015)
}

function balcony(m: Model) {
  m.box([0, 0.625, 0.571], [1.113, 0.095, 0.293], wood, 0.022)
  m.box([0, 0.636, 0.591], [1.065, 0.061, 0.292], 0xf3ab61, 0.017)
  for (let i = -3; i <= 3; i++) {
    m.box([i * 0.158, 0.772, 0.708], [0.036, 0.228, 0.039], cream)
  }
  m.box([0, 0.891, 0.705], [1.057, 0.053, 0.057], wood, 0.013)
  for (const side of [-1, 1]) {
    m.box([0.47 * side, 0.32, 0.681], [0.071, 0.621, 0.071], wood, 0.013)
    m.box([0.47 * side, 0.891, 0.591], [0.048, 0.05, 0.233], wood, 0.009)
  }
}

function market(m: Model) {
  m.box([0, 0.326, 0.491], [0.938, 0.415, 0.056], open, 0.015)
  for (const side of [-1, 1]) {
    m.box([side * 0.485, 0.37, 0.785], [0.042, 0.709, 0.042], wood, 0.007)
    m.box([side * 0.184, 0.326, 0.531], [0.037, 0.423, 0.04], cream)
  }
  m.box([0, 0.185, 0.609], [1.013, 0.234, 0.273], wood, 0.019)
  m.box([0, 0.31, 0.621], [1.067, 0.046, 0.307], 0xf9b95e, 0.015)
  for (let i = -4; i <= 4; i++) {
    const tint = i % 2 ? 0xfff5c2 : 0xff3a2b
    m.box([i * 0.128, 0.647, 0.673], [0.129, 0.06, 0.427], tint, 0.009, [0.31, 0, 0])
    m.ball([i * 0.128, 0.571, 0.864], [0.065, 0.071, 0.038], tint)
    m.ball([i * 0.104, 0.365, 0.697], [0.061, 0.053, 0.064], i < -1 ? 0x8bda26 : i < 2 ? 0xffb310 : 0xff441d)
  }
}

type Facade = 'shop' | 'villa' | 'cottage'
function building(
  m: Model,
  c: Contacts,
  x: number,
  z: number,
  rotation: number,
  size: number,
  kind: Facade,
  roof: keyof typeof roofs,
  wall: number,
) {
  const villa = kind === 'villa'
  const eaves = villa ? 1.251 : 0.81
  const sash = roof === 'ocean' ? 0xdd592f : aqua
  c.at(x, 0.034, z, Math.min(size * 1.11, 3.84 - x), size, 0.55)
  m.local(
    [x, 0.01, z],
    rotation,
    () => {
      m.box([0, eaves / 2, 0], [1.1, eaves, 0.984], wall, 0.026)
      m.box([0, 0.078, 0], [1.158, 0.143, 1.018], 0xf3c38c, 0.019)
      rooftop(m, roof, wall, eaves)
      if (kind === 'shop') market(m)
      else {
        door(m, 0.213, sash)
        windowPair(m, -0.247, 0.368, 0.496, sash)
      }
      if (villa) {
        for (const x of [-0.258, 0.258]) windowPair(m, x, 0.936, 0.496, sash)
        balcony(m)
      }
      for (const side of [-1, 1]) {
        m.local([side * 0.553, 0, 0], (side * Math.PI) / 2, () => {
          windowPair(m, 0, 0.391, 0, sash)
          if (villa) windowPair(m, 0, 0.963, 0, sash)
        })
      }
    },
    size,
  )
}

function fence(m: Model, x: number, z: number, yaw: number, n: number) {
  m.local([x, 0, z], yaw, () => {
    for (let i = 0; i < n; i++) {
      m.box([i * 0.291, 0.147, 0], [0.078, 0.294, 0.071], trim, 0.019)
      m.post([i * 0.291, 0.284, 0], [i * 0.291, 0.324, 0], 0.05, trim, 0.018)
    }
    m.box([(n - 1) * 0.1455, 0.182, -0.016], [(n - 1) * 0.291, 0.071, 0.046], cream, 0.009)
  })
}

export function town(m: Model, c: Contacts) {
  building(m, c, 2.035, -2.645, 0.106, 1.02, 'cottage', 'ocean', 0xffc14e)
  building(m, c, 1.555, -1.182, -0.401, 1.155, 'villa', 'clay', cream)
  building(m, c, 2.937, 0.01, -0.275, 1.03, 'cottage', 'ocean', 0xffce4a)
  building(m, c, 1.961, 1.835, 0.23, 1.159, 'shop', 'cherry', cream)
  shrub(m, c, 2.39, -0.611, 0.272, 0x4ec141, 0xf95848)
  shrub(m, c, 2.638, 2.331, 0.211, 0x49b944, 0xffdc34)
  shrub(m, c, 0.818, -0.339, 0.195, 0x31b14b, 0xf97057)
  fence(m, 1.56, 3.369, 0.127, 5)
  fence(m, -3.18, -0.84, -Math.PI / 2, 4)
}
