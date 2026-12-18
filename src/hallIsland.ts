import * as T from 'three'
import { createCharacter, type CharacterPose } from './characters'
import { coin, gold, group, makeDie, navy, snow } from './toys'
import { palm, shrub } from './village/landscape'
import { lighthouse } from './village/lighthouse'
import { Contacts, Model, type P } from './village/model'

const tau = Math.PI * 2

function plumeria(m: Model, center: P, radius: number, color: number) {
  const [x, y, z] = center
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    m.ball(
      [x - Math.sin(a) * radius * 0.54, y + Math.cos(a) * radius * 0.54, z],
      [radius * 0.32, radius * 0.5, radius * 0.22],
      color,
      [0, 0, a + 0.24],
    )
  }
  m.ball([x, y, z + radius * 0.17], [radius * 0.32, radius * 0.32, radius * 0.21], 0xffcb26)
}

// Accessories live in bind-pose head coordinates so the poses can run unchanged.
function costume(root: T.Group, id: number) {
  if (id === 3) return
  const head = root.getObjectByName('Head')!
  const m = new Model()
  if (id === 0) {
    m.post([0, 0, 0], [0, 0.098, 0], 0.146, 0xffaf05, 0.165, 24)
    for (let i = 0; i < 6; i++) {
      m.local([0, 0, 0], (i * tau) / 6, () => {
        m.post([0, 0.065, 0.114], [0, 0.214, 0.182], 0.084, gold, 0.016, 6)
        m.ball([0, 0.218, 0.182], [0.032, 0.032, 0.032], 0xffcf0d)
      })
    }
    m.ball([0, 0.092, 0.184], [0.044, 0.047, 0.028], 0xff2949)
    const crown = m.mesh('岛主皇冠')
    crown.position.set(-0.021, 0.361, 0.024)
    crown.rotation.z = 0.13
    head.add(crown)
  } else if (id === 1) {
    m.post([0, 0, 0], [0, 0.078, 0], 0.237, navy, 0.247, 28)
    m.ball([0, 0.121, 0], [0.311, 0.104, 0.303], snow)
    m.ball([0, 0.013, 0.168], [0.23, 0.024, 0.202], navy)
    m.ball([0, 0.098, 0.283], [0.055, 0.059, 0.024], gold)
    const cap = m.mesh('船长帽')
    cap.position.set(-0.057, 0.366, 0.065)
    cap.rotation.z = 0.196
    head.add(cap)
  } else {
    m.ball([0.413, 0.277, 0.17], [0.039, 0.101, 0.026], 0x39c565, [0, 0, -1.14])
    m.ball([0.36, 0.359, 0.171], [0.043, 0.105, 0.026], 0x94db33, [0, 0, -0.55])
    plumeria(m, [0.326, 0.275, 0.204], 0.122, 0xff456d)
    head.add(m.mesh('热带花饰'))
  }
}

function islanders(root: T.Group, contacts: Contacts) {
  const team = [
    // mascot, x, z, scale, yaw
    [1, -3.15, 0.57, 1.87, 0.266],
    [0, -1.086, 1.362, 2.171, 0.102],
    [2, 1.114, 1.257, 2.074, -0.092],
    [3, 3.172, 0.471, 1.93, -0.233],
  ].map(([id, x, z, scale, yaw]) => {
    const hero = createCharacter(id)
    costume(hero.root, id)
    hero.root.position.set(x, 0, z)
    hero.root.scale.setScalar(scale)
    hero.root.rotation.y = yaw
    root.add(hero.root)
    contacts.at(x, 0.008, z, scale * 0.53, scale * 0.345, 0.36)
    for (const side of [-1, 1]) {
      contacts.at(x + side * 0.135 * scale, 0.01, z + 0.08, 0.21 * scale, 0.2 * scale, 0.48)
    }
    return hero
  })
  return (t: number) => {
    team.forEach((hero, i) => {
      const phase = (t + i * 2.14) % 8.56
      const pose: CharacterPose = phase < 1.72 ? 'wave' : phase > 4.2 && phase < 5.12 ? 'celebrate' : 'idle'
      hero.update(t, pose)
    })
  }
}

function sand(m: Model, c: Contacts) {
  // A flat stage for the feet blends into a rounded, elliptical shoreline.
  const shore = new T.LatheGeometry(
    [
      [5.88, -0.72],
      [5.85, -0.545],
      [5.76, -0.359],
      [5.59, -0.211],
      [5.36, -0.095],
      [5.026, -0.015],
      [4.8, 0],
      [0, 0],
    ].map(([r, y]) => new T.Vector2(r, y)),
    80,
  )
  m.add(shore, 0xffdc89, [0, 0, 0], [1, 1, 3.7 / 5.85])
  for (let i = 0; i < 72; i++) {
    const a = i * 2.4
    const r = 4.66 - 1.47 * (0.5 + 0.5 * Math.sin(i * 17.1))
    const s = 0.028 + (i % 4) * 0.014
    m.oval(Math.cos(a) * r, 0.003, Math.sin(a) * r * 0.629, s, s * 0.77, i % 3 ? 0xffefb3 : 0xeeb563)
  }
  for (const [x, z, r, color] of [
    [-1.95, 2.37, 0.349, 0xff6a3b],
    [1.66, 2.51, 0.301, 0xff8141],
    [3.25, 1.78, 0.194, 0xff5458],
  ]) {
    c.at(x, 0.008, z, r * 1.24, r, 0.29)
    m.local([x, 0.056, z], x, () => {
      m.ball([0, 0, 0], [r * 0.527, 0.094, r * 0.527], color)
      for (let i = 0; i < 5; i++) {
        m.local([0, 0, 0], (i * tau) / 5, () => {
          m.post([0, 0, r * 0.19], [0, -0.012, r], r * 0.257, color, r * 0.057)
          m.ball([0, r * 0.195, r * 0.52], [0.021, 0.017, 0.021], 0xffc87c)
        })
      }
    })
  }
}

function garden(m: Model, c: Contacts, root: T.Group) {
  const trees = [
    [-4.34, -1.084, 2.923, Math.PI],
    [-3.392, -1.756, 1.985, -0.624],
    [3.45, -1.752, 2.156, -1.97],
    [4.221, -1.227, 2.75, 0.14],
  ].map(([x, z, s, yaw]) => {
    const tree = new Model()
    palm(tree)
    const fronds = tree.mesh('海风椰树')
    fronds.scale.setScalar(s)
    fronds.position.set(x, -0.042, z)
    fronds.rotation.y = yaw
    root.add(fronds)
    return fronds
  })
  for (let i = 0; i <= 14; i++) {
    const a = ((i - 7) * 1.62) / 7
    const x = Math.sin(a) * 4.821
    const z = -Math.cos(a) * 2.41
    const s = 0.704 + 0.184 * Math.sin(i * 8.27)
    shrub(m, c, x, z, s, [0x23aa50, 0x7bd239, 0x36bf45][i % 3])
  }
  for (const side of [-1, 1]) {
    const x = side * 4.85
    for (let i = -2; i <= 2; i++) {
      const k = Math.sin(i * 0.543)
      m.ball(
        [x + k * 0.65, 0.951 - 0.269 * k * k, -0.51 + 0.05 * i],
        [0.236, 0.91, 0.221],
        i % 2 ? 0x7bd138 : 0x39b546,
        [0, 0, -i * 0.478],
      )
    }
    plumeria(m, [x, 1.392, -0.283], 0.247, side > 0 ? 0xff5a62 : snow)
    plumeria(m, [x + side * 0.516, 1.092, -0.188], 0.174, side > 0 ? snow : 0xff6e57)
  }
  return (time: number) => {
    trees.forEach((tree, i) => {
      tree.rotation.z = 0.037 * Math.sin(time * 1.388 + i * 0.87)
      tree.rotation.x = 0.021 * Math.sin(time * 1.826 + i * 0.46)
    })
  }
}

function treasures(root: T.Group, c: Contacts) {
  const dice = makeDie()
  for (const [x, y, z, scale, yaw] of [
    [-4.708, 0.589, 0.778, 1.353, -0.593],
    [-3.807, 0.279, 1.994, 0.875, 2.607],
  ]) {
    const die = dice.clone()
    die.position.set(x, y, z)
    die.scale.setScalar(scale)
    die.rotation.y = yaw
    root.add(die)
    c.at(x, 0.008, z, scale * 0.71, scale * 0.72, 0.42)
  }
  const treasure = coin()
  for (let i = 0; i < 6; i++) {
    const piece = treasure.clone()
    piece.scale.setScalar(1.116)
    if (i === 5) {
      piece.position.set(3.986, 0.44, 1.658)
      piece.rotation.set(-0.24, -0.348, -0.076)
    } else {
      piece.position.set(4.51 + 0.033 * Math.sin(i * 2), 0.088 + i * 0.233, 0.907)
      piece.rotation.set(-Math.PI / 2, 0, i * 0.56)
    }
    root.add(piece)
  }
  c.at(4.38, 0.009, 1.015, 1.05, 0.85, 0.45)
  const prizes = [-1, 1].map((side) => {
    const item = treasure.clone()
    item.position.set(side * 1.522, 0, -0.559)
    item.scale.setScalar(side < 0 ? 0.705 : 0.849)
    root.add(item)
    return item
  })
  return (time: number) => {
    prizes.forEach((item, i) => {
      item.position.y = 3.969 + 0.175 * Math.sin(time * 2.233 + i * 4.37)
      item.rotation.set(-0.309, Math.sin(time * 1.41 + i * 3.1) * 0.816, 0.382 - i * 0.69)
    })
  }
}

export function createHallIsland() {
  const root = new T.Group()
  root.name = '海岛大厅'
  const m = new Model()
  const c = new Contacts()
  sand(m, c)
  const sway = garden(m, c, root)
  const pose = islanders(root, c)
  const shine = treasures(root, c)
  root.add(m.mesh('迎宾岛'), c.mesh())

  // Recenter the village's animated lighthouse behind the two lead characters.
  const tower = group(root, 1.61 * 1.3, -0.037, 0.79 * 1.3 - 1.852)
  tower.scale.setScalar(1.3)
  const hill = new Model()
  const contacts = new Contacts()
  const signal = lighthouse(hill, contacts, tower)
  tower.add(hill.mesh('航标灯塔'), contacts.mesh())
  function update(t: number) {
    pose(t)
    signal(t)
    shine(t)
    sway(t)
  }
  update(0)
  return { root, update }
}
