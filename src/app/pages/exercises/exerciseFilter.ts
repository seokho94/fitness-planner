// 운동 라이브러리 필터: URL 검색 파라미터 읽기·쓰기와 목록 거르기 (T3 2.3·2.4·4.4·5.4절)
import { EQUIPMENTS, MUSCLE_GROUPS, type Equipment, type MuscleGroup } from '@/domain/enums';
import { normalizeName } from '@/domain/exerciseName';
import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '@/domain/labels';
import type { Exercise } from '@/domain/types';

export const MUSCLE_PARAM = 'muscle';
export const EQUIPMENT_PARAM = 'equipment';
export const QUERY_PARAM = 'q';
/** 검색어 최대 길이(코드 포인트, T3 9장) */
export const MAX_QUERY_LENGTH = 50;

export interface ExerciseFilterState {
  /** 빈 배열 = 전체 */
  muscles: MuscleGroup[];
  equipments: Equipment[];
  /** 검색어(F-EX-04, T3 9장). 앞뒤 공백을 지운 값. 빈 문자열 = 검색 안 함 */
  q: string;
}

/**
 * 고를 수 있는 값만 남겨 중복을 지우고 표 순서로 정렬한다. 모두 고르면 빈 배열(전체)로 바꾼다.
 * 대소문자를 구분하므로 `chest`는 버린다(T3 4.4절).
 */
export function normalizeCodes<T extends string>(all: readonly T[], values: Iterable<string>): T[] {
  const picked = new Set<string>(values);
  const codes = all.filter((code) => picked.has(code));
  return codes.length === all.length ? [] : codes;
}

function readCodes<T extends string>(all: readonly T[], raw: string | null): T[] {
  if (!raw) return [];
  return normalizeCodes(all, raw.split(','));
}

export function readFilter(params: URLSearchParams): ExerciseFilterState {
  return {
    muscles: readCodes(MUSCLE_GROUPS, params.get(MUSCLE_PARAM)),
    equipments: readCodes(EQUIPMENTS, params.get(EQUIPMENT_PARAM)),
    q: clampQuery(params.get(QUERY_PARAM) ?? '').trim(),
  };
}

/** 검색어를 50자(코드 포인트)까지만 남긴다. 넘는 입력은 받지 않는다(T3 9장) */
export function clampQuery(text: string): string {
  const chars = [...text];
  return chars.length > MAX_QUERY_LENGTH ? chars.slice(0, MAX_QUERY_LENGTH).join('') : text;
}

/** 값이 없으면 파라미터를 지운다. 다른 파라미터는 그대로 둔다 */
function setCodes(params: URLSearchParams, key: string, codes: readonly string[]): void {
  if (codes.length === 0) params.delete(key);
  else params.set(key, codes.join(','));
}

export function withMuscles(params: URLSearchParams, values: readonly string[]): URLSearchParams {
  const next = new URLSearchParams(params);
  setCodes(next, MUSCLE_PARAM, normalizeCodes(MUSCLE_GROUPS, values));
  return next;
}

export function withEquipments(
  params: URLSearchParams,
  values: readonly string[],
): URLSearchParams {
  const next = new URLSearchParams(params);
  setCodes(next, EQUIPMENT_PARAM, normalizeCodes(EQUIPMENTS, values));
  return next;
}

/** 검색어를 `q`에 쓴다. 공백뿐이면 파라미터를 지운다 */
export function withQuery(params: URLSearchParams, text: string): URLSearchParams {
  const next = new URLSearchParams(params);
  const q = clampQuery(text).trim();
  if (q === '') next.delete(QUERY_PARAM);
  else next.set(QUERY_PARAM, q);
  return next;
}

/** 필터 초기화: 부위·장비·검색어를 모두 지운다(T3 2.4절) */
export function withoutFilter(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete(MUSCLE_PARAM);
  next.delete(EQUIPMENT_PARAM);
  next.delete(QUERY_PARAM);
  return next;
}

/**
 * 잘못된 `muscle`·`equipment` 값을 정규화한 파라미터. 고칠 것이 없으면 `null`(T3 4.4·5.4절).
 * `muscle=`처럼 빈 값도 전체이므로 파라미터를 지운다.
 */
export function normalizedParams(params: URLSearchParams): URLSearchParams | null {
  const { muscles, equipments } = readFilter(params);
  const next = new URLSearchParams(params);
  setCodes(next, MUSCLE_PARAM, muscles);
  setCodes(next, EQUIPMENT_PARAM, equipments);
  const changed =
    params.get(MUSCLE_PARAM) !== next.get(MUSCLE_PARAM) ||
    params.get(EQUIPMENT_PARAM) !== next.get(EQUIPMENT_PARAM);
  return changed ? next : null;
}

/** `?muscle=CHEST,BACK`처럼 쉼표를 그대로 둔 검색 문자열(IA 2.5절). 파라미터가 없으면 빈 문자열 */
export function toSearch(params: URLSearchParams): string {
  const search = params.toString().replace(/%2C/gi, ',');
  return search ? `?${search}` : '';
}

export function hasFilter(filter: ExerciseFilterState): boolean {
  return filter.muscles.length > 0 || filter.equipments.length > 0 || filter.q !== '';
}

/** 부위(주 부위만) AND 장비 AND 검색어. 그룹 안은 OR (T3 2.3절, 9장) */
export function filterExercises(
  exercises: readonly Exercise[],
  filter: ExerciseFilterState,
): Exercise[] {
  const muscles = new Set<string>(filter.muscles);
  const equipments = new Set<string>(filter.equipments);
  const query = normalizeName(filter.q);
  return exercises.filter(
    (e) =>
      (muscles.size === 0 || muscles.has(e.primaryMuscle)) &&
      (equipments.size === 0 || equipments.has(e.equipment)) &&
      // 이름 부분 일치. 공백·대소문자 무시(T3 2.2절 중복 판정 키와 같다), 초성 검색은 하지 않는다(T3 9장)
      (query === '' || normalizeName(e.name).includes(query)),
  );
}

const MAX_CONDITION_LENGTH = 30;

/**
 * 빈 결과 설명 문구 (T3 5.3.2절). 부위 이름들(쉼표) / 장비 이름들 / '검색어'.
 * 조건 표기가 30자를 넘으면 "선택한 조건을 바꿔 보세요"로 줄인다.
 */
export function noResultsDescription(filter: ExerciseFilterState): string {
  const parts: string[] = [];
  if (filter.muscles.length > 0) parts.push(filter.muscles.map((m) => MUSCLE_LABELS[m]).join(', '));
  if (filter.equipments.length > 0) {
    parts.push(filter.equipments.map((e) => EQUIPMENT_LABELS[e]).join(', '));
  }
  if (filter.q !== '') parts.push(`'${filter.q}'`);
  const condition = parts.join(' / ');
  if (condition === '' || [...condition].length > MAX_CONDITION_LENGTH) {
    return '선택한 조건을 바꿔 보세요';
  }
  return `${condition} 조건을 바꿔 보세요`;
}
