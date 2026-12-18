import * as T from 'three'
import { COLORS, type Property } from '../../shared/game'
import { cream, gold, honey, navy, snow } from '../toys'
import { palm } from '../village/landscape'
import { Model, type XZ } from '../village/model'
import { emblem, ring, star } from './geometry'

function flag(m: Model, color: number) {
  m.post([-0.236, 0.044, 0], [-0.236, 0.807, 0], 0.034, 0xad582b)
  m.post([-0.236, 0, 0], [-0.236, 0.084, 0], 0.159, color, 0.115, 16)
  m.ball([-0.236, 0.821, 0], [0.067, 0.067, 0.067], gold)
  const banner: XZ[] = [
    [-0.208, 0.36],
    [0.335, 0.36],
    [0.24, 0.544],
    [0.335, 0.733],
    [-0.208, 0.733],
  ]
  emblem(m, banner, [0, 0, -0.024], color, 0.048, 0.02)
  star(m, [0.008, 0.539, 0.048], 0.123, snow)
}

function padlock(m: Model, color: number) {
  m.post([0, 0, 0], [0, 0.115, 0], 0.365, color, 0.323, 20)
  ring(m, [0, 0.462, 0], 0.185, 0.053, 0x49566c)
  m.box([0, 0.282, 0], [0.596, 0.372, 0.287], 0x676f8d, 0.048)
  m.box([0, 0.286, 0.014], [0.56, 0.336, 0.31], 0xa1afc0, 0.04)
  for (const facing of [0, Math.PI]) {
    m.local([0, 0, 0], facing, () => {
      m.post([0, 0.319, 0.164], [0, 0.319, 0.192], 0.068, 0x1a2846, 0.068, 14)
      m.box([0, 0.246, 0.178], [0.061, 0.107, 0.024], 0x1a2846)
    })
  }
}

function villa(m: Model, color: number) {
  m.box([0, 0.056, 0], [0.937, 0.112, 0.746], 0xffcf81, 0.026)
  m.box([0, 0.33, 0], [0.803, 0.494, 0.642], cream, 0.027)
  emblem(
    m,
    [
      [-0.384, 0],
      [0.384, 0],
      [0, 0.264],
    ],
    [0, 0.554, -0.307],
    cream,
    0.614,
  )
  for (const s of [-1, 1]) {
    m.box([s * 0.221, 0.677, 0], [0.605, 0.105, 0.816], color, 0.032, [0, 0, -s * 0.593])
    m.box([s * 0.246, 0.339, 0.326], [0.148, 0.16, 0.038], navy)
    m.box([s * 0.246, 0.245, 0.336], [0.17, 0.038, 0.058], snow)
    m.box([s * 0.395, 0.334, 0], [0.051, 0.189, 0.222], navy)
  }
  m.post([0, 0.839, -0.408], [0, 0.839, 0.408], 0.048, color)
  m.box([0, 0.244, 0.335], [0.149, 0.283, 0.039], 0x9c582c, 0.019)
  m.post([0, 0.584, 0.313], [0, 0.584, 0.348], 0.063, navy)
  m.box([0.222, 0.779, -0.191], [0.105, 0.198, 0.097], 0xc65836)
}

function resort(m: Model, color: number) {
  m.box([0, 0.039, 0], [0.781, 0.078, 0.93], 0xf2c17a, 0.038)
  m.box([0, 0.529, -0.18], [0.622, 0.929, 0.427], cream, 0.032)
  m.box([0, 1.025, -0.18], [0.725, 0.091, 0.542], color, 0.037)
  m.box([0, 1.101, -0.18], [0.59, 0.08, 0.417], color, 0.023)
  m.box([0, 0.193, 0.046], [0.149, 0.24, 0.067], navy)
  star(m, [0, 1.046, 0.1], 0.08, gold)
  for (let i = 0; i < 3; i++) {
    const h = 0.422 + i * 0.218
    m.box([0, h, 0.04], [0.544, 0.145, 0.049], 0x1489a7)
    for (const s of [-1, 1]) {
      m.box([s * 0.097, h, 0.069], [0.031, 0.16, 0.02], snow)
      m.box([s * 0.314, h, -0.188], [0.025, 0.138, 0.314], 0x1781a9)
    }
    m.box([0, h - 0.088, -0.162], [0.681, 0.052, 0.528], color, 0.01)
  }
  m.box([0, 0.087, 0.26], [0.588, 0.049, 0.334], snow, 0.024)
  m.box([0, 0.115, 0.26], [0.518, 0.03, 0.264], 0x19d8f1, 0.015)
  ring(m, [0.126, 0.139, 0.3], 0.054, 0.017, 0xff5875, [-Math.PI / 2, 0, 0])
  m.local([-0.303, 0.075, 0.188], 1.3, () => palm(m), 0.373)
  m.local([0.317, 0.075, 0.128], 2.74, () => palm(m), 0.292)
}

const templates = new Map<string, T.Mesh>()
/** District stripes stay visible beyond every footprint. Roof colors show the owner. */
export function development(property: Property, sideways: boolean) {
  const { owner, level, mortgaged } = property
  const key = [owner, level, !!mortgaged, sideways].join('/')
  if (!templates.has(key)) {
    const color = new T.Color(COLORS[owner]).getHex()
    const m = new Model()
    if (mortgaged) padlock(m, color)
    else if (level === 0) flag(m, color)
    else if (level === 5) {
      m.local([0, 0, 0], sideways ? -0.93 : -0.039, () => resort(m, color), sideways ? 0.656 : 0.927)
    } else {
      const layout: XZ[] =
        level === 1
          ? [[0, 0]]
          : level === 2
            ? [
                [0, -0.253],
                [0, 0.253],
              ]
            : level === 3
              ? [
                  [0, -0.265],
                  [-0.203, 0.236],
                  [0.203, 0.236],
                ]
              : [
                  [-0.204, -0.247],
                  [0.204, -0.247],
                  [-0.204, 0.247],
                  [0.204, 0.247],
                ]
      const scale = level === 1 ? 0.797 : level === 2 ? 0.509 : 0.381
      for (const [x, z] of layout) {
        const y = level >= 3 ? 0.06 : 0
        m.local(sideways ? [z, y, x] : [x, y, z], -0.043, () => villa(m, color), scale)
      }
      if (level >= 3) {
        m.box([0, 0.026, 0], sideways ? [0.977, 0.069, 0.82] : [0.823, 0.069, 0.94], honey, 0.026)
      }
    }
    const name = mortgaged ? '抵押' : !level ? '岛主旗' : level === 5 ? '奢华度假村' : '海景小别墅 × ' + level
    templates.set(key, m.mesh(name))
  }
  const mesh = templates.get(key)!.clone()
  mesh.userData = { ...property }
  return mesh
}
