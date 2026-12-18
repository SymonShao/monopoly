import * as THREE from 'three'
import { catamaran, conch, turtle } from './pieces/sea'
import { surfboard, palm, compass } from './pieces/island'

const pieces = [catamaran, conch, turtle, surfboard, palm, compass]

/** The seat carries an independently skinned mascot, facing local +Z. */
export function createRide(kind: number) {
  const root = new THREE.Group()
  const base = new THREE.Group()
  const seat = new THREE.Group()
  root.add(base)
  base.add(seat)
  const animate = (pieces[kind] ?? catamaran)(base, seat)
  function update(time: number, moving: boolean) {
    const t = time + 0.58 * kind
    const swell = Math.sin(t * (moving ? 7.5 : 2.15))
    base.rotation.x = moving ? -0.047 + 0.054 * swell : 0.012 * swell
    base.rotation.z = (moving ? 0.061 : 0.018) * Math.cos(t * (moving ? 6.1 : 2.38))
    base.position.y = moving ? 0.052 : 0.011 + 0.006 * swell
    animate(t, moving)
  }
  update(0, false)
  return { root, seat, update }
}
