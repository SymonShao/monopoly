import * as THREE from 'three'

export type Point = [number, number, number]
export type Joint = { bone: THREE.Bone; index: number; origin: THREE.Vector3 }
export type Attachment = Joint | [Joint, Joint, (point: THREE.Vector3) => number]

/** Build all the coloured parts in bind space so a mascot takes one draw call. */
export function makeSkin() {
  const bones: THREE.Bone[] = []
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  const joints: number[] = [],
    weights: number[] = []
  const point = new THREE.Vector3()
  const paint = new THREE.Color()

  function joint(name: string, at: Point, parent?: Joint): Joint {
    const bone = new THREE.Bone()
    bone.name = name
    const origin = new THREE.Vector3(...at)
    bone.position.copy(origin)
    if (parent) {
      bone.position.sub(parent.origin)
      parent.bone.add(bone)
    }
    return { bone, index: bones.push(bone) - 1, origin }
  }

  function vertex(attachment: Attachment) {
    positions.push(point.x, point.y, point.z)
    colors.push(paint.r, paint.g, paint.b)
    if (Array.isArray(attachment)) {
      const [a, b, blend] = attachment
      const t = THREE.MathUtils.clamp(blend(point), 0, 1)
      joints.push(a.index, b.index, 0, 0)
      weights.push(1 - t, t, 0, 0)
    } else {
      joints.push(attachment.index, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
  }

  // Tapered, smooth ellipsoids with a welded seam and one vertex per pole.
  function oval(
    attachment: Attachment,
    color: string,
    center: Point,
    radius: Point,
    rotation: Point = [0, 0, 0],
    taper = 0,
  ) {
    paint.set(color)
    const offset = new THREE.Vector3(...center)
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation))
    const size = Math.max(...radius)
    const n = size > 0.3 ? 32 : size > 0.1 ? 20 : size > 0.025 ? 14 : 10
    const m = Math.round(n * 0.65)
    let row = positions.length / 3
    for (let i = 0; i <= m; i++) {
      const y = Math.cos((i * Math.PI) / m)
      const width = Math.sin((i * Math.PI) / m) * (1 - taper * y)
      const columns = i === 0 || i === m ? 1 : n
      for (let j = 0; j < columns; j++) {
        const angle = (j * 2 * Math.PI) / n
        point.set(radius[0] * Math.cos(angle) * width, radius[1] * y, radius[2] * Math.sin(angle) * width)
        point.applyQuaternion(turn).add(offset)
        vertex(attachment)
      }
      if (i === m) break
      const next = row + columns
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        if (i > 0) indices.push(row + j, row + k, next + (i === m - 1 ? 0 : j))
        if (i < m - 1) indices.push(row + (k % columns), next + k, next + j)
      }
      row = next
    }
  }

  function stroke(attachment: Attachment, color: string, path: Point[], radius: number) {
    paint.set(color)
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
    const steps = Math.max(5, path.length * 3)
    const tube = new THREE.TubeGeometry(curve, steps, radius, 8)
    const base = positions.length / 3
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j < 8; j++) {
        point.fromBufferAttribute(tube.attributes.position, i * 9 + j)
        vertex(attachment)
        if (i === 0) continue
        const a = base + (i - 1) * 8 + j
        const b = base + (i - 1) * 8 + ((j + 1) % 8)
        indices.push(a, a + 8, b, a + 8, b + 8, b)
      }
    }
    tube.dispose()
    const cap: Point = [radius, radius, radius]
    oval(attachment, color, path[0], cap)
    oval(attachment, color, path[path.length - 1], cap)
  }

  function finish() {
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(indices)
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
    geometry.computeVertexNormals()
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.57 })
    const mesh = new THREE.SkinnedMesh(geometry, material)
    mesh.add(bones[0])
    mesh.bind(new THREE.Skeleton(bones))
    mesh.castShadow = true
    // Includes the reach of the tail and raised paws throughout a jump.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.12)
    return mesh
  }

  return { joint, oval, stroke, finish }
}
