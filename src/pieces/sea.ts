import { bead, box, cylinder, group, hoop, relief, cream, gold, navy, red, snow } from '../toys'
import { cord, finish, mount, surface, tau, type Point, type RideBuilder } from './model'

export const catamaran: RideBuilder = (base, seat) => {
  const hull = group(base)
  for (const s of [-1, 1]) {
    // Two round-bottomed hulls, tapering and curving upwards at the bow.
    surface(
      hull,
      24,
      20,
      (u, v) => {
        const a = tau * u,
          t = v * 2 - 1
        const r = Math.sqrt(Math.max(0, 1 - t ** 4)) * (1 - 0.14 * t)
        return [
          s * 0.343 + 0.151 * r * Math.cos(a),
          0.174 + 0.083 * t ** 4 + 0.156 * r * Math.sin(a),
          t * 0.594,
        ]
      },
      (u) => {
        const y = Math.sin(u * tau)
        return y > 0.43 ? snow : y > 0.1 ? 0x00abc4 : y > -0.1 ? cream : red
      },
    )
    box(hull, 0.104, 0.092, 0.771, 0.036, 0x037e9e, s * 0.332, 0.301, -0.007)
  }
  box(hull, 0.854, 0.075, 0.724, 0.036, cream, 0, 0.335)
  for (let i = -3; i <= 3; i++) {
    box(hull, 0.104, 0.041, 0.692, 0.017, i % 2 ? 0xffbd58 : 0xe4963d, 0.11 * i, 0.379)
  }
  // Life preserver slung between the prows.
  const ring = group(hull, 0, 0.258, 0.376)
  hoop(ring, 0.117, 0.035, snow)
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    box(ring, 0.088, 0.08, 0.075, 0.03, red, 0.117 * Math.sin(a), 0.117 * Math.cos(a)).rotation.z = -a
  }
  ring.rotation.z = 0.35
  cylinder(hull, 0.025, 1.101, 0xa25931, -0.191, 0.915, -0.312)
  bead(hull, -0.191, 1.478, -0.312, 0.044, 0.044, 0.044, gold)
  finish(hull)

  const sail = group(base, -0.191, 0.402, -0.312)
  for (const s of [-1, 1]) {
    const main = s === 1
    const point = (u: number, v: number, back = false): Point => [
      s * (0.026 + (main ? 0.69 : 0.345) * (1 - 0.99 * v ** 1.25) * u),
      0.021 + (main ? 0.919 : 0.771) * v + 0.086 * u * (1 - v),
      Math.sin(Math.PI * u) * (1 - v) * 0.112 - 0.102 * u * (1 - v) - (back ? 0.023 : 0),
    ]
    for (const back of [false, true]) {
      surface(
        sail,
        12,
        20,
        (u, v) => point(u, v, back),
        (_, v) =>
          main
            ? v < 0.07 || (v > 0.24 && v < 0.37) || v > 0.69
              ? 0x00acee
              : snow
            : v < 0.1 || (v > 0.31 && v < 0.48)
              ? cream
              : 0xffae12,
        back === main,
      )
    }
    const border = (u: number, v: number): Point => {
      const p = point(u, v)
      p[2] -= 0.012
      return p
    }
    cord(
      sail,
      [
        ...Array.from({ length: 9 }, (_, i) => border(i / 8, 0)),
        ...Array.from({ length: 9 }, (_, i) => border(1, (i + 1) / 9)),
        border(0, 1),
      ],
      0.015,
      cream,
      true,
    )
  }
  relief(
    sail,
    [
      [0.024, 0.921],
      [0.304, 1.004],
      [0.024, 1.065],
    ],
    0.018,
    0.012,
    red,
  )
  finish(sail)
  mount(seat, [0.098, 0.391, 0.123], 0.697)
  return (t, moving) => {
    sail.rotation.y = 0.06 * Math.sin(t * 2.5) + (moving ? 0.15 * Math.sin(t * 7) : 0)
    sail.scale.z = 1 + 0.14 * Math.sin(t * 3.6)
  }
}

export const conch: RideBuilder = (base, seat) => {
  const shell = group(base)
  const apricot = 0xff9651,
    pink = 0xff6b7b,
    pearl = 0xfffff3
  // Progress along three helical whorls and then flare into the scalloped lip.
  function wall(u: number, v: number): Point {
    const a = tau * v
    const r = 0.08 + 0.92 * Math.min(u, 1) ** 1.56
    const theta = Math.min(0, u - 1) * tau * 3
    const flare = Math.max(0, u - 1) * 4
    const edge = 1 + 0.061 * Math.cos(7 * a) * flare ** 2
    const ridge = 1 + 0.028 * Math.sin(31 * tau * u) * Math.sin(a)
    const y = 0.128 * r + (0.188 * r * ridge + 0.077 * flare ** 2) * edge * Math.sin(a)
    return [
      -0.578 + r * 0.701 + 0.064 * flare + (0.191 * r * ridge + 0.135 * flare ** 2) * edge * Math.cos(a),
      0.338 + y * Math.cos(theta) - 0.133 * flare,
      y * Math.sin(theta) + 0.366 * flare - 0.074 * Math.sin(a) * flare ** 2,
    ]
  }
  bead(shell, -0.261, 0.319, -0.014, 0.218, 0.128, 0.13, apricot)
  bead(shell, -0.127, 0.188, -0.006, 0.192, 0.119, 0.143, apricot)
  surface(
    shell,
    130,
    32,
    (u, v) => wall(u * 1.25, v),
    (u, v) => {
      if (u > 0.96) return cream
      if (u > 0.928) return pink
      if (Math.sin(tau * v) > 0.15 && Math.cos(31 * tau * u * 1.25) > 0.45) return 0xffdb95
      return Math.cos(v * tau) > 0.87 ? 0xff726b : apricot
    },
    true,
  )
  // Recess the opening behind a rounded ivory rim.
  surface(
    shell,
    48,
    14,
    (u, v) => {
      const [x, y, z] = wall(1.25, u)
      return [0.187 + v * (x - 0.187), 0.333 + v * (y - 0.333), z * v - 0.013 * (1 - v)]
    },
    (_, v) => (v < 0.59 ? 0xa33164 : v < 0.85 ? 0xf34e78 : 0xff93a0),
    true,
  )
  cord(
    shell,
    Array.from({ length: 38 }, (_, i) => wall(1.25, i / 38)),
    0.032,
    cream,
    true,
  )
  for (const u of [0.424, 0.489, 0.568, 0.638, 0.754, 0.825, 0.9, 0.954]) {
    const [x, y, z] = wall(u, 0.18)
    const a = tau * 3 * (u - 1)
    const spine = cylinder(shell, 0.008, 0.152 * u, 0xffd291, x, y, z, 0.068 * u, 12)
    spine.rotation.set(a, 0, -0.45, 'XYZ')
  }
  for (const [x, y, z, r] of [
    [-0.236, 0.122, 0.113, 0.113],
    [-0.357, 0.115, 0.049, 0.076],
    [-0.098, 0.075, 0.163, 0.058],
  ]) {
    bead(shell, x, y, z, r, r, r, pearl)
  }
  finish(shell)
  const treasure = group(base, 0.195, 0.261, 0.325)
  bead(treasure, 0, 0, 0, 0.123, 0.123, 0.123, 0xfff8ef)
  bead(treasure, -0.047, 0.058, 0.093, 0.017, 0.017, 0.01, snow)
  finish(treasure)
  mount(seat, [-0.038, 0.563, -0.097], 0.671)
  return (t, moving) => {
    treasure.position.y =
      0.261 + 0.016 * Math.sin(t * 3.57) + (moving ? 0.052 * Math.abs(Math.sin(t * 8)) : 0)
    treasure.rotation.z = Math.sin(t * 2.83) * 0.32
  }
}

export const turtle: RideBuilder = (base, seat) => {
  const mint = 0x6bda58,
    jade = 0x15a861,
    shell = 0x008a6a
  const body = group(base)
  bead(body, 0, 0.173, -0.091, 0.35, 0.164, 0.399, 0xffdc84)
  bead(body, 0, 0.231, -0.093, 0.387, 0.201, 0.409, shell)
  hoop(body, 0.373, 0.032, 0x96e745, 0, 0.195, -0.096).rotation.x = Math.PI / 2
  // Rounded hexagonal scales follow the curvature of the shell.
  for (let i = 0; i < 6; i++) {
    const angle = (i * tau) / 6
    const facet = group(body, 0.245 * Math.sin(angle), 0.375, -0.093 + 0.258 * Math.cos(angle))
    facet.rotation.set(0.489, angle, 0, 'YXZ')
    cylinder(facet, 0.115, 0.069, i % 2 ? 0x43bc35 : 0x54ce47, 0, 0, 0, 0.148, 6)
  }
  cylinder(body, 0.149, 0.065, 0x86d142, 0, 0.439, -0.093, 0.166, 6)
  bead(body, 0, 0.151, -0.493, 0.071, 0.057, 0.109, mint)
  finish(body)
  const head = group(base, 0, 0.266, 0.369)
  bead(head, 0, 0, 0, 0.229, 0.191, 0.209, mint)
  bead(head, 0, -0.077, 0.039, 0.192, 0.119, 0.171, 0xfff4c7)
  cord(
    head,
    [
      [-0.058, -0.017, 0.206],
      [0, -0.038, 0.21],
      [0.058, -0.017, 0.206],
    ],
    0.008,
    navy,
  )
  const fins = [-1, 1].map((s) => {
    bead(head, s * 0.103, 0.049, 0.175, 0.036, 0.05, 0.024, 0x16293c)
    bead(head, s * 0.101 - 0.009, 0.067, 0.196, 0.012, 0.013, 0.01, snow)
    bead(head, s * 0.148, -0.007, 0.156, 0.031, 0.014, 0.014, 0xff927d).rotation.y = s * 0.66
    const fin = group(base, s * 0.277, 0.175, 0.033)
    const paddle = bead(fin, s * 0.149, -0.007, 0.048, 0.18, 0.056, 0.092, mint)
    paddle.rotation.y = -s * 0.58
    bead(fin, s * 0.171, 0.039, 0.074, 0.039, 0.009, 0.026, jade)
    bead(fin, s * 0.107, 0.04, 0.057, 0.022, 0.008, 0.02, jade)
    bead(fin, s * 0.044, -0.034, -0.373, 0.137, 0.058, 0.082, mint).rotation.y = s * 0.7
    finish(fin)
    return fin
  })
  finish(head)
  mount(seat, [0, 0.463, -0.093], 0.721)
  return (t, moving) => {
    const beat = moving ? Math.sin(t * 10) : Math.sin(t * 2.42)
    head.rotation.y = 0.146 * Math.sin(t * 1.9)
    head.rotation.x = -0.23 + 0.097 * beat
    fins.forEach((fin, i) => {
      fin.rotation.z = (i * 2 - 1) * beat * (moving ? 0.39 : 0.153)
      fin.rotation.y = (i * 2 - 1) * Math.cos(t * (moving ? 10 : 2.42)) * 0.115
    })
  }
}
