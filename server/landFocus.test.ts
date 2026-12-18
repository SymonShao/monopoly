import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, Mesh, OrthographicCamera, Vector3 } from 'three'
import { CORAL_COLORS, CORAL_TILES, TILES } from '../shared/game'
import { createLandFocus, districtLands } from '../src/landFocus'
import { createBandNames } from '../src/tileNames'

test('district selection skips intervening events and spans corners on the small board', () => {
  assert.deepEqual(districtLands(CORAL_TILES, 8).map(t => t.id), [6, 8, 9])
  assert.deepEqual(districtLands(TILES, 5).map(t => t.id), [5, 8, 9])
  for (const tile of CORAL_TILES) {
    if (tile.kind !== 'land') assert.deepEqual(districtLands(CORAL_TILES, tile.id), [])
  }
})

test('selection survives hover exit, replaces all previous markers and clears on deselection', () => {
  const scene = new Group()
  const focus = createLandFocus(scene, CORAL_TILES, id => new Vector3(id, 0, 0), () => 0, 1, 1.5)
  const marked = () => scene.children.filter(c => c.visible).map(c => c.position.x).sort((a, b) => a - b)
  focus.highlightLand(8)
  assert.deepEqual(marked(), [8])
  focus.select(8)
  focus.highlightLand(-1)
  assert.deepEqual(marked(), [6, 8, 9])
  focus.select(1)
  assert.deepEqual(marked(), [1, 3])
  focus.select(-1)
  assert.deepEqual(marked(), [])
})

test('the band mesh draws one readable name on hover, multiple on drag, none at rest or too small', () => {
  const scene = new Group()
  const camera = new OrthographicCamera(-6, 6, 6, -6)
  camera.position.y = 10
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const ctx = { fillRect() {}, fillText() {}, measureText: (name: string) => ({ width: 64 * name.length }) }
  const doc = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => ctx }) },
  })
  try {
    const update = createBandNames(scene, CORAL_TILES, CORAL_COLORS, () => new Vector3(), {
      width: 0.813, height: 0.073, depth: 0.347, y: 0.006, z: -0.543, yaw: side => side * Math.PI / 2,
    })
    const mesh = scene.children[0] as Mesh
    const count = () => mesh.visible ? mesh.geometry.drawRange.count / 6 : 0
    assert.equal(count(), 0)
    update(camera, 1200, 1200, 8, false)
    assert.equal(count(), 1)
    update(camera, 1200, 1200, 7, false)
    assert.equal(count(), 0)
    update(camera, 1200, 1200, -1, true)
    assert.equal(count(), CORAL_TILES.filter(t => t.kind === 'land').length)
    update(camera, 1200, 1200, -1, false)
    assert.equal(count(), 0)
    update(camera, 200, 200, 8, false)
    assert.equal(count(), 0)
    update(camera, 200, 200, -1, true)
    assert.equal(count(), 0)
  } finally {
    if (doc) Object.defineProperty(globalThis, 'document', doc)
    else Reflect.deleteProperty(globalThis, 'document')
  }
})
