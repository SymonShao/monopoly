import * as T from 'three'
import type { Tile } from '../../shared/game'
import { cream, gold, honey, navy, red, snow } from '../toys'
import { palm } from '../village/landscape'
import { Model } from '../village/model'
import { bottle, chest } from './cards'
import { emblem, ring, star } from './geometry'

const aqua = 0x14cada
const coral = 0xff4838
const horizontal: [number, number, number] = [-Math.PI / 2, 0, 0]

function pier(m: Model) {
  // Broad arrow points toward the fishing village, including at a crowded start.
  emblem(
    m,
    [
      [-0.593, 0],
      [-0.183, 0.305],
      [-0.183, 0.113],
      [0.532, 0.113],
      [0.532, -0.113],
      [-0.183, -0.113],
      [-0.183, -0.305],
    ],
    [0, 0.038, 0.238],
    snow,
    0.061,
    0.025,
    horizontal,
  )
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.671
    m.ball([0.041 + 0.339 * Math.sin(a), 0.064, -0.129 - 0.339 * Math.cos(a)], [0.033, 0.033, 0.079], gold, [
      0,
      -a,
      0,
    ])
  }
  m.ball([0.041, 0.051, -0.13], [0.238, 0.144, 0.236], gold)
  m.box([0.044, 0.13, 0.041], [0.695, 0.061, 0.087], cream, 0.027)
}

function reef(m: Model) {
  m.oval(0.046, 0.012, 0, 0.648, 0.542, 0x9cebef)
  m.oval(0.068, 0.016, 0, 0.576, 0.486, aqua)
  for (const [x, z, h, w] of [
    [0.031, -0.123, 0.467, 0.331],
    [-0.318, 0.123, 0.256, 0.242],
    [0.38, 0.127, 0.217, 0.221],
  ]) {
    m.post([x, 0.007, z], [x, h, z], w, 0x626880, w * 0.553, 7)
    m.post([x, h - 0.083, z], [x, h + 0.053, z], w * 0.643, 0xaab5c1, w * 0.42, 7)
  }
  for (const d of [-1, 1]) {
    const x = d * 0.461
    m.post([x, 0.048, -0.084], [x, 0.501, -0.135], 0.049, 0xff6651, 0.041)
    m.post([x, 0.248, -0.11], [x + d * 0.139, 0.359, -0.115], 0.047, 0xff6651, 0.029)
    m.post([x + d * 0.139, 0.359, -0.115], [x + d * 0.139, 0.449, -0.115], 0.032, 0xff6651, 0.026)
  }
  const angle = -0.757
  ring(m, [0, 0.33, 0.251], 0.295, 0.089, snow, [angle, 0, 0])
  for (let i = 0; i < 4; i++) {
    const band = new T.TorusGeometry(0.295, 0.095, 8, 7, 0.729)
    band.rotateZ((i * Math.PI) / 2 - 0.362)
    m.add(band, coral, [0, 0.33, 0.251], undefined, [angle, 0, 0])
  }
}

function beach(m: Model) {
  m.ball([0, 0.007, 0], [0.709, 0.143, 0.592], 0xffd878)
  m.local([-0.323, 0.089, -0.078], -0.34, () => palm(m), 0.777)
  m.post([0.248, 0.105, 0.078], [0.266, 0.757, 0.057], 0.025, cream)
  for (let i = 0; i < 10; i++) {
    const panel = new T.CylinderGeometry(0.029, 0.363, 0.155, 3, 1, true, (i * Math.PI) / 5, Math.PI / 5)
    m.add(panel, i % 2 ? snow : coral, [0.266, 0.672, 0.057])
  }
  m.ball([0.266, 0.762, 0.057], [0.043, 0.037, 0.043], honey)
  m.box([0.169, 0.131, 0.334], [0.347, 0.079, 0.384], cream, 0.028, [0, -0.17, 0])
  m.box([0.17, 0.176, 0.332], [0.252, 0.027, 0.345], red, 0.013, [0, -0.17, 0])
  star(m, [-0.194, 0.142, 0.277], 0.107, 0xff7941, 5, horizontal)
}

function thunderhead(m: Model) {
  m.ball([0.012, 0.624, -0.087], [0.552, 0.233, 0.256], 0x5866bc)
  m.ball([-0.349, 0.759, -0.077], [0.255, 0.238, 0.254], 0x808dea)
  m.ball([0.304, 0.773, -0.083], [0.284, 0.241, 0.23], 0x8a98ef)
  m.ball([-0.069, 0.878, -0.094], [0.326, 0.321, 0.309], 0xa8b6ff)
  emblem(
    m,
    [
      [0.18, 0.422],
      [-0.066, 0.408],
      [-0.222, 0.007],
      [-0.056, 0.015],
      [-0.191, -0.326],
      [0.229, 0.136],
      [0.027, 0.124],
    ],
    [0, 0.399, 0.272],
    gold,
    0.087,
    0.018,
    [-0.491, 0, 0],
  )
}

/** Distinct silhouettes for the ferry, seaplane, speedboat and sailboat hubs. */
function vessel(m: Model, id: number) {
  if (id === 15) {
    for (const z of [-0.22, 0.22]) {
      m.box([0, 0.076, z], [0.663, 0.121, 0.11], snow, 0.052)
      m.post([0.089, 0.116, z], [0.061, 0.285, 0], 0.019, navy)
    }
    m.post([-0.388, 0.264, 0], [0.241, 0.264, 0], 0.056, honey, 0.143, 16)
    m.ball([0.211, 0.258, 0], [0.143, 0.141, 0.139], honey)
    m.box([0.147, 0.361, 0], [0.216, 0.107, 0.225], navy, 0.047)
    m.box([0.031, 0.429, 0], [0.199, 0.06, 0.969], honey, 0.026)
    for (const z of [-0.396, 0.396]) m.box([0.027, 0.43, z], [0.205, 0.069, 0.113], coral, 0.021)
    m.box([-0.306, 0.305, 0], [0.163, 0.048, 0.391], snow, 0.023)
    m.box([-0.303, 0.368, 0], [0.14, 0.212, 0.061], coral, 0.026, [0, 0, 0.35])
    m.post([0.337, 0.261, 0], [0.455, 0.261, 0], 0.048, red)
    m.ball([0.387, 0.258, 0], [0.024, 0.236, 0.046], navy, [0.743, 0, 0])
    return
  }
  const ferry = id === 5
  emblem(
    m,
    [
      [-0.413, 0.208],
      [0.427, 0.208],
      [0.249, 0.051],
      [-0.317, 0.037],
    ],
    [0, 0, -0.196],
    ferry ? navy : coral,
    0.392,
    0.017,
  )
  m.box([0, 0.219, 0], [0.882, 0.062, 0.459], snow, 0.028)
  if (ferry) {
    m.box([-0.047, 0.343, 0], [0.647, 0.213, 0.367], cream, 0.026)
    m.box([-0.034, 0.475, 0], [0.704, 0.061, 0.397], coral, 0.022)
    m.post([-0.18, 0.489, 0], [-0.18, 0.65, 0], 0.089, navy)
    m.post([-0.18, 0.596, 0], [-0.18, 0.645, 0], 0.093, coral)
    for (const x of [-0.242, -0.07, 0.102]) m.box([x, 0.354, 0], [0.107, 0.103, 0.379], navy, 0.016)
    m.box([0.282, 0.359, 0], [0.032, 0.106, 0.261], navy)
  } else if (id === 25) {
    m.box([-0.11, 0.281, 0], [0.407, 0.071, 0.336], 0xf5b463, 0.032)
    m.box([0.064, 0.331, 0], [0.061, 0.205, 0.39], navy, 0.022, [0, 0, 0.468])
    m.box([-0.332, 0.285, 0], [0.126, 0.135, 0.291], cream, 0.026)
    m.box([-0.431, 0.147, 0], [0.079, 0.16, 0.16], navy, 0.019)
  } else {
    m.post([-0.032, 0.218, 0], [-0.032, 0.848, 0], 0.021, 0x985b32)
    emblem(
      m,
      [
        [0, 0],
        [0.325, 0],
        [0, 0.479],
      ],
      [0.027, 0.314, 0],
      snow,
      0.025,
      0.012,
    )
    emblem(
      m,
      [
        [-0.283, 0],
        [0, 0],
        [0, 0.411],
      ],
      [-0.087, 0.314, 0],
      gold,
      0.025,
      0.011,
    )
    emblem(
      m,
      [
        [-0.174, 0],
        [0, 0.041],
        [0, -0.051],
      ],
      [-0.039, 0.803, 0],
      red,
      0.022,
      0.007,
    )
  }
}

function turbine(m: Model) {
  m.post([0, 0.016, 0], [0, 0.079, 0], 0.289, 0x149369, 0.241, 16)
  m.post([0, 0.077, 0], [0, 0.582, 0], 0.081, snow, 0.039, 12)
  m.post([0, 0.58, -0.154], [0, 0.58, 0.072], 0.072, snow)
}

function rotor() {
  const m = new Model()
  for (let i = 0; i < 3; i++) {
    const angle = (2 * i * Math.PI) / 3
    emblem(
      m,
      [
        [-0.038, 0.044],
        [-0.036, 0.345],
        [0.017, 0.399],
        [0.062, 0.129],
      ],
      [0, 0, 0],
      snow,
      0.027,
      0.009,
      [0, 0, angle],
    )
    m.box([-0.323 * Math.sin(angle), 0.323 * Math.cos(angle), 0.014], [0.083, 0.052, 0.053], coral, 0.011, [
      0,
      0,
      angle,
    ])
  }
  m.post([0, 0, -0.024], [0, 0, 0.067], 0.085, red, 0.052)
  return m.mesh('旋转风叶')
}

function plant(m: Model) {
  for (const [x, h] of [
    [-0.195, 0.349],
    [0.195, 0.448],
  ]) {
    m.post([x, 0, 0], [x, h, 0], 0.193, cream, 0.193, 20)
    m.post([x, 0.093, 0], [x, 0.158, 0], 0.194, 0x2378dc, 0.194, 20)
    m.ball([x, h, 0], [0.196, 0.083, 0.196], 0x378aed)
    m.post([x, h + 0.051, 0], [x, h + 0.168, 0], 0.054, navy)
  }
  m.post([-0.195, 0.511, 0], [0.195, 0.591, 0], 0.041, navy)
  m.ball([0.012, 0.306, 0.227], [0.139, 0.147, 0.102], 0x11bafa)
  m.post([0.012, 0.345, 0.227], [0.012, 0.531, 0.227], 0.127, 0x11bafa, 0.013, 16)
  m.ball([-0.048, 0.331, 0.312], [0.023, 0.046, 0.019], snow)
}

function taxes(m: Model) {
  for (let i = 0; i < 4; i++) {
    const y = i * 0.085
    m.post([-0.144, y + 0.009, 0], [-0.144, y + 0.085, 0], 0.236, 0xf49c02, 0.236, 20)
    m.post([-0.144, y + 0.068, 0], [-0.144, y + 0.091, 0], 0.239, gold, 0.239, 20)
  }
  const angle = -0.756
  m.add(new T.CylinderGeometry(0.236, 0.236, 0.087, 24), honey, [0.132, 0.216, 0.079], undefined, [
    Math.PI / 2 + angle,
    0,
    0,
  ])
  ring(m, [0.132, 0.249, 0.114], 0.218, 0.028, gold, [angle, 0, 0])
  star(m, [0.132, 0.251, 0.123], 0.143, 0xffef88, 5, [angle, 0, 0])
}

export function landmark(tile: Tile) {
  const m = new Model()
  const root = new T.Group()
  const side = tile.id % 10 !== 0 && Math.floor(tile.id / 10) % 2 === 1
  const kind = tile.kind
  const animate: ((t: number) => void)[] = []
  switch (kind) {
    case 'start':
      pier(m)
      break
    case 'reef':
      reef(m)
      break
    case 'beach':
      beach(m)
      break
    case 'storm': {
      thunderhead(m)
      const drops = new Model()
      for (const x of [-0.38, 0.332, 0.485]) {
        drops.post([x, 0.377, 0.046], [x - 0.058, 0.196, 0.081], 0.03, 0x84f1ff)
      }
      const rain = drops.mesh('阵雨')
      root.add(rain)
      animate.push((t) => {
        rain.position.y = 0.077 * Math.sin(7 * t)
      })
      break
    }
    case 'chest':
      chest(m)
      break
    case 'bottle':
      bottle(m)
      break
    case 'tax':
      taxes(m)
      break
    case 'hub':
      m.local(
        [0, 0, 0],
        tile.id === 15 ? -0.722 : -0.299,
        () => vessel(m, tile.id),
        tile.id === 15 ? 0.771 : 0.844,
      )
      break
    case 'utility':
      if (tile.id === 12) {
        turbine(m)
        const wheel = rotor()
        wheel.position.set(0, 0.58, 0.081)
        root.add(wheel)
        animate.push((t) => {
          wheel.rotation.z = t * 1.53
        })
      } else plant(m)
      break
    default:
      return
  }
  const piece = m.mesh(tile.name)
  root.add(piece)
  if (kind === 'bottle') {
    const scale = side ? 0.803 : 1.035
    piece.position.set(-0.226 * scale, 0.103, 0.189 * scale)
    piece.scale.setScalar(scale)
    piece.rotation.set(-0.7, 0, -0.551)
    animate.push((t) => {
      piece.position.y = 0.116 + 0.027 * Math.sin(t * 2.4 + tile.id)
    })
  } else if (kind === 'chest') {
    piece.rotation.y = 0.153
    piece.scale.setScalar(side ? 0.847 : 0.797)
  } else if (kind === 'storm') {
    animate.push((t) => {
      piece.position.y = 0.048 * Math.cos(2.43 * t)
    })
  } else if (kind === 'hub') {
    animate.push((t) => {
      piece.rotation.z = 0.041 * Math.sin(2.07 * t + tile.id)
    })
  } else if (kind === 'tax') {
    piece.scale.setScalar(0.923)
  }
  return { root, animate }
}
