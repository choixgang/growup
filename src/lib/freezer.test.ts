import { describe, expect, it } from 'vitest'
import { cubeStock, upcomingNeeds } from './freezer'
import { emptyLog, type FreezerCube, type Meal } from './types'

const cube = (name: string, count: number, countedAt = '2026-12-01T00:00:00.000Z'): FreezerCube => ({
  id: name,
  householdId: 'h',
  name,
  count,
  countedAt,
  madeOn: '2026-12-01',
})

let n = 0
function meal(date: string, names: string[], loggedAt?: string, style: Meal['style'] = 'topping'): Meal {
  return {
    id: `m${n++}`,
    babyId: 'b',
    date,
    slot: 1,
    style,
    items: names.map((name) => ({ name, grams: null })),
    log: loggedAt ? { ...emptyLog(), loggedAt } : null,
    updatedAt: '',
  }
}

describe('cubeStock', () => {
  it('센 뒤로 먹였어요 기록한 토핑 끼니마다 1개씩 뺀다 (한 끼에 두 번 적어도 1개)', () => {
    const meals = [
      meal('2026-12-02', ['소고기', '애호박'], '2026-12-02T03:00:00.000Z'),
      meal('2026-12-03', ['소 고기', '소고기'], '2026-12-03T03:00:00.000Z'),
      meal('2026-12-04', ['소고기']), // 계획만
    ]
    expect(cubeStock(cube('소고기', 6), meals)).toBe(4)
  })

  it('세기 전에 기록했거나 센 날보다 앞선 끼니, 죽 끼니는 빼지 않는다', () => {
    const meals = [
      meal('2026-11-30', ['소고기'], '2026-11-30T03:00:00.000Z'),
      meal('2026-11-29', ['소고기'], '2026-12-02T03:00:00.000Z'),
      meal('2026-12-02', ['소고기'], '2026-12-02T03:00:00.000Z', 'porridge'),
    ]
    expect(cubeStock(cube('소고기', 3), meals)).toBe(3)
  })

  it('0 밑으로 내려가지 않는다', () => {
    const meals = [meal('2026-12-02', ['쌀'], '2026-12-02T03:00:00.000Z'), meal('2026-12-03', ['쌀'], '2026-12-03T03:00:00.000Z')]
    expect(cubeStock(cube('쌀', 1), meals)).toBe(0)
  })
})

describe('upcomingNeeds', () => {
  it('오늘부터 7일 계획 끼니와 재고를 비교해 모자란 것부터 보여준다', () => {
    const meals = [
      meal('2026-12-03', ['소고기', '애호박']),
      meal('2026-12-05', ['소고기']),
      meal('2026-12-09', ['소고기', '브로콜리']),
      meal('2026-12-10', ['소고기']), // 7일 밖
      meal('2026-12-02', ['소고기']), // 지난 날
    ]
    expect(upcomingNeeds([cube('소고기', 1), cube('애호박', 5)], meals, '2026-12-03')).toEqual([
      { key: '소고기', name: '소고기', need: 3, have: 1, short: 2 },
      { key: '브로콜리', name: '브로콜리', need: 1, have: 0, short: 1 },
      { key: '애호박', name: '애호박', need: 1, have: 5, short: 0 },
    ])
  })
})
