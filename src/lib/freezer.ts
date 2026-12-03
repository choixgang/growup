import { addDays, parseISO } from 'date-fns'
import { ymd } from './dates'
import { normalizeName } from './rules'
import type { FreezerCube, Meal } from './types'

/** 앞으로 며칠치 식단과 재고를 비교할지 */
export const NEED_DAYS = 7

/** 큐브를 쓰는 끼니는 토핑뿐. 죽은 한 번에 끓이니 큐브를 줄이지 않는다 */
const usesCubes = (m: Meal) => m.style !== 'porridge'

function mealKeys(m: Meal): Set<string> {
  return new Set(m.items.map((i) => normalizeName(i.name)).filter(Boolean))
}

/**
 * 지금 남은 큐브 수. 센 뒤로 '먹였어요'로 기록한 토핑 끼니마다 그 재료 1개씩 뺀다.
 * 센 날보다 앞선 날짜의 끼니는 (뒤늦게 기록했어도) 이미 센 개수에 반영됐다고 본다.
 */
export function cubeStock(cube: FreezerCube, meals: Meal[]): number {
  const key = normalizeName(cube.name)
  const countedAt = Date.parse(cube.countedAt)
  const countedDay = ymd(new Date(countedAt))
  let used = 0
  for (const m of meals) {
    if (!m.log || !usesCubes(m)) continue
    if (m.date < countedDay || Date.parse(m.log.loggedAt) <= countedAt) continue
    if (mealKeys(m).has(key)) used++
  }
  return Math.max(0, cube.count - used)
}

export function findCube(cubes: FreezerCube[], name: string): FreezerCube | undefined {
  const key = normalizeName(name)
  return cubes.find((c) => normalizeName(c.name) === key)
}

export interface CubeNeed {
  key: string
  name: string
  /** 앞으로 NEED_DAYS일 동안 아직 안 먹인 토핑 끼니에 든 횟수 */
  need: number
  have: number
  short: number
}

/** 오늘부터 며칠 동안 계획한 끼니에 필요한 재료별 큐브 수와 지금 재고. 모자란 것부터 */
export function upcomingNeeds(cubes: FreezerCube[], meals: Meal[], today: string, days = NEED_DAYS): CubeNeed[] {
  const last = ymd(addDays(parseISO(today), days - 1))
  const needs = new Map<string, CubeNeed>()
  const planned = meals
    .filter((m) => !m.log && usesCubes(m) && m.date >= today && m.date <= last)
    .sort((a, b) => a.date.localeCompare(b.date) || a.slot - b.slot)
  for (const m of planned) {
    for (const key of mealKeys(m)) {
      const found = needs.get(key)
      if (found) found.need += 1
      else {
        const name = m.items.find((i) => normalizeName(i.name) === key)!.name.trim()
        needs.set(key, { key, name, need: 1, have: 0, short: 0 })
      }
    }
  }
  for (const n of needs.values()) {
    const cube = findCube(cubes, n.name)
    n.have = cube ? cubeStock(cube, meals) : 0
    n.short = Math.max(0, n.need - n.have)
  }
  return [...needs.values()].sort((a, b) => b.short - a.short || b.need - a.need)
}
