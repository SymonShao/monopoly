import { bead, box, cylinder, group, hoop, relief, cream, gold, red, snow } from '../toys'
import { finish, mount, surface, tau, type Point, type RideBuilder } from './model'

function star(size: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = size * (i % 2 ? 0.45 : 1)
    return [radius * Math.sin((i * tau) / 10), radius * Math.cos((i * tau) / 10)]
  })
}

export const surfboard: RideBuilder = (base, seat) => {
  const water = group(base)
  bead(water, 0, 0.125, 0, 0.445, 0.125, 0.403, 0x047fca)
  bead(water, -0.021, 0.214, 0.019, 0.406, 0.132, 0.334, 0x14d0ef)
  bead(water, -0.297, 0.2, -0.225, 0.191, 0.128, 0.19, 0x0cc7ed).rotation.z = -0.35
  bead(water, -0.423, 0.14, -0.151, 0.105, 0.091, 0.1, snow)
  bead(water, -0.47, 0.19, -0.19, 0.063, 0.064, 0.063, 0xa8fdff)
  const crest = group(water, -0.209, 0.214, -0.351)
  // The wave curls up behind the rider. Its foamy edge rolls back toward the board.
  surface(
    crest,
    14,
    22,
    (u, v) => {
      const theta = -0.75 + v * 3.1,
        a = u * tau
      const taper = Math.min(1, v * 12, (1 - v) * 10)
      const radius = 0.214 + Math.cos(a) * (0.169 - 0.11 * v) * taper
      return [
        -radius * Math.cos(theta),
        0.149 + radius * Math.sin(theta),
        Math.sin(a) * taper * (0.174 - 0.073 * v),
      ]
    },
    (_, v) => (v > 0.72 ? snow : v > 0.52 ? 0x69f6ff : 0x0cc7ed),
  )
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11,
      r = 0.062 + (0.047 * (i % 3)) / 2
    bead(water, 0.421 * Math.sin(a), 0.112, 0.347 * Math.cos(a), r * 1.17, r, r, i % 3 ? snow : 0x90f7fa)
  }
  for (let i = 0; i < 5; i++) {
    bead(crest, -0.144 + i * 0.054, 0.343, -0.129 + 0.065 * i, 0.085, 0.082, 0.096, snow)
  }
  finish(water)
  const board = group(base, 0, 0.341, 0)
  board.rotation.y = 0.715
  surface(
    board,
    36,
    26,
    (u, v) => {
      const theta = tau * u,
        d = v * 2 - 1
      const section = Math.sqrt(Math.max(0, 1 - d ** 4))
      return [
        0.234 * Math.cos(theta) * section * (1 + 0.135 * d),
        0.057 * Math.sin(theta) * section + 0.099 * Math.max(d, 0) ** 3,
        d * 0.664,
      ]
    },
    (u) => {
      const x = Math.abs(Math.cos(u * tau)),
        y = Math.sin(u * tau)
      return y < -0.36 ? 0x056ca7 : y < 0.33 ? cream : x < 0.16 ? gold : x < 0.44 ? cream : red
    },
  )
  const decal = relief(board, star(0.073), 0.007, 0.01, red, 0, 0.085, 0.422)
  decal.rotation.x = -1.78
  finish(board)
  const spray = group(base, -0.348, 0.562, -0.292)
  for (const [x, y, z, r] of [
    [0, 0.161, 0.08, 0.057],
    [0.113, 0.071, 0.141, 0.049],
    [-0.11, 0.004, 0.174, 0.031],
  ]) {
    bead(spray, x, y, z, r, r * 1.3, r, 0x9afcff)
  }
  finish(spray)
  mount(seat, [0.052, 0.385, 0.045], 0.749)
  return (t, moving) => {
    const swell = Math.sin(t * (moving ? 7.64 : 2.2))
    spray.position.y = 0.562 + 0.043 * swell
    spray.rotation.z = swell * 0.217
    board.rotation.z = -0.06 * swell
    seat.rotation.z = -0.051 * swell
  }
}

export const palm: RideBuilder = (base, seat) => {
  const island = group(base)
  bead(island, 0, 0.101, 0, 0.539, 0.098, 0.505, 0x08bade)
  bead(island, 0, 0.128, 0, 0.505, 0.107, 0.471, 0x6cf3ee)
  bead(island, 0, 0.183, 0, 0.477, 0.162, 0.434, 0xffc359)
  bead(island, -0.016, 0.224, -0.015, 0.422, 0.145, 0.388, 0xffe690)
  const trunk = (u: number): Point => [
    -0.225 - 0.078 * Math.sin(Math.PI * u),
    0.269 + 0.938 * u,
    -0.118 - 0.132 * u,
  ]
  for (let i = 0; i < 8; i++) {
    const p = trunk(i / 8),
      q = trunk((i + 1) / 8)
    const log = cylinder(
      island,
      0.071 - 0.004 * i,
      0.156,
      i % 2 ? 0xcf793b : 0xac5529,
      ...p,
      0.089 - 0.004 * i,
      16,
    )
    log.rotation.z = -Math.atan2(q[0] - p[0], q[1] - p[1])
    log.rotation.x = -0.14
    log.position.lerp({ x: q[0], y: q[1], z: q[2] }, 0.5)
  }
  const shell = relief(island, star(0.094), 0.018, 0.018, red, -0.175, 0.284, 0.288)
  shell.rotation.set(-0.928, 0.244, 0.25)
  for (let i = 0; i < 4; i++) {
    const grass = bead(
      island,
      -0.291 + 0.053 * i,
      0.321,
      0.046,
      0.037,
      0.119,
      0.053,
      i % 2 ? 0x60c61e : 0x85dd23,
    )
    grass.rotation.z = 0.745 - 0.486 * i
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    bead(
      island,
      0.291 + Math.sin(a) * 0.059,
      0.292 + 0.036 * Math.cos(a),
      0.223 - 0.041 * Math.cos(a),
      0.05,
      0.046,
      0.048,
      snow,
    )
  }
  bead(island, 0.292, 0.316, 0.258, 0.036, 0.036, 0.036, gold)
  finish(island)
  const crown = group(base, ...trunk(1))
  for (let i = 0; i < 9; i++) {
    const leaf = group(crown)
    const high = i % 2 === 0
    leaf.rotation.y = (i * tau) / 9
    const length = (Math.sin(leaf.rotation.y) < 0 ? 0.338 : 0.418) * (high ? 0.9 : 1)
    const blade = (u: number, v: number, underside = false): Point => {
      const w = 2 * v - 1
      const arc = (high ? 0.179 : 0.121) * Math.sin(u * Math.PI) - u * u * (high ? 0.014 : 0.203)
      const span = Math.sin(Math.PI * u) ** 0.64
      const notch = 0.015 * (1 - Math.cos(tau * 4 * u)) * Math.abs(w)
      return [
        w * span * (0.116 - notch),
        arc - 0.047 * span * Math.abs(w) - (underside ? 0.018 : 0),
        length * u,
      ]
    }
    for (const under of [false, true]) {
      surface(
        leaf,
        16,
        4,
        (u, v) => blade(u, v, under),
        (_, v) => (under ? 0x00a854 : high ? (v < 0.5 ? 0x9add20 : 0x70ce29) : v < 0.5 ? 0x21c446 : 0x16b363),
        under,
      )
    }
    for (const side of [0, 1]) {
      surface(leaf, 16, 1, (u, v) => blade(u, side, !!v), 0x14a84a, side === 0)
    }
  }
  bead(crown, 0, 0.036, 0, 0.074, 0.067, 0.073, 0x89cf22)
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + 0.452
    bead(
      crown,
      0.086 * Math.cos(a),
      -0.048,
      0.086 * Math.sin(a),
      0.084,
      0.096,
      0.084,
      i === 1 ? 0xa44e25 : 0xc36623,
    )
  }
  finish(crown)
  mount(seat, [0.134, 0.344, 0.103], 0.721)
  return (t, moving) => {
    crown.rotation.z = Math.sin(t * (moving ? 6.5 : 2.13)) * (moving ? 0.152 : 0.058)
    crown.rotation.x = -0.062 * Math.cos(2.41 * t)
  }
}

export const compass: RideBuilder = (base, seat) => {
  const brass = 0xe88815,
    light = 0xffd043,
    marine = 0x003f64
  const foot = group(base)
  cylinder(foot, 0.363, 0.071, brass, 0, 0.043, -0.064, 0.405, 40)
  cylinder(foot, 0.336, 0.077, marine, 0, 0.109, -0.073, 0.36, 40)
  cylinder(foot, 0.171, 0.417, brass, 0, 0.322, -0.238, 0.216, 32).scale.z = 0.63
  cylinder(foot, 0.185, 0.058, light, 0, 0.533, -0.244, 0.174).scale.z = 0.61
  finish(foot, true)
  const face = group(base, 0, 0.345, 0.036)
  face.rotation.x = 0.641
  const ring = group(face)
  cylinder(ring, 0.493, 0.104, brass, 0, -0.014, 0, 0.478, 48)
  cylinder(ring, 0.464, 0.081, light, 0, 0.015, 0, 0.479, 48)
  cylinder(ring, 0.421, 0.049, marine, 0, 0.042, 0, 0.437, 48)
  hoop(ring, 0.446, 0.024, light, 0, 0.062).rotation.x = Math.PI / 2
  hoop(ring, 0.391, 0.007, cream, 0, 0.068).rotation.x = Math.PI / 2
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    const point = group(ring)
    point.rotation.y = a
    box(point, 0.014, 0.015, i % 3 ? 0.046 : 0.073, 0.005, cream, 0, 0.069, 0.363)
    if (i % 3 === 0) {
      const marker = relief(
        point,
        [
          [-0.038, 0.244],
          [0, 0.316],
          [0.038, 0.244],
          [0, 0.082],
        ],
        0.008,
        0.004,
        i % 6 ? 0x56b8c8 : light,
        0,
        0.071,
      )
      marker.rotation.x = -Math.PI / 2
    }
  }
  const bow = group(ring)
  bow.rotation.y = -0.992
  hoop(bow, 0.083, 0.026, light, 0, 0, -0.575).rotation.x = Math.PI / 2
  cylinder(bow, 0.064, 0.094, brass, 0, 0, -0.495).rotation.x = Math.PI / 2
  finish(ring, true)
  const needle = group(face)
  for (const s of [-1, 1]) {
    const half = relief(
      needle,
      [
        [-0.068, 0],
        [0, 0.345 * s],
        [0.068, 0],
      ],
      0.024,
      0.009,
      s > 0 ? red : snow,
      0,
      0.086,
    )
    half.rotation.x = -Math.PI / 2
  }
  cylinder(needle, 0.071, 0.04, brass, 0, 0.127)
  bead(needle, 0, 0.142, 0, 0.056, 0.035, 0.056, gold)
  finish(needle)
  mount(seat, [0, 0.558, -0.229], 0.675)
  return (t, moving) => {
    needle.rotation.y =
      0.987 + 0.196 * Math.sin(2.6 * t) + 0.052 * Math.cos(6.7 * t) + (moving ? 0.46 * Math.sin(11 * t) : 0)
  }
}
