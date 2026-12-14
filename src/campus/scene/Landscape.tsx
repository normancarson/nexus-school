import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { useCampus } from '../store'
import { Batch, instances, repeat, type Placement } from '../world/batch'
import { leafTexture, mats } from '../world/materials'
import { seeded } from '../world/textures'
import { SUN } from './Lighting'

const HORIZON = new THREE.Color('#c7b3a0')

/** Sky, hills, gardens and the arrival court. */
export function Landscape() {
  const quality = useCampus((s) => s.quality)
  const { group, sky, foliage } = useMemo(() => build(quality === 'low' ? 0.45 : 1), [quality])
  useFrame((_, dt) => {
    if (useCampus.getState().reducedMotion) return
    sky.uniforms.time.value += dt
    foliage.value += dt
  })
  return <primitive object={group} />
}

function build(density: number) {
  const group = new THREE.Group()
  const sky = skyMaterial()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), sky)
  dome.renderOrder = -10
  const wind = { value: 0 }
  group.add(dome, hills(), cityLights(density), ...grounds(), ...gardens(density, wind))
  return { group, sky, foliage: wind }
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { sun: { value: SUN.clone().normalize() }, time: { value: 0 } },
    vertexShader: `varying vec3 dir; void main(){ dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      varying vec3 dir; uniform vec3 sun; uniform float time;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=.5, v=0.; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+7.1; a*=.5; } return v; }
      void main(){
        vec3 d = normalize(dir);
        float h = clamp(d.y, 0., 1.);
        float toSun = max(dot(d, sun), 0.);
        vec3 col = mix(vec3(.93,.60,.36), vec3(.80,.62,.56), smoothstep(0.,.14,h));
        col = mix(col, vec3(.36,.47,.66), smoothstep(.08,.42,h));
        col = mix(col, vec3(.10,.19,.40), smoothstep(.35,1.,h));
        col += vec3(1.,.55,.22) * pow(toSun, 9.) * .3 + vec3(1.,.8,.5) * pow(toSun, 260.) * .35 + vec3(1.,.9,.7) * smoothstep(.99955, .9998, toSun) * 1.5;
        vec2 uv = d.xz / (d.y + .16) * 1.15 + vec2(time * .004, 0.);
        float c = smoothstep(.48, .82, fbm(uv * vec2(1., 2.1))) * smoothstep(.02,.22,h);
        vec3 cloud = mix(vec3(.58,.48,.55), vec3(1.15,.78,.52), pow(toSun, 2.) * .8 + .2);
        col = mix(col, cloud, c * .72);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

/** Three overlapping ridges, hazier with distance, after the hills around Kigali. */
function hills() {
  const group = new THREE.Group()
  const ridges = [
    { radius: 130, height: 19, color: '#41602f', seed: 2, haze: 0.06 },
    { radius: 205, height: 40, color: '#4f6b49', seed: 9, haze: 0.3 },
    { radius: 300, height: 66, color: '#71817f', seed: 17, haze: 0.5 },
  ]
  for (const { radius, height, color, seed, haze } of ridges) {
    const rings = 12
    const segments = 220
    const geometry = new THREE.PlaneGeometry(1, 1, segments, rings)
    const p = geometry.attributes.position
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= segments; s++) {
      const a = ((s % segments) / segments) * Math.PI * 2
      const t = r / rings
      const n = 0.45 + 0.28 * Math.sin(a * 3 + seed) + 0.2 * Math.sin(a * 7 + seed * 2.1) + 0.1 * Math.sin(a * 17 + seed * 3.7) + 0.05 * Math.sin(a * 41 + seed)
      const bump = Math.sin(a * 60 + r * 2.3 + seed) * 0.6 * t
      const d = radius + (1 - t) * 0 + t * 42
      p.setXYZ(r * (segments + 1) + s, Math.cos(a) * d, -3 + Math.max(0.1, n) * height * Math.sin((t * Math.PI) / 2) + bump, Math.sin(a) * d)
    }
    geometry.computeVertexNormals()
    const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(HORIZON, haze), roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.5 })
    group.add(new THREE.Mesh(geometry, material))
  }
  return group
}

/** Small warm lights of homes on the near hillsides. */
function cityLights(density: number) {
  const rand = seeded(55)
  const placements: Placement[] = []
  for (let i = 0; i < 420 * density; i++) {
    const a = rand() * Math.PI * 2
    const t = 0.12 + rand() * 0.6
    const n = 0.45 + 0.28 * Math.sin(a * 3 + 2) + 0.2 * Math.sin(a * 7 + 4.2) + 0.1 * Math.sin(a * 17 + 7.4) + 0.05 * Math.sin(a * 41 + 2)
    const d = 130 + t * 42 - 0.8
    placements.push({ at: [Math.cos(a) * d, -2.2 + Math.max(0.1, n) * 19 * Math.sin((t * Math.PI) / 2), Math.sin(a) * d], scale: 0.5 + rand() * 0.7, color: rand() > 0.3 ? '#ffd08a' : '#fff0d2' })
  }
  return instances(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.3) }), placements)
}

function grounds() {
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(360, 64).rotateX(-Math.PI / 2), mats.grass)
  const uv = lawn.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 119, uv.getY(i) * 119)
  lawn.position.y = -0.26
  // Blend a second, larger scale of the same texture so repeats do not show from the air
  mats.grass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 near = texture2D(map, vMapUv);
      vec4 far = texture2D(map, vMapUv * .083 + .37);
      vec4 wide = texture2D(map, vMapUv.yx * .021);
      diffuseColor.rgb *= mix(near.rgb, far.rgb, .55) * (.72 + wide.g * 1.1);`)
  }
  lawn.receiveShadow = true

  const b = new Batch()
  // Arrival walk, court and a path to the garden
  b.box('paving', [9, 0.22, 44], [0, -0.24, 24], { shadow: false })
  b.box('paving', [58, 0.22, 7.6], [-2, -0.235, 4], { shadow: false })
  b.box('paving', [24, 0.22, 5], [16, -0.238, 38], { shadow: false })
  // Street past the gates
  b.box('concrete', [230, 0.2, 8], [0, -0.245, 50], { shadow: false })
  b.box('concrete', [5.2, 0.2, 3.4], [0, -0.2, 1.6], { shadow: false })
  for (const x of [-4.6, 4.6]) b.box('gold', [0.04, 0.03, 38], [x, -0.03, 27], { shadow: false })
  // Reflecting pools either side of the walk
  for (const x of [-9, 9]) {
    b.box('concrete', [5.4, 0.36, 18], [x, -0.24, 20])
    b.box('water', [4.8, 0.02, 17.4], [x, 0.125, 20], { shadow: false })
    for (const z of [13, 18, 23, 28]) b.box('lightWarm', [0.05, 0.05, 1.6], [x - Math.sign(x) * 2.72, 0.02, z - 1], { shadow: false })
  }
  // Planters with seating edges
  for (const [x, z, w, d] of PLANTERS) {
    b.box('concrete', [w, 0.62, d], [x, -0.2, z])
    b.box('soil', [w - 0.4, 0.05, d - 0.4], [x, 0.42, z], { shadow: false })
    b.box('wood', [w, 0.07, 0.5], [x, 0.42, z + d / 2 - 0.2])
  }
  // Information totem
  b.box('walnut', [1.5, 2.7, 0.28], [6.1, -0.02, 13.2], { rotate: [0, -0.35, 0] })
  const lamp = new Batch()
  lamp.cylinder('bronze', [0.045, 0.06, 3.4], [0, 0, 0]).box('bronze', [0.5, 0.06, 0.16], [0.18, 3.4, 0]).box('lightWarm', [0.34, 0.02, 0.1], [0.24, 3.385, 0], { shadow: false })
  const lamps = repeat(lamp, [12, 19, 26, 33, 40].flatMap((z): Placement[] => [{ at: [-5.4, 0, z] }, { at: [5.4, 0, z], rotate: [0, Math.PI, 0] }]))
  return [lawn, b.build(), lamps]
}

const PLANTERS: [number, number, number, number][] = [
  [-21, 11, 14, 3.4], [20, 11, 13, 3.4], [-15, 37, 9, 3], [39, -30, 3, 18],
]

const TREES: [number, number, number][] = [
  [-19, 19, 1.15], [-28, 13, 1.3], [-15.5, 31, 0.95], [-24, 29, 1.25], [-11.5, 41.5, 1], [18, 20, 1.2], [26, 14, 1.15], [21, 30, 1], [31, 25, 1.35],
  [-35, 22, 1.2], [38, 8, 1.2], [42, -8, 1.35], [44, -24, 1.2], [42, -38, 1.3], [-42, 4, 1.4], [-43, -14, 1.2], [-36, 38, 1.4], [33, 40, 1.4], [40, 30, 1.2], [-25, 46, 1.2],
]

/** Looser planting beyond the grounds, clear of the building and the street. */
function outerTrees(): [number, number, number][] {
  const rand = seeded(71)
  const trees: [number, number, number][] = []
  while (trees.length < 64) {
    const a = rand() * Math.PI * 2
    const d = 62 + rand() * 62
    const [x, z] = [Math.cos(a) * d, -12 + Math.sin(a) * d]
    if (Math.abs(z - 50) > 8) trees.push([x, z, 0.9 + rand() * 0.8])
  }
  return trees
}

function gardens(density: number, wind: { value: number }) {
  const rand = seeded(23)
  const cards: Placement[] = []
  const trunks = new Batch()
  const tones = ['#7d9140', '#93a34c', '#66803a', '#a3a54f', '#587235']
  const card = (x: number, y: number, z: number, scale: number, tone = tones) =>
    cards.push({ at: [x, y, z], rotate: [(rand() - 0.5) * 2.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2], scale, color: tone[Math.floor(rand() * tone.length)] })

  for (const [index, [x, z, s]] of [...TREES, ...outerTrees()].entries()) {
    // Broad, flat crowns in layers, like the acacias of the region
    const h = 4.1 * s
    const lean = (rand() - 0.5) * 0.12
    trunks.cylinder('bark', [0.11 * s, 0.2 * s, h], [x, -0.3, z], { rotate: [lean, 0, lean] }, 9)
    const limbs = 5
    for (let i = 0; i < limbs; i++) {
      const a = (i / limbs) * Math.PI * 2 + rand()
      const spread = (1.1 + rand() * 1.1) * s
      const top = h + (0.5 + rand() * 0.9) * s
      const length = Math.hypot(spread, top - h * 0.72)
      const tilt = Math.atan2(spread, top - h * 0.72)
      trunks.add('bark', new THREE.CylinderGeometry(0.035 * s, 0.08 * s, length, 6).translate(0, length / 2, 0).rotateX(tilt).rotateY(a), [x, h * 0.72 - 0.3, z])
      const count = Math.round((index < TREES.length ? 46 : 13) * density)
      for (let k = 0; k < count; k++) {
        const b = rand() * Math.PI * 2
        const r = Math.sqrt(rand()) * 1.75 * s
        card(x + Math.sin(a) * spread + Math.cos(b) * r, top + (rand() - 0.35) * 0.75 * s * (1.3 - r / (2.4 * s)), z + Math.cos(a) * spread + Math.sin(b) * r, (0.85 + rand() * 0.75) * s * (index < TREES.length ? 1 : 1.5))
      }
    }
  }
  const flowering = ['#7f9444', '#8fa04e', '#6a8339', '#b0703c', '#9aa650']
  for (const [x, z, w, d] of PLANTERS) {
    for (let i = 0; i < w * d * 5 * density; i++) card(x + (rand() - 0.5) * (w - 0.7), 0.62 + rand() * 0.45, z + (rand() - 0.5) * (d - 0.9) - 0.1, 0.45 + rand() * 0.4, flowering)
  }
  // Hedge along the base of the building
  for (let i = 0; i < 420 * density; i++) {
    const left = rand() > 0.5
    card((left ? -23.5 : 23.5) + (rand() - 0.5) * 20, 0.1 + rand() * 0.5, 1.45 + rand() * 0.6, 0.5 + rand() * 0.35)
  }
  return [trunks.build(), foliage(cards, wind, true)]
}

/** Leaf cards that sway gently. Normals point upwards so crowns shade softly. */
export function foliage(cards: Placement[], wind: { value: number } | null, shadow = false) {
  const geometry = new THREE.PlaneGeometry(1, 1)
  const normals = geometry.attributes.normal
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 0.85, 0.5)
  const material = new THREE.MeshStandardMaterial({ map: leafTexture, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.8 })
  if (wind) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float wind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 root = instanceMatrix[3].xyz;
            transformed.xy += vec2(sin(wind * 1.1 + root.x * .6 + root.z * .4), cos(wind * .9 + root.z * .7)) * .035 * smoothstep(.4, 3., root.y);
          #endif`)
    }
  }
  return instances(geometry, material, cards, shadow)
}
