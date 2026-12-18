import * as T from 'three'
import type { Deck } from '../../shared/game'
import { cream, gold, honey, navy, red, snow } from '../toys'
import { Model } from '../village/model'
import { ring, star } from './geometry'

export const CORAL_DECKS = {
  bottle: new T.Vector3(-1.94, 0.49, 3.45),
  chest: new T.Vector3(1.279, 0.49, 3.52),
}

export function chest(m: Model) {
  m.box([0, 0.214, 0], [0.87, 0.388, 0.59], 0x98411f, 0.046)
  m.box([0, 0.223, 0], [0.777, 0.231, 0.612], 0xc45b1d, 0.021)
  m.post([-0.431, 0.392, 0], [0.431, 0.392, 0], 0.291, 0xe36b29, 0.291, 24)
  for (const x of [-0.34, 0.34]) {
    m.post([x - 0.056, 0.392, 0], [x + 0.056, 0.392, 0], 0.313, gold, 0.313, 24)
    m.box([x, 0.219, 0], [0.108, 0.362, 0.63], gold, 0.017)
    for (const y of [0.135, 0.32]) m.ball([x, y, 0.317], [0.026, 0.026, 0.014], 0xc4831e)
  }
  m.box([0, 0.399, 0], [0.89, 0.053, 0.64], honey, 0.012)
  m.box([0, 0.049, 0], [0.89, 0.068, 0.64], honey, 0.016)
  m.box([0, 0.378, 0.328], [0.231, 0.234, 0.08], gold, 0.029)
  m.post([0, 0.407, 0.37], [0, 0.407, 0.387], 0.049, navy, 0.049, 14)
  m.box([0, 0.359, 0.379], [0.045, 0.075, 0.016], navy)
  star(m, [0, 0.63, 0.2], 0.096, 0xffed81, 4, [-0.96, 0, 0])
}

export function bottle(m: Model) {
  // A sea-glass flask, parchment, wax seal and a cork with a gilded collar.
  const glass = 0x12e2db
  m.post([0, 0.039, 0], [0, 0.48, 0], 0.195, glass, 0.2, 24)
  m.ball([0, 0.475, 0], [0.201, 0.168, 0.201], glass)
  m.post([0, 0.537, 0], [0, 0.748, 0], 0.106, glass, 0.106, 20)
  m.post([0, 0.719, 0], [0, 0.839, 0], 0.089, 0xca7335, 0.094, 16)
  m.post([0, 0.695, 0], [0, 0.759, 0], 0.129, 0x64ffef, 0.129, 20)
  m.post([0, 0.616, 0], [0, 0.659, 0], 0.125, gold, 0.125, 16)
  m.post([0, 0.027, 0], [0, 0.087, 0], 0.195, 0x02afb4, 0.202, 24)
  m.post([0, 0.146, 0], [0, 0.412, 0], 0.205, cream, 0.205, 24)
  m.post([0, 0.279, 0.195], [0, 0.279, 0.232], 0.083, red, 0.083, 16)
  star(m, [0, 0.281, 0.232], 0.043, 0xffd641, 4)
  m.ball([-0.111, 0.487, 0.157], [0.027, 0.075, 0.023], snow, [-0.29, 0, 0])
  m.ball([-0.111, 0.099, 0.163], [0.029, 0.033, 0.019], snow)
}

export function createCardBack(kind: Deck) {
  const ocean = kind === 'bottle'
  const m = new Model()
  const edge = ocean ? 0x1b57c8 : 0xdd571e
  const face = ocean ? 0x188cee : 0xffb519
  const inset = ocean ? 0x154ac4 : 0xf17918
  m.box([0, 0, 0], [1, 1.35, 0.047], cream, 0.023)
  m.box([0, 0, 0.025], [0.956, 1.306, 0.029], edge, 0.014)
  m.box([0, 0, 0.042], [0.918, 1.268, 0.017], ocean ? 0x84f6ff : 0xffeb86, 0.008)
  m.box([0, 0, 0.052], [0.886, 1.236, 0.016], face, 0.008)
  m.post([0, 0, 0.061], [0, 0, 0.074], 0.418, inset, 0.418, 36)
  ring(m, [0, 0, 0.075], 0.41, 0.013, cream)
  for (const sign of [-1, 1]) {
    star(m, [0, sign * 0.523, 0.067], 0.069, cream, 4)
    for (const side of [-1, 1]) {
      star(m, [side * 0.348, sign * 0.514, 0.067], 0.041, cream, 4)
      if (ocean) {
        for (let i = 0; i < 3; i++) {
          const x = side * (0.103 + 0.072 * i)
          m.ball([x, sign * 0.512 + 0.023 * Math.sin(i * 2), 0.067], [0.039, 0.021, 0.013], 0x84f6ff)
        }
      } else {
        m.post(
          [side * 0.187, sign * 0.516, 0.062],
          [side * 0.187, sign * 0.516, 0.079],
          0.061,
          0xe77818,
          0.061,
          16,
        )
        m.post(
          [side * 0.187, sign * 0.516, 0.079],
          [side * 0.187, sign * 0.516, 0.094],
          0.047,
          gold,
          0.047,
          16,
        )
      }
    }
  }

  const card = new T.Group()
  const jewel = new Model()
  if (ocean) bottle(jewel)
  else chest(jewel)
  const badge = jewel.mesh(ocean ? '漂流瓶浮雕' : '海岛宝箱浮雕')
  if (ocean) {
    badge.position.set(-0.177, -0.303, 0.101)
    badge.scale.set(0.886, 0.886, 0.38)
    badge.rotation.z = -0.526
  } else {
    badge.position.set(0, -0.278, 0.104)
    badge.rotation.set(0.206, -0.143, 0)
    badge.scale.set(0.827, 0.827, 0.218)
  }
  card.name = ocean ? '漂流瓶卡背' : '海岛宝箱卡背'
  card.add(m.mesh(card.name), badge)
  return card
}

export function deckStack(kind: Deck) {
  const at = CORAL_DECKS[kind]
  const ocean = kind === 'bottle'
  const base = new Model()
  base.ball([0, 0.128, 0], [0.852, 0.251, 0.698], 0xfaca68)
  base.ball([0, 0.213, 0], [0.774, 0.19, 0.681], 0xffe797)
  base.box([0, 0.32, 0], [0.995, 0.119, 1.163], 0xffdd8b, 0.056)
  for (const sign of [-1, 1]) {
    base.ball([sign * 0.625, 0.278, sign * 0.185], [0.083, 0.057, 0.072], cream)
    star(base, [sign * 0.548, 0.335, sign * 0.307], 0.093, 0xff8343, 5, [-1.27, 0, 0])
  }
  for (let i = 0; i < 5; i++) {
    const y = 0.37 + i * 0.023
    base.local([0.018 * Math.sin(i * 3), y, 0], 0.066 * Math.cos(i + 1), () => {
      base.box([0, 0, 0], [0.807, 0.026, 1.088], i % 2 ? (ocean ? 0x198ee9 : 0xf47524) : cream, 0.012)
    })
  }
  const stack = new T.Group()
  stack.position.set(at.x, 0, at.z)
  stack.rotation.y = ocean ? -0.122 : 0.139
  const top = createCardBack(kind)
  top.scale.setScalar(0.827)
  top.position.y = at.y
  top.rotation.x = -Math.PI / 2
  stack.add(base.mesh('沙滩牌堆'), top)
  return { stack, top }
}
