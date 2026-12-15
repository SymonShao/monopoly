import * as THREE from 'three'
import { makeSkin, type Attachment, type Joint, type Point } from './characters/skin'

export type CharacterPose = 'idle' | 'walk' | 'celebrate' | 'wave'

const white = '#fff9e6',
  cream = '#ffeec4',
  ink = '#2a1926',
  blush = '#ff9286'
const palettes = [
  { coat: '#ff5526', paw: '#7c3031', belly: white, scarf: '#01b6b4' },
  { coat: '#0678df', paw: '#ff9213', belly: white, scarf: '#ffb20f' },
  { coat: '#ffb11b', paw: white, belly: cream, scarf: '#008ec5' },
  { coat: '#27d996', paw: '#49e69a', belly: '#fff5b8', scarf: '#ff5d42' },
]

/** Local +Z is forward. Feet meet y=0. Angles in the rig use radians. */
export function createCharacter(id: number) {
  const kind = palettes[id] ? id : 0
  const fox = kind === 0,
    penguin = kind === 1,
    cat = kind === 2,
    frog = kind === 3
  const { coat, paw, belly, scarf } = palettes[kind]
  const { joint, oval, stroke, finish } = makeSkin()
  const hips = joint('Hips', [0, 0.218, 0])
  const chest = joint('Spine', [0, 0.347, 0], hips)
  const head = joint('Head', [0, 0.9, 0], chest)
  const tail = joint('Tail', [0.097, 0.23, -0.13], hips)
  const tailTip = joint('TailTip', [0.321, 0.348, -0.417], tail)
  const limbs: {
    side: number
    shoulder: Joint
    elbow: Joint
    leg: Joint
    ankle: Joint
    ear: Joint
    eye: Joint
  }[] = []
  const torso: Attachment = [hips, chest, (p) => (p.y - 0.24) / 0.2]
  oval(torso, coat, [0, 0.325, 0], [0.265, 0.266, 0.222], [0, 0, 0], 0.11)
  oval(torso, belly, [0, 0.32, 0.115], [0.192, 0.207, 0.126])
  oval(chest, coat, [0, 0.574, 0], [0.166, 0.118, 0.153])
  oval(chest, scarf, [0, 0.531, 0.012], [0.253, 0.073, 0.224], [0, 0, 0.06])
  if (cat) {
    oval(chest, '#ff8d00', [0, 0.454, 0.246], [0.065, 0.069, 0.047])
    oval(chest, '#ffde3a', [0, 0.465, 0.25], [0.064, 0.061, 0.048])
    oval(chest, '#b34e13', [0, 0.446, 0.295], [0.014, 0.018, 0.009])
  } else {
    oval(chest, scarf, [0.096, 0.423, 0.222], [0.052, 0.114, 0.037], [0.18, 0.1, 0.53])
    oval(chest, scarf, [0.164, 0.465, 0.189], [0.046, 0.087, 0.03], [0.16, 0.1, 0.99])
    oval(chest, scarf, [0.05, 0.497, 0.229], [0.065, 0.064, 0.048])
  }

  if (fox || cat) {
    const brush: Attachment = [tail, tailTip, (p) => (p.y - 0.28) / 0.21]
    if (fox) {
      oval(brush, coat, [0.269, 0.332, -0.366], [0.152, 0.292, 0.16], [-0.7, 0.04, -0.8])
      oval(tailTip, cream, [0.408, 0.475, -0.502], [0.109, 0.179, 0.123], [-0.49, 0, -0.43], 0.55)
    } else {
      stroke(
        brush,
        coat,
        [
          [0.09, 0.217, -0.117],
          [0.204, 0.185, -0.31],
          [0.401, 0.291, -0.422],
          [0.465, 0.515, -0.39],
        ],
        0.065,
      )
      oval(tailTip, '#ec6e15', [0.464, 0.514, -0.39], [0.068, 0.065, 0.068])
      oval(tailTip, cream, [0.452, 0.569, -0.372], [0.066, 0.082, 0.066], [0.35, 0, 0.32])
    }
  }

  if (frog) {
    oval(head, coat, [0, 0.903, 0], [0.463, 0.313, 0.403])
    oval(head, belly, [0, 0.779, 0.115], [0.373, 0.198, 0.305])
    stroke(
      head,
      ink,
      [
        [-0.152, 0.891, 0.376],
        [-0.093, 0.849, 0.402],
        [0, 0.834, 0.414],
        [0.093, 0.849, 0.402],
        [0.152, 0.891, 0.376],
      ],
      0.012,
    )
  } else if (penguin) {
    oval(head, coat, [0, 0.949, 0], [0.431, 0.413, 0.405], [0, 0, 0], 0.1)
    oval(head, white, [0, 0.826, 0.175], [0.315, 0.245, 0.241])
    oval(head, '#ee6d0b', [0, 0.843, 0.421], [0.089, 0.048, 0.077])
    oval(head, '#ffb410', [0, 0.885, 0.42], [0.107, 0.053, 0.094])
  } else {
    oval(head, coat, [0, 0.913, 0], [0.442, 0.375, 0.4], [0, 0, 0], 0.115)
    oval(head, fox ? white : cream, [0, 0.762, 0.209], [0.306, 0.18, 0.19])
    if (cat) {
      for (const s of [-1, 0, 1]) {
        oval(
          head,
          '#ee6f0f',
          [0.092 * s, 1.202 + Math.abs(s) * 0.002, 0.207],
          [0.042, s === 0 ? 0.116 : 0.087, 0.028],
          [-0.89, 0.22 * s, -0.14 * s],
        )
      }
    }
    const muzzle = fox ? 0.416 : 0.399
    oval(head, white, [0, 0.834, muzzle - 0.045], [0.073, 0.051, 0.093])
    oval(head, fox ? ink : '#a44132', [0, 0.861, muzzle + 0.05], [0.046, 0.033, 0.023], [0, 0, 0], -0.29)
    oval(head, ink, [0, 0.799, muzzle + 0.031], [0.038, 0.038, 0.015], [0, 0, 0], -0.19)
    oval(head, '#ff7375', [0, 0.785, muzzle + 0.04], [0.026, 0.016, 0.009])
    stroke(
      head,
      ink,
      [
        [-0.072, 0.826, muzzle + 0.04],
        [-0.037, 0.81, muzzle + 0.046],
        [0, 0.824, muzzle + 0.046],
        [0.037, 0.81, muzzle + 0.046],
        [0.072, 0.826, muzzle + 0.04],
      ],
      0.01,
    )
  }

  for (const s of [-1, 1]) {
    const at = (x: number, y: number, z: number): Point => [s * x, y, z]
    const side = s > 0 ? 'L' : 'R'
    const shoulder = joint('Shoulder.' + side, at(0.2, 0.481, 0), chest)
    const elbow = joint('Forearm.' + side, at(0.307, 0.34, 0.018), shoulder)
    const leg = joint('Thigh.' + side, at(0.124, 0.227, 0), hips)
    const ankle = joint('Ankle.' + side, at(0.133, 0.105, 0), leg)
    const ear = joint('Ear.' + side, at(0.232, 1.099, -0.05), head)

    const arm: Attachment = [shoulder, elbow, (p) => (0.393 - p.y) / 0.102]
    oval(
      arm,
      coat,
      at(0.289, 0.368, 0.024),
      penguin ? [0.075, 0.198, 0.096] : [0.087, 0.171, 0.094],
      [-0.18, 0, s * 0.59],
      -0.13,
    )
    if (!penguin) oval(elbow, paw, at(0.349, 0.272, 0.051), [0.083, 0.089, 0.094], [-0.12, 0, s * 0.59])
    oval([leg, ankle, (p) => (0.171 - p.y) / 0.082], coat, at(0.127, 0.165, 0), [0.098, 0.127, 0.103])
    oval(ankle, paw, at(0.133, 0.085, 0.043), penguin ? [0.132, 0.085, 0.172] : [0.113, 0.085, 0.134], [
      0,
      s * 0.124,
      0,
    ])

    let eyePos: Point
    if (frog) {
      oval(ear, coat, at(0.214, 1.191, 0.048), [0.205, 0.22, 0.227])
      oval(ear, white, at(0.214, 1.217, 0.168), [0.151, 0.157, 0.143])
      oval(head, '#069361', at(0.045, 0.966, 0.395), [0.014, 0.021, 0.011], [0, 0, s * 0.31])
      oval(head, blush, at(0.281, 0.923, 0.317), [0.067, 0.037, 0.015], [-0.02, s * 0.55, 0.06])
      eyePos = at(0.207, 1.215, 0.293)
    } else if (penguin) {
      oval(ear, coat, at(0.064, 1.326, -0.024), [0.069, 0.126, 0.071], [-0.48, 0, -0.75 * s], 0.21)
      oval(head, white, at(0.112, 0.921, 0.175), [0.24, 0.267, 0.254], [0, 0, -0.2 * s])
      oval(head, blush, at(0.246, 0.855, 0.375), [0.056, 0.03, 0.013], [0.05, s * 0.55, 0.05])
      eyePos = at(0.146, 0.963, 0.422)
    } else {
      const tilt: Point = [-0.05, s * 0.23, -0.31 * s]
      oval(ear, coat, at(0.269, 1.213, -0.024), [0.157, 0.236, 0.133], tilt, 0.59)
      oval(ear, fox ? '#a83523' : '#f88a17', at(0.287, 1.235, 0.023), [0.111, 0.162, 0.112], tilt, 0.49)
      oval(ear, '#ff9681', at(0.293, 1.239, 0.061), [0.087, 0.127, 0.087], tilt, 0.46)
      if (fox) {
        oval(head, white, at(0.186, 0.783, 0.191), [0.246, 0.18, 0.196], [0, 0, s * 0.21])
        oval(head, white, at(0.363, 0.834, 0.166), [0.074, 0.13, 0.102], [0, 0, -s * 1.19], 0.32)
        oval(head, cream, at(0.186, 1.078, 0.297), [0.043, 0.021, 0.014], [-0.57, s * 0.44, -0.19 * s])
      } else {
        for (const h of [0, 1]) {
          oval(
            head,
            '#f17216',
            at(0.389, 0.838 + 0.075 * h, 0.181),
            [0.084, 0.024, 0.018],
            [0, 0.99 * s, (0.13 + 0.1 * h) * s],
          )
        }
      }
      oval(head, white, at(0.053, 0.815, fox ? 0.386 : 0.367), [0.084, 0.071, 0.075])
      oval(head, blush, at(0.264, 0.853, fox ? 0.373 : 0.336), [0.056, 0.028, 0.012], [0.06, 0.5 * s, 0.02])
      eyePos = at(0.162, 0.951, 0.37)
    }
    const eye = joint('Eye.' + side, eyePos, frog ? ear : head)
    const [x, y, z] = eyePos
    oval(eye, ink, eyePos, frog ? [0.078, 0.098, 0.046] : [0.055, 0.074, 0.029], [0, frog ? 0 : s * 0.29, 0])
    oval(
      eye,
      '#ffffff',
      [x - 0.012, y + 0.026, z + (frog ? 0.043 : 0.026) + (frog ? 0 : 0.003 * s)],
      [0.017, 0.021, 0.009],
    )
    oval(
      eye,
      '#ffcdb0',
      [x + 0.015, y - 0.031, z + (frog ? 0.041 : 0.025) - (frog ? 0 : 0.004 * s)],
      [0.008, 0.009, 0.006],
    )
    limbs.push({ side: s, shoulder, elbow, leg, ankle, ear, eye })
  }

  const root = new THREE.Group()
  root.name = ['Fox', 'Penguin', 'Cat', 'Frog'][kind]
  root.add(finish())

  let previous = -Infinity,
    walk = 0,
    wave = 0,
    cheer = 0
  function update(time: number, state: CharacterPose) {
    const t = time + kind * 0.834
    const blend = time < previous ? 1 : 1 - Math.exp((previous - time) * 19)
    previous = time
    walk += (Number(state === 'walk') - walk) * blend
    wave += (Number(state === 'wave') - wave) * blend
    cheer += (Number(state === 'celebrate') - cheer) * blend
    const breath = Math.sin(t * 2.65)
    const step = Math.sin(t * 15)
    const leap = cheer * Math.max(0, Math.sin(t * 9.7))
    const blink = ((t + 0.53) % 4.35) - 3.65
    hips.bone.position.y = 0.218 + walk * 0.031 * step * step + 0.161 * leap
    chest.bone.scale.y = 1 + 0.019 * breath
    chest.bone.rotation.set(0.085 * walk, -0.116 * step * walk, 0.025 * breath - 0.06 * wave)
    head.bone.rotation.set(
      -0.223 + 0.031 * breath - 0.051 * leap,
      0.095 * Math.sin(t * 1.7),
      0.044 * Math.sin(t * 2.15) + 0.095 * wave - 0.082 * walk * step,
    )
    tail.bone.rotation.y = 0.32 * Math.sin(t * 4.8)
    tailTip.bone.rotation.z = 0.17 * Math.sin(t * 5.3)
    for (const { side, shoulder, elbow, leg, ankle, ear, eye } of limbs) {
      const hello = side === 1 ? wave : 0
      const up = hello + cheer
      const swing = side * step * walk
      const raised = Math.max(0, -side * Math.cos(t * 15)) * walk
      shoulder.bone.position.set(side * (0.2 + 0.027 * up), 0.134 + 0.055 * up, 0.032 * up)
      shoulder.bone.rotation.set(
        -0.055 - 0.76 * swing - 0.13 * up,
        0,
        side * (0.048 * breath + up * 1.03 + 0.126 * leap),
      )
      elbow.bone.rotation.z = side * (0.23 * walk + 0.93 * up + 0.41 * hello * Math.sin(t * 12))
      leg.bone.rotation.x = 0.64 * swing - 0.2 * raised
      leg.bone.rotation.z = side * 0.23 * leap
      leg.bone.position.y = 0.009 + 0.043 * raised
      ankle.bone.rotation.x = -0.36 * swing + 0.33 * raised
      ear.bone.rotation.z = side * (0.035 * breath + 0.09 * leap + (penguin ? 0.14 * step * walk : 0))
      eye.bone.scale.y = THREE.MathUtils.clamp(Math.abs(blink) * 12.5, 0.073, 1)
    }
  }
  update(0, 'idle')
  return { root, update }
}
