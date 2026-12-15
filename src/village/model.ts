import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type P = [number, number, number]
export type XZ = [number, number]
const cube = new T.BoxGeometry()
const sphere = new T.SphereGeometry(1, 10, 7)
const circle = new T.CircleGeometry(1, 20)
const up = new T.Vector3(0, 1, 0)
const cylinders = new Map<string, T.CylinderGeometry>()
const color = new T.Color()
const v = new T.Vector3()

// Bake locally transformed pieces into one indexed, vertex-colored mesh per moving part.
export class Model {
  private matrix = new T.Matrix4()
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private indices: number[] = []

  local(at: P, yaw: number, fn: () => void, scale = 1) {
    const saved = this.matrix
    this.matrix = new T.Matrix4()
      .makeRotationY(yaw)
      .scale(new T.Vector3(scale, scale, scale))
      .setPosition(...at)
      .premultiply(saved)
    fn()
    this.matrix = saved
  }

  add(geo: T.BufferGeometry, tint: number, at: P, size: P = [1, 1, 1], rotation?: P | T.Quaternion) {
    const world = new T.Matrix4()
    if (rotation instanceof T.Quaternion) world.makeRotationFromQuaternion(rotation)
    else if (rotation) world.makeRotationFromEuler(new T.Euler(...rotation))
    world
      .scale(new T.Vector3(...size))
      .setPosition(...at)
      .premultiply(this.matrix)
    const transform = new T.Matrix3().getNormalMatrix(world)
    const first = this.positions.length / 3
    const { position, normal } = geo.attributes
    color.setHex(tint)
    for (let i = 0; i < position.count; ++i) {
      v.fromBufferAttribute(position, i).applyMatrix4(world)
      this.positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(transform)
      this.normals.push(v.x, v.y, v.z)
      this.colors.push(color.r, color.g, color.b)
    }
    if (geo.index) {
      for (const i of geo.index.array) this.indices.push(i + first)
    } else {
      for (let i = 0; i < position.count; ++i) this.indices.push(i + first)
    }
  }

  box(at: P, size: P, tint: number, radius = 0, rotate?: P) {
    if (radius) this.add(new RoundedBoxGeometry(...size, 1, radius), tint, at, undefined, rotate)
    else this.add(cube, tint, at, size, rotate)
  }

  ball(at: P, radii: P, tint: number, rotate?: P) {
    this.add(sphere, tint, at, radii, rotate)
  }

  oval(x: number, y: number, z: number, rx: number, rz: number, tint: number) {
    this.add(circle, tint, [x, y, z], [rx, rz, 1], [-Math.PI / 2, 0, 0])
  }

  post(a: P, b: P, radius: number, tint: number, endRadius = radius, sides = 10) {
    const key = sides + '/' + endRadius / radius
    let geo = cylinders.get(key)
    if (!geo) {
      geo = new T.CylinderGeometry(endRadius / radius, 1, 1, sides)
      cylinders.set(key, geo)
    }
    const start = new T.Vector3(...a)
    const end = new T.Vector3(...b)
    const axis = end.clone().sub(start)
    const height = axis.length()
    const rotation = new T.Quaternion().setFromUnitVectors(up, axis.normalize())
    this.add(geo, tint, start.lerp(end, 0.5).toArray(), [radius, height, radius], rotation)
  }

  mesh(name: string, material?: T.Material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setIndex(this.indices)
    const mesh = new T.Mesh(
      geo,
      material ?? new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.81 }),
    )
    mesh.castShadow = mesh.receiveShadow = true
    mesh.name = name
    return mesh
  }
}

// A few soft, baked contact shadows keep the miniatures grounded at low shadow resolution.
export class Contacts {
  private coords: number[] = []
  private colors: number[] = []
  private indices: number[] = []

  at(x: number, y: number, z: number, rx: number, rz: number, opacity = 0.25) {
    const first = this.coords.length / 3
    this.coords.push(x, y, z)
    this.colors.push(0.054, 0.103, 0.039, opacity)
    for (let i = 0; i <= 24; i++) {
      const a = (i * Math.PI) / 12
      this.coords.push(x + rx * Math.cos(a), y, z + rz * Math.sin(a))
      this.colors.push(0.054, 0.103, 0.039, 0)
      if (i) this.indices.push(first, first + i + 1, first + i)
    }
  }

  mesh() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.coords, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 4))
    geometry.setIndex(this.indices)
    return new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    )
  }
}
