import * as T from 'three'
import { Model, Contacts } from './village/model'
import { palm, landscape } from './village/landscape'
import { lighthouse } from './village/lighthouse'
import { town } from './village/town'

export function createPalm(): T.Group {
  const m = new Model()
  palm(m)
  return new T.Group().add(m.mesh('椰子树'))
}

function duck() {
  const m = new Model()
  m.ball([0, 0.062, 0], [0.106, 0.081, 0.155], 0xffc32e)
  m.ball([0, 0.165, 0.088], [0.095, 0.098, 0.095], 0xffe052)
  m.ball([0, 0.143, 0.182], [0.057, 0.023, 0.054], 0xff721a)
  for (const side of [-1, 1]) {
    m.ball([side * 0.061, 0.19, 0.156], [0.014, 0.014, 0.014], 0x27203e)
    m.ball([side * 0.089, 0.092, -0.015], [0.031, 0.047, 0.083], 0xffe973)
  }
  return m.mesh('小黄鸭')
}

export function createVillage() {
  const m = new Model()
  const root = new T.Group()
  const contacts = new Contacts()
  landscape(m, contacts)
  town(m, contacts)
  const signal = lighthouse(m, contacts, root)
  const swimmer = duck()
  root.add(m.mesh('海岛小镇'), contacts.mesh(), swimmer)
  function update(t: number) {
    signal(t)
    const a = t * 0.43
    swimmer.position.set(
      -0.47 + 0.54 * Math.sin(a),
      0.034 + 0.009 * Math.sin(4 * a),
      2.37 + 0.33 * Math.cos(a),
    )
    swimmer.rotation.set(
      0.046 * Math.sin(t * 2),
      Math.atan2(0.54 * Math.cos(a), -0.33 * Math.sin(a)),
      0.024 * Math.sin(3 * t),
      'YXZ',
    )
  }
  update(0)
  return { root, update }
}
