import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Vec3 } from './layout'
import { mats, type MaterialName } from './materials'

const matrix = new THREE.Matrix4()
const euler = new THREE.Euler()
const quaternion = new THREE.Quaternion()
const one = new THREE.Vector3(1, 1, 1)

interface Options {
  rotate?: Vec3
  /** Casts a real-time shadow (default true). */
  shadow?: boolean
}

/**
 * Collects static geometry and merges it into one mesh per material, so a whole
 * room costs a handful of draw calls.
 */
export class Batch {
  private parts = new Map<string, THREE.BufferGeometry[]>()

  add(material: MaterialName, geometry: THREE.BufferGeometry, at: Vec3, { rotate, shadow = true }: Options = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    quaternion.setFromEuler(euler.set(...(rotate ?? [0, 0, 0])))
    g.applyMatrix4(matrix.compose(new THREE.Vector3(...at), quaternion, one))
    const key = `${material}|${shadow}`
    this.parts.set(key, [...(this.parts.get(key) ?? []), g])
    return this
  }

  /** Box centred on x/z with its base at y, textured at real-world scale. */
  box(material: MaterialName, size: Vec3, at: Vec3, options?: Options) {
    const [w, h, d] = size
    const g = new THREE.BoxGeometry(w, h, d)
    const tile = mats[material].userData.tile as number | undefined
    if (tile) {
      const uv = g.attributes.uv
      const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
      for (let i = 0; i < uv.count; i++) {
        const [u, v] = faces[Math.floor(i / 4)]
        uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile)
      }
    }
    return this.add(material, g, [at[0], at[1] + h / 2, at[2]], options)
  }

  /** Box with softened edges, for furniture and equipment. */
  soft(material: MaterialName, size: Vec3, at: Vec3, radius = 0.03, options?: Options) {
    const r = Math.min(radius, size[0] / 2.01, size[1] / 2.01, size[2] / 2.01)
    return this.add(material, new RoundedBoxGeometry(...size, 2, r), [at[0], at[1] + size[1] / 2, at[2]], options)
  }

  cylinder(material: MaterialName, [top, bottom, height]: Vec3, at: Vec3, options?: Options, sides = 24) {
    return this.add(material, new THREE.CylinderGeometry(top, bottom, height, sides), [at[0], at[1] + height / 2, at[2]], options)
  }

  /** Contact shadow on the floor. */
  ground(width: number, depth: number, at: Vec3) {
    const g = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2)
    return this.add('blob', g, [at[0], at[1] + 0.012, at[2]], { shadow: false })
  }

  build() {
    const group = new THREE.Group()
    for (const [key, geometries] of this.parts) {
      const [name, shadow] = key.split('|') as [MaterialName, string]
      const material = mats[name]
      const mesh = new THREE.Mesh(mergeGeometries(geometries), material)
      const solid = !material.transparent && !(material instanceof THREE.MeshBasicMaterial)
      mesh.castShadow = solid && shadow === 'true'
      mesh.receiveShadow = solid
      if (name === 'blob') mesh.renderOrder = 1
      geometries.forEach((g) => g.dispose())
      group.add(mesh)
    }
    this.parts.clear()
    return group
  }
}

export interface Placement {
  at: Vec3
  rotate?: Vec3
  scale?: number | Vec3
  color?: THREE.ColorRepresentation
}

export function instances(geometry: THREE.BufferGeometry, material: THREE.Material, placements: Placement[], shadow = false) {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length)
  const scale = new THREE.Vector3()
  const color = new THREE.Color()
  placements.forEach((p, i) => {
    quaternion.setFromEuler(euler.set(...(p.rotate ?? [0, 0, 0])))
    if (typeof p.scale === 'object') scale.set(...p.scale)
    else scale.setScalar(p.scale ?? 1)
    mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(...p.at), quaternion, scale))
    if (p.color) mesh.setColorAt(i, color.set(p.color))
  })
  mesh.castShadow = shadow
  mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

/** Turns a finished batch into instances: used for desks, chairs and other repeated furniture. */
export function repeat(batch: Batch, placements: Placement[]) {
  const group = new THREE.Group()
  for (const child of batch.build().children as THREE.Mesh[]) {
    const mesh = instances(child.geometry, child.material as THREE.Material, placements, child.castShadow)
    mesh.receiveShadow = child.receiveShadow
    mesh.renderOrder = child.renderOrder
    group.add(mesh)
  }
  return group
}
