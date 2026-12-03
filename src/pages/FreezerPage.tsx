import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Heart, Minus, Plus, Trash2 } from 'lucide-react'
import { useCtx } from '../App'
import FoodIcon from '../components/FoodIcon'
import { useCubes, useDeleteCube, useHouseholdMeals, useSaveCube } from '../data/hooks'
import { todayStr } from '../lib/dates'
import { cubeStock, findCube, NEED_DAYS, upcomingNeeds } from '../lib/freezer'
import { matchFoods } from '../lib/foods'
import { normalizeName } from '../lib/rules'
import type { FreezerCube } from '../lib/types'

export default function FreezerPage() {
  const ctx = useCtx()
  const today = todayStr()
  const babyIds = useMemo(() => ctx.babies.map((b) => b.id), [ctx.babies])
  const meals = useHouseholdMeals(babyIds)
  const cubes = useCubes(ctx.household.id)
  const saveCube = useSaveCube(ctx.household.id)
  const deleteCube = useDeleteCube(ctx.household.id)
  const [toast, setToast] = useState<string | null>(null)
  // 모자라요 칸은 접힌 채로 시작한다
  const [shortOpen, setShortOpen] = useState(false)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2500)
    return () => clearTimeout(t)
  }, [toast])

  const allMeals = meals.data
  const list = cubes.data
  const rows = useMemo(() => {
    if (!allMeals || !list) return null
    return list
      .map((cube) => ({ cube, stock: cubeStock(cube, allMeals) }))
      .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.cube.name.localeCompare(b.cube.name, 'ko'))
  }, [allMeals, list])
  const needs = useMemo(
    () => (allMeals && list ? upcomingNeeds(list, allMeals, today) : []),
    [allMeals, list, today],
  )
  const short = needs.filter((n) => n.short > 0)
  const needOf = (name: string) => needs.find((n) => n.key === normalizeName(name))?.need ?? 0

  function save(cube: FreezerCube) {
    saveCube.mutate(cube, { onError: (e) => setToast((e as Error).message || '저장하지 못했어요') })
  }

  /** 지금 남은 수를 새로 센 개수로 저장한다. 만들어 넣었으면 만든 날도 오늘로 */
  function setStock(cube: FreezerCube, count: number, made = false) {
    save({ ...cube, count: Math.max(0, count), countedAt: new Date().toISOString(), madeOn: made ? today : cube.madeOn })
  }

  function addCubes(name: string, n: number) {
    const existing = list && findCube(list, name)
    if (existing) {
      setStock(existing, cubeStock(existing, allMeals ?? []) + n, true)
    } else {
      save({
        id: crypto.randomUUID(),
        householdId: ctx.household.id,
        name,
        count: n,
        countedAt: new Date().toISOString(),
        madeOn: today,
      })
    }
    setToast(`${name} 큐브 ${n}개를 넣었어요`)
  }

  const total = rows?.reduce((s, r) => s + r.stock, 0) ?? 0
  const failed = meals.isError || cubes.isError

  return (
    <div className="px-3 pt-[max(14px,env(safe-area-inset-top))]">
      <header className="px-1">
        <p className="text-[12px] text-ink-soft">
          냉동실 큐브{ctx.babies.length > 1 ? ` · ${ctx.babies.map((b) => b.name).join('·')} 함께` : ''}
        </p>
        <h1 className="title-serif text-[42px] leading-[0.95] italic">Freezer</h1>
      </header>

      {failed && (
        <p className="mt-4 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] text-ink-soft">
          냉동실을 불러오지 못했어요. 잠시 후 다시 열어주세요.
        </p>
      )}


      <section className="paper-texture mt-3 rounded-[22px] px-3 pt-4 pb-3 shadow-[0_6px_24px_rgba(90,60,40,0.08)]">
        <div className="flex items-end justify-between px-1">
          <div>
            <p className="font-batang text-[19px] font-bold">큐브 재고</p>
            <p className="mt-0.5 text-[12px] text-ink-soft">'먹였어요'로 기록하면 재료마다 1개씩 줄어요</p>
          </div>
          <p className="date-serif text-[30px] leading-none">
            {total}
            <span className="text-[16px] text-ink-faint"> 개</span>
          </p>
        </div>

        <AddForm suggestions={short.filter((n) => !n.have).map((n) => n.name)} onAdd={addCubes} />

        {rows && rows.length === 0 && (
          <p className="pen px-1 pt-4 pb-2 text-[20px] text-ink-soft">
            만들어 둔 큐브를 넣어보세요. 식단에 쓰면 알아서 줄어들어요.
          </p>
        )}

        <ul className="mt-2">
          {rows?.map(({ cube, stock }) => (
            <CubeRow
              key={cube.id}
              cube={cube}
              stock={stock}
              need={needOf(cube.name)}
              onSet={(n) => setStock(cube, n)}
              onDelete={() => {
                deleteCube.mutate(cube.id)
                setToast(`${cube.name}을(를) 냉동실에서 뺐어요`)
              }}
            />
          ))}
        </ul>
      </section>

      {short.length > 0 && (
        <section className="mt-4 rounded-[18px] bg-rose-soft px-4">
          <button
            className="flex w-full items-center justify-between gap-2 py-3 text-left"
            aria-expanded={shortOpen}
            onClick={() => setShortOpen((o) => !o)}
          >
            <span className="text-[13px] text-ink-soft">
              앞으로 {NEED_DAYS}일 식단에 모자라요 <b className="date-serif ml-0.5 text-[15px] font-semibold text-warn">{short.length}</b>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="title-serif text-[18px] italic">Shortage</span>
              <ChevronDown size={16} strokeWidth={1.6} className={`text-ink-soft transition-transform ${shortOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>
          {shortOpen && (
          <ul className="-mt-1 flex flex-col gap-1 pb-4">
            {short.map((n) => (
              <li key={n.key} className="flex items-baseline justify-between gap-3">
                <span className="pen text-[21px]">{n.name}</span>
                <span className="text-[12px] text-ink-soft">
                  {n.have ? `${n.have}개 있음 · ` : '없음 · '}
                  {n.need}개 필요 <b className="date-serif ml-1 text-[16px] font-semibold text-warn">+{n.short}</b>
                </span>
              </li>
            ))}
          </ul>
          )}
        </section>
      )}

      <p className="mt-3 px-2 text-[11px] leading-relaxed text-ink-faint">
        토핑 끼니만 줄어들고, 죽 끼니는 줄지 않아요. 개수를 누르면 직접 고칠 수 있어요.
      </p>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[96px] z-40 flex justify-center">
          <p className="rounded-full bg-ink/85 px-4 py-2 text-[13px] text-paper shadow-lg">{toast}</p>
        </div>
      )}
    </div>
  )
}

function AddForm({ suggestions, onAdd }: { suggestions: string[]; onAdd: (name: string, n: number) => void }) {
  const [name, setName] = useState('')
  const [count, setCount] = useState('')
  const n = Number.parseInt(count, 10)
  const ok = name.trim() !== '' && n > 0

  function submit() {
    if (!ok) return
    onAdd(name.trim(), n)
    setName('')
    setCount('')
  }

  return (
    <div className="mt-3 rounded-2xl bg-card/70 px-3 pt-2 pb-2.5">
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="text-[11px] text-ink-faint">재료</span>
          <input className="field pen text-[20px]" value={name} placeholder="예: 소고기" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="w-[64px]">
          <span className="text-[11px] text-ink-faint">개수</span>
          <input
            className="field date-serif text-center text-[18px]"
            inputMode="numeric"
            pattern="[0-9]*"
            value={count}
            placeholder="0"
            onChange={(e) => setCount(e.target.value.replace(/\D/g, '').slice(0, 3))}
          />
        </label>
        <button type="submit" className="btn btn-primary px-4 py-2 text-[14px]" disabled={!ok}>
          넣기
        </button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="rounded-full border border-dashed border-rose-deep/60 px-2.5 py-0.5 text-[12px] text-ink-soft"
              onClick={() => setName(s)}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function CubeRow({
  cube,
  stock,
  need,
  onSet,
  onDelete,
}: {
  cube: FreezerCube
  stock: number
  need: number
  onSet: (n: number) => void
  onDelete: () => void
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const foodId = matchFoods(cube.name)[0]
  const empty = stock === 0

  function commit() {
    if (editing === null) return
    const n = Number.parseInt(editing, 10)
    if (!Number.isNaN(n) && n !== stock) onSet(n)
    setEditing(null)
  }

  return (
    <li className="flex items-center gap-2.5 border-b border-dashed border-line px-1 py-2.5 last:border-b-0">
      <span className={`shrink-0 ${empty ? 'opacity-40 grayscale' : ''}`}>
        {foodId ? (
          <FoodIcon id={foodId} size={34} />
        ) : (
          <span className="m-[5px] block h-6 w-6 rounded-[7px] border border-line-strong bg-rose-soft" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className={`pen max-w-[45%] shrink-0 truncate text-[22px] leading-tight ${empty ? 'text-ink-faint' : ''}`}>{cube.name}</p>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-[3px]">
            {Array.from({ length: Math.min(stock, MAX_HEARTS) }, (_, i) => (
              <Heart key={i} size={15} strokeWidth={1.7} style={{ color: heartColor(i, Math.min(stock, MAX_HEARTS)) }} />
            ))}
            {stock > MAX_HEARTS && <span className="text-[12px]" style={{ color: heartColor(1, 1) }}>…</span>}
            {editing !== null ? (
              <input
                autoFocus
                className="field date-serif ml-1 w-[40px] py-0 text-center text-[17px]"
                inputMode="numeric"
                pattern="[0-9]*"
                value={editing}
                onChange={(e) => setEditing(e.target.value.replace(/\D/g, '').slice(0, 3))}
                onBlur={commit}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
            ) : (
              <button
                aria-label={`${cube.name} 개수 고치기`}
                className={`date-serif ml-1 min-w-[22px] text-[17px] leading-none ${empty ? 'text-ink-faint' : 'text-ink'}`}
                onClick={() => setEditing(String(stock))}
              >
                {stock}
              </button>
            )}
          </div>
          {empty ? (
            <button aria-label={`${cube.name} 지우기`} className="flex h-8 w-8 shrink-0 items-center justify-center text-ink-faint" onClick={onDelete}>
              <Trash2 size={16} strokeWidth={1.5} />
            </button>
          ) : (
            <button aria-label="하나 빼기" className="hand-circle flex h-8 w-8 shrink-0 items-center justify-center border-line-strong text-ink-faint" onClick={() => onSet(stock - 1)}>
              <Minus size={14} />
            </button>
          )}
          <button aria-label="하나 더하기" className="hand-circle flex h-8 w-8 shrink-0 items-center justify-center border-line-strong text-ink-faint" onClick={() => onSet(stock + 1)}>
            <Plus size={14} />
          </button>
        </div>
        {need > 0 && (
          <p className={`mt-0.5 text-[11px] ${need > stock ? 'text-warn' : 'text-ink-faint'}`}>
            {NEED_DAYS}일 식단 {need}개
          </p>
        )}
      </div>
    </li>
  )
}

/** 이보다 많으면 하트를 줄이고 숫자로만 */
const MAX_HEARTS = 30
const HEART_FROM = [242, 160, 182] // 분홍
const HEART_TO = [212, 64, 92] // 붉은색

/** 하트 줄을 분홍에서 붉은색으로 물들인다 */
function heartColor(i: number, total: number): string {
  const t = total > 1 ? i / (total - 1) : 0.5
  const c = HEART_FROM.map((a, k) => Math.round(a + (HEART_TO[k] - a) * t))
  return `rgb(${c.join(',')})`
}
