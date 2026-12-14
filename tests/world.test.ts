import { describe, expect, it } from 'vitest'
import { armTip, solveArm } from '../src/campus/world/arm'
import { DOORS, isBlocked, route, walk, zoneAt } from '../src/campus/world/layout'
import { indexAt, SECTIONS, scrollOf, sectionAt, TOUR_LENGTH, WAYPOINTS } from '../src/campus/world/tour'

describe('floor plan', () => {
  it('lets visitors through every doorway', () => {
    for (const door of DOORS) expect(isBlocked(door.x, door.z), door.between.join(' to ')).toBe(false)
  })

  it('stops visitors at walls and slides along them', () => {
    const [x, z] = walk(5, 2, 1, -6)
    expect(z).toBeGreaterThan(0)
    expect(x).toBeCloseTo(6)
  })

  it('never strands the visitor: every tour stop is a free spot except the seat', () => {
    for (const w of WAYPOINTS) if (w.stop !== 'seat') expect(isBlocked(w.at[0], w.at[2]), JSON.stringify(w.at)).toBe(false)
  })

  it('keeps the tour clear of walls', () => {
    for (let i = 1; i < WAYPOINTS.length; i++) {
      const [a, b] = [WAYPOINTS[i - 1], WAYPOINTS[i]]
      if (a.stop === 'seat' || b.stop === 'seat') continue
      for (let t = 0; t <= 1; t += 0.05) {
        const x = a.at[0] + (b.at[0] - a.at[0]) * t
        const z = a.at[2] + (b.at[2] - a.at[2]) * t
        expect(isBlocked(x, z), `${i}: ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false)
      }
    }
  })

  it('routes between distant rooms through doors', () => {
    const points = route([0, 20], [20, -23])
    expect(points[0]).toEqual([0, 20])
    expect(points.at(-1)).toEqual([20, -23])
    expect(points).toContainEqual([0, 0])
    expect(zoneAt(20, -23)).toBe('classroom')
  })
})

describe('guided tour', () => {
  it('visits sections in order and reverses exactly', () => {
    expect(SECTIONS[0]).toBe('exterior')
    expect(SECTIONS.at(-1)).toBe('information')
    let last = -1
    for (let s = 0; s <= TOUR_LENGTH; s += 0.1) {
      expect(indexAt(s)).toBeGreaterThanOrEqual(last)
      last = indexAt(s)
    }
    expect(indexAt(0)).toBe(0)
    expect(indexAt(TOUR_LENGTH + 5)).toBe(WAYPOINTS.length - 1)
  })

  it('rests at each stop', () => {
    for (const id of SECTIONS) {
      expect(sectionAt(scrollOf(id))).toBe(id)
      expect(WAYPOINTS[Math.round(indexAt(scrollOf(id)))].stop).toBe(id)
    }
  })
})

describe('robot arm', () => {
  it('reaches its targets', () => {
    for (const target of [[1.1, 0.2, 0.4], [-0.9, 0.5, 0.9], [0.2, 0.9, -1.2]] as [number, number, number][]) {
      armTip(solveArm(...target)).forEach((v, i) => expect(v).toBeCloseTo(target[i], 5))
    }
  })
})
