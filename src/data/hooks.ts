import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { analyzeIngredients } from '../lib/rules'
import type { FreezerCube, Meal, MonthNote, WeekNote } from '../lib/types'
import { repo } from './index'
import type { AppContext, SessionUser } from './repo'

export function useUser() {
  const qc = useQueryClient()
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined)
  useEffect(() => {
    let lastId: string | null | undefined
    const apply = (u: SessionUser | null) => {
      const id = u?.id ?? null
      // 로그아웃하거나 다른 계정으로 바뀌면 이전 계정의 다이어리·식단 캐시를 지운다
      if (lastId !== undefined && id !== lastId) qc.clear()
      lastId = id
      setUser(u)
    }
    repo.getUser().then(apply)
    return repo.onAuthChange(apply)
  }, [qc])
  return user
}

export function useRecovering() {
  const [recovering, setRecovering] = useState(repo.isRecovering())
  useEffect(() => repo.onRecoveryChange(setRecovering), [])
  return recovering
}

export function useAppContext(enabled: boolean) {
  return useQuery({ queryKey: ['context'], queryFn: () => repo.getContext(), enabled })
}

export function useMembers(householdId: string) {
  return useQuery({ queryKey: ['members', householdId], queryFn: () => repo.listMembers(householdId) })
}

export function useMeals(babyId: string) {
  return useQuery({ queryKey: ['meals', babyId], queryFn: () => repo.listMeals(babyId) })
}

export function useSaveMeal(babyId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (meal: Omit<Meal, 'id' | 'updatedAt'> & { id?: string }) => repo.saveMeal(meal),
    onSuccess: (saved) => {
      qc.setQueryData<Meal[]>(['meals', babyId], (old = []) => [...old.filter((m) => m.id !== saved.id), saved])
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['meals', babyId] }),
  })
}

export function useDeleteMeal(babyId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => repo.deleteMeal(id),
    onMutate: (id) => {
      qc.setQueryData<Meal[]>(['meals', babyId], (old = []) => old.filter((m) => m.id !== id))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['meals', babyId] }),
  })
}

export function useMonthNote(babyId: string, month: string) {
  return useQuery({
    queryKey: ['monthNote', babyId, month],
    queryFn: async (): Promise<MonthNote> =>
      (await repo.getMonthNote(babyId, month)) ?? { babyId, month, stage: 'early', memo: '' },
  })
}

export function useSaveMonthNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (note: MonthNote) => repo.saveMonthNote(note),
    onMutate: (note) => qc.setQueryData(['monthNote', note.babyId, note.month], note),
    onSettled: (_d, _e, note) => qc.invalidateQueries({ queryKey: ['monthNote', note.babyId, note.month] }),
  })
}

export function useWeekNote(babyId: string, weekStart: string) {
  return useQuery({
    queryKey: ['weekNote', babyId, weekStart],
    queryFn: async (): Promise<WeekNote> =>
      (await repo.getWeekNote(babyId, weekStart)) ?? { babyId, weekStart, memo: '', checklist: [] },
  })
}

export function useSaveWeekNote() {
  const qc = useQueryClient()
  return useMutation({
    // 노트 전체를 덮어쓰는 저장이라, 연달아 저장해도 도착 순서가 뒤바뀌지 않게 하나씩 보낸다
    scope: { id: 'saveWeekNote' },
    mutationFn: (note: WeekNote) => repo.saveWeekNote(note),
    onMutate: (note) => qc.setQueryData(['weekNote', note.babyId, note.weekStart], note),
    onSettled: (_d, _e, note) => qc.invalidateQueries({ queryKey: ['weekNote', note.babyId, note.weekStart] }),
  })
}

/** 배우자 기기의 변경을 받아 해당 데이터를 다시 불러온다 */
export function useRealtime(ctx: AppContext) {
  const qc = useQueryClient()
  useEffect(() => {
    return repo.subscribe(ctx.baby.id, ctx.household.id, (table) => {
      if (table === 'meals' || table === '*') qc.invalidateQueries({ queryKey: ['meals'] })
      if (table === 'month_notes' || table === '*') qc.invalidateQueries({ queryKey: ['monthNote'] })
      if (table === 'week_notes' || table === '*') qc.invalidateQueries({ queryKey: ['weekNote'] })
      if (table === 'context' || table === '*') qc.invalidateQueries({ queryKey: ['context'] })
      if (table === 'freezer' || table === '*') qc.invalidateQueries({ queryKey: ['cubes'] })
      if (table === 'members' || table === '*') qc.invalidateQueries({ queryKey: ['members'] })
    })
  }, [ctx.baby.id, ctx.household.id, qc])
}

export function useAnalysis(meals: Meal[] | undefined, ctx: AppContext) {
  return useMemo(
    () => analyzeIngredients(meals ?? [], ctx.baby.testIntervalDays, ctx.baby.knownIngredients),
    [meals, ctx.baby.testIntervalDays, ctx.baby.knownIngredients],
  )
}

/** 다이어리의 모든 아기 식단. 냉동실은 아기들이 같이 쓴다 */
export function useHouseholdMeals(babyIds: string[]) {
  return useQueries({
    queries: babyIds.map((id) => ({ queryKey: ['meals', id], queryFn: () => repo.listMeals(id) })),
    combine: (results) => ({
      data: results.every((r) => r.data) ? results.flatMap((r) => r.data!) : undefined,
      isError: results.some((r) => r.isError),
    }),
  })
}

export function useCubes(householdId: string) {
  return useQuery({ queryKey: ['cubes', householdId], queryFn: () => repo.listCubes(householdId) })
}

export function useSaveCube(householdId: string) {
  const qc = useQueryClient()
  return useMutation({
    // +/- 를 연달아 눌러도 순서대로 저장한다
    scope: { id: 'saveCube' },
    mutationFn: (cube: FreezerCube) => repo.saveCube(cube),
    onMutate: (cube) =>
      qc.setQueryData<FreezerCube[]>(['cubes', householdId], (old = []) => [...old.filter((c) => c.id !== cube.id), cube]),
    onSettled: () => qc.invalidateQueries({ queryKey: ['cubes', householdId] }),
  })
}

export function useDeleteCube(householdId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => repo.deleteCube(id),
    onMutate: (id) => qc.setQueryData<FreezerCube[]>(['cubes', householdId], (old = []) => old.filter((c) => c.id !== id)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['cubes', householdId] }),
  })
}
