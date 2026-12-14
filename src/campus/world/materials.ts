import * as THREE from 'three'
import * as draw from './textures'

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

/** `tile` is how many metres one repeat of the texture covers. */
function textured(map: THREE.Texture, tile: number, p: THREE.MeshStandardMaterialParameters = {}) {
  const m = std({ map, bumpMap: map, bumpScale: 1.2, roughness: 0.85, ...p })
  m.userData.tile = tile
  return m
}

const glow = (color: string, strength: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) })

function create(steps: Record<string, () => unknown>) {
  const { map, bump } = steps.imigongo() as ReturnType<typeof draw.imigongo>
  const t = (k: string) => steps[k]() as THREE.Texture
  const relief = std({ map, bumpMap: bump, bumpScale: 9, roughness: 0.72 })
  relief.userData.tile = 3.2
  return {
    concrete: textured(t('concrete'), 4, { roughness: 0.88 }),
    plaster: textured(t('plaster'), 3, { roughness: 0.94, bumpScale: 0.4 }),
    wood: textured(t('wood'), 1.6, { roughness: 0.55 }),
    walnut: textured(t('walnut'), 1.6, { roughness: 0.42 }),
    terrazzo: textured(t('terrazzo'), 4, { roughness: 0.2, bumpScale: 0 }),
    resin: textured(t('resin'), 5, { roughness: 0.28, bumpScale: 0 }),
    carpet: textured(t('carpet'), 2, { roughness: 1, bumpScale: 2 }),
    brick: textured(t('brick'), 2.1, { roughness: 0.92, bumpScale: 3 }),
    paving: textured(t('paving'), 3.2, { roughness: 0.8, bumpScale: 2 }),
    grass: textured(t('grass'), 6, { roughness: 1 }),
    imigongo: relief,

    ceramic: std({ color: '#f1efea', roughness: 0.24, metalness: 0.05 }),
    white: std({ color: '#e8e5de', roughness: 0.5 }),
    graphite: std({ color: '#262b34', roughness: 0.42, metalness: 0.55 }),
    black: std({ color: '#0b0d12', roughness: 0.28, metalness: 0.2 }),
    rubber: std({ color: '#191b20', roughness: 0.9 }),
    steel: std({ color: '#b7bcc4', roughness: 0.3, metalness: 1 }),
    bronze: std({ color: '#5d4630', roughness: 0.42, metalness: 0.85 }),
    gold: std({ color: '#d4a437', roughness: 0.28, metalness: 1 }),
    navy: std({ color: '#14295c', roughness: 0.55 }),
    fabric: std({ color: '#b98a3c', roughness: 0.95 }),
    fabricBlue: std({ color: '#2a4272', roughness: 0.95 }),
    clay: std({ color: '#93492f', roughness: 0.85 }),
    soil: std({ color: '#2e2219', roughness: 1 }),
    bark: std({ color: '#57463a', roughness: 1 }),
    water: std({ color: '#17303a', roughness: 0.05, metalness: 0.4 }),

    glass: std({ color: '#9fc4c8', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
    facadeGlass: std({ color: '#6b8b95', roughness: 0.05, metalness: 0.55, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
    darkGlass: std({ color: '#131b26', roughness: 0.08, metalness: 0.7 }),

    lightWarm: glow('#ffdcae', 2.6),
    lightCool: glow('#e8f2ff', 2),
    glowTeal: glow('#2fc3c6', 1.7),
    glowGold: glow('#f2bd4b', 1.8),
    blob: new THREE.MeshBasicMaterial({ map: t('blob'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  }
}

export type Materials = ReturnType<typeof create>
export type MaterialName = keyof Materials
export let mats: Materials
export let leafTexture: THREE.Texture

/**
 * Draws the textures one at a time, yielding to the browser in between so the
 * loading bar reflects work that has really finished.
 */
export async function prepareMaterials(onStep: (done: number, total: number) => void) {
  if (mats) return
  const jobs: Record<string, () => unknown> = {
    concrete: draw.concrete,
    plaster: draw.plaster,
    wood: () => draw.wood(),
    walnut: () => draw.wood(true),
    terrazzo: draw.terrazzo,
    resin: draw.resin,
    carpet: draw.carpet,
    brick: draw.brick,
    paving: draw.paving,
    grass: draw.grass,
    imigongo: draw.imigongo,
    blob: draw.blob,
    leaves: draw.leaves,
  }
  const names = Object.keys(jobs)
  const results: Record<string, () => unknown> = {}
  for (const [i, name] of names.entries()) {
    const value = jobs[name]()
    results[name] = () => value
    onStep(i + 1, names.length)
    await new Promise((resolve) => setTimeout(resolve))
  }
  leafTexture = results.leaves() as THREE.Texture
  mats = create(results)
}
