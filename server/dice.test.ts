import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Mesh, Vector3 } from 'three'
import { makeDie, poseDie } from '../src/toys'

// Each raised pip is a flattened sphere with one highest point. Count the
// actual mesh peaks in world space, independently of the face rotation table.
function pipsOnTop(die: ReturnType<typeof makeDie>) {
  die.updateMatrixWorld()
  const mesh = die.children[0] as Mesh
  const vertices = mesh.geometry.getAttribute('position')
  const v = new Vector3()
  const peaks = new Set<string>()
  let height = -Infinity
  for (let i = 0; i < vertices.count; i++) {
    v.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld)
    if (v.y > height + 1e-6) {
      height = v.y
      peaks.clear()
    }
    if (Math.abs(v.y - height) < 1e-6) peaks.add(`${Math.round(v.x * 100)},${Math.round(v.z * 100)}`)
  }
  return peaks.size
}

test('the single die and both dice show the server value on top from landing through dismissal', () => {
  const die = makeDie()
  for (const lane of [-1, 0, 1] as const) {
    for (let value = 1; value <= 6; value++) {
      for (const progress of [0.55, 0.8, 0.96]) {
        poseDie(die, value, lane, progress)
        assert.equal(pipsOnTop(die), value, `lane ${lane}, roll ${value}, progress ${progress}`)
      }
    }
  }
})
