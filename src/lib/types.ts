export type Stage = 'early' | 'middle' | 'late'

export const STAGE_LABEL: Record<Stage, string> = {
  early: '초기',
  middle: '중기',
  late: '후기',
}

/** 아이별 이유식 설정 */
export interface FeedingSettings {
  feedingStyle: FeedingStyle // 새 끼니를 적을 때 먼저 보여줄 방식
  testIntervalDays: number
  knownIngredients: string[] // 앱을 쓰기 전에 이미 먹어본 재료 (새 재료로 보지 않음)
}

export interface Baby extends FeedingSettings {
  id: string
  householdId: string
  name: string
  birthDate: string // yyyy-MM-dd
}

export type FeedingStyle = 'topping' | 'porridge'

export const FEEDING_STYLE_LABEL: Record<FeedingStyle, string> = {
  topping: '토핑',
  porridge: '죽',
}

export interface Household extends FeedingSettings {
  id: string
  inviteCode: string
  // 이유식 설정은 아이별(Baby)로 쓴다. 여기 값은 아이에게 설정이 없을 때의 기본값
}

/** 같은 다이어리를 쓰는 사람. 이메일은 가려서(ab***@gmail.com) 받는다 */
export interface Member {
  userId: string
  displayName: string | null
  maskedEmail: string | null
  joinedAt: string
  /** 다이어리를 만든 사람 (가장 먼저 들어온 사람). 내보내기·코드 바꾸기를 할 수 있다 */
  isOwner: boolean
  isMe: boolean
}

export interface MealItem {
  name: string
  grams: number | null
  /** 이 재료를 처음 먹이는 끼니에서 정한 테스트 기간(일). 없으면 아이 설정의 기본 간격 */
  testDays?: number
}

/**
 * 끼니 종류. meals.slot 에 숫자로 저장한다 (1 아침, 2 점심, 3 저녁, 4 간식).
 * 예전에 1)2)3) 순서로 적은 끼니는 그대로 아침·점심·저녁으로 읽히고, 4 이상은 간식으로 본다.
 */
export const MEAL_TYPES = [
  { slot: 1, label: '아침' },
  { slot: 2, label: '점심' },
  { slot: 3, label: '저녁' },
  { slot: 4, label: '간식' },
] as const

export function mealTypeLabel(slot: number): string {
  return MEAL_TYPES[Math.min(Math.max(slot, 1), 4) - 1].label
}

/** 새 끼니의 기본 종류: 그날 아직 안 쓴 첫 끼니, 다 썼으면 간식 */
export function nextMealSlot(dayMeals: { slot: number }[]): number {
  const used = new Set(dayMeals.map((m) => Math.min(m.slot, 4)))
  return MEAL_TYPES.find((t) => !used.has(t.slot))?.slot ?? 4
}

export type Reaction = 'none' | 'issue'
export type Preference = 'like' | 'normal' | 'refuse'

/** 재료별 반응. 한 재료에 하나만 고른다 */
export type ItemReaction = 'like' | 'normal' | 'dislike' | 'issue'

export const ITEM_REACTIONS: { value: ItemReaction; label: string }[] = [
  { value: 'like', label: '좋아함' },
  { value: 'normal', label: '보통' },
  { value: 'dislike', label: '싫어함' },
  { value: 'issue', label: '이상 반응' },
]

/** 기호도를 재료마다 적는지(item), 끼니 전체로 적는지(overall) */
export type ReactionMode = 'item' | 'overall'

export interface MealLog {
  eatenAmount: string // 자유 입력 (예: "30ml", "절반")
  /** 재료 하나라도 이상 반응이면 'issue'. 재료별 반응이 생기기 전 기록은 끼니 전체 값만 있다 */
  reaction: Reaction
  reactionNote: string
  /** 전체 표시 모드의 끼니 전체 기호도 */
  preference: Preference | null
  /** 예전 기록에는 없어서 저장된 값으로 짐작한다 (rules.reactionModeOf) */
  reactionMode?: ReactionMode
  /** 정규화한 재료 이름 → 반응 */
  itemReactions?: Record<string, ItemReaction>
  photoUrl: string | null
  /** 목록용 작은 사진. 예전 기록에는 없을 수 있어 photoUrl로 대신한다 */
  photoThumbUrl?: string | null
  loggedAt: string
}

export interface Meal {
  id: string
  babyId: string
  date: string // yyyy-MM-dd
  slot: number // 끼니 종류 (MEAL_TYPES)
  /** 예전 기록에는 없어서 토핑으로 본다 */
  style?: FeedingStyle
  /** 죽 이름 (예: 양배추당근감자소고기죽). 죽일 때만 */
  title?: string
  /** 죽 전체 용량 ml. 죽일 때만, 재료별 g은 적지 않는다 */
  totalMl?: number | null
  items: MealItem[]
  log: MealLog | null
  updatedAt: string
}

export interface MonthNote {
  babyId: string
  month: string // yyyy-MM
  stage: Stage
  /** 이 달의 메모. 예전의 '주의해야 할 식재료'·'이 달의 목표'는 읽을 때 합쳐진다 */
  memo: string
}

/** 이 달의 메모는 비어 있어도 세 줄이 보인다 */
export const MEMO_MIN_LINES = 3

/** 예전 두 칸(주의 재료, 목표)을 메모 한 칸으로 합친다 */
export function legacyMemo(caution?: string | null, goal?: string | null): string {
  return [caution, goal].map((s) => s?.trim()).filter(Boolean).join('\n')
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface WeekNote {
  babyId: string
  weekStart: string // yyyy-MM-dd (일요일)
  memo: string
  checklist: ChecklistItem[]
}

export function emptyLog(): MealLog {
  return {
    eatenAmount: '',
    reaction: 'none',
    reactionNote: '',
    preference: null,
    itemReactions: {},
    photoUrl: null,
    photoThumbUrl: null,
    loggedAt: new Date().toISOString(),
  }
}

/**
 * 냉동실 큐브. 다이어리 하나에 냉동실 하나.
 * count 는 countedAt 에 센 개수이고, 그 뒤 '먹였어요'로 기록한 토핑 끼니만큼 빼서 보여준다 (freezer.cubeStock)
 */
export interface FreezerCube {
  id: string
  householdId: string
  name: string
  count: number
  countedAt: string // ISO 시각
  /** 마지막으로 큐브를 만들어 넣은 날 yyyy-MM-dd */
  madeOn: string | null
}
