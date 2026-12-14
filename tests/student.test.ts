import { existsSync, readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { reach } from '../src/campus/student/limb'
import lines from '../src/campus/student/lines.json'
import { POSTS, POST_AT, walkway } from '../src/campus/student/route'
import { isBlocked, zoneAt } from '../src/campus/world/layout'
import { SECTIONS } from '../src/campus/world/tour'

describe('student robot', () => {
  it('can walk from any post to any other without passing through walls or furniture', () => {
    for (const [a, from] of Object.entries(POSTS)) for (const [b, to] of Object.entries(POSTS)) {
      if (a === b) continue
      for (const p of walkway(from, to).getSpacedPoints(160)) expect(isBlocked(p.x, p.z), `${a} to ${b}: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(false)
    }
  })

  it('enters the classroom through the door from the academic pathways', () => {
    const zones = walkway(POSTS.court, POSTS.class).getSpacedPoints(300).map((p) => zoneAt(p.x, p.z))
    expect(zones.filter((z, i) => z !== zones[i - 1])).toEqual(['exterior', 'lobby', 'pathways', 'classroom'])
  })

  it('waits somewhere at every stop of the tour', () => {
    for (const id of SECTIONS) expect(POSTS[POST_AT[id]]).toBeDefined()
  })

  it('places a hand or foot exactly on a target within reach', () => {
    const [upper, lower] = [new THREE.Quaternion(), new THREE.Quaternion()]
    const from = new THREE.Vector3(0.1, 0.8, 0)
    const to = new THREE.Vector3(0.15, 0.2, 0.25)
    expect(reach(from, to, new THREE.Vector3(0, 0, 1), 0.385, 0.37, 1, upper, lower)).toBeCloseTo(0)
    const knee = new THREE.Vector3(0, -0.385, 0).applyQuaternion(upper).add(from)
    const ankle = new THREE.Vector3(0, -0.37, 0).applyQuaternion(upper.clone().multiply(lower)).add(knee)
    expect(ankle.distanceTo(to)).toBeLessThan(1e-4)
    expect(knee.z).toBeGreaterThan((from.z + to.z) / 2) // knees bend forwards
  })
})

describe('copy', () => {
  it('has a caption, a timing and a recording for every phrase', () => {
    for (const [id, line] of Object.entries(lines)) {
      expect(line.times.length, id).toBe(line.phrases.length)
      line.times.forEach(([start, end], i) => {
        expect(end, id).toBeGreaterThan(start)
        expect(start, id).toBeGreaterThanOrEqual(i ? line.times[i - 1][1] : 0)
      })
      expect(line.seconds, id).toBeGreaterThanOrEqual(line.times.at(-1)![1])
      expect(existsSync(`public/voice/${id}.mp3`), id).toBe(true)
    }
  })

  it('uses no em or en dashes in anything visitors read', () => {
    const files = [...readdirSync('.').filter((f) => f.endsWith('.html')), ...readdirSync('partials').map((f) => `partials/${f}`), 'src/campus/content.ts', 'src/campus/topics.ts', 'src/campus/student/lines.json']
    for (const f of files) expect(readFileSync(f, 'utf8').replace(/<!--[^]*?-->/g, '').match(/.{0,30}([—–]|&[mn]dash;).{0,30}/)?.[0], f).toBeUndefined()
  })
})
