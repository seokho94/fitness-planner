// globals.css의 실제 토큰 값으로 디자인 토큰 문서(S2) 3장 연결과 4장 명도 대비를 확인한다.
// 색 계산은 docs/1.architectur/design-system/tools/verify-tokens.test.mjs와 같은 공식이다.
import { describe, expect, it } from 'vitest';
import css from './globals.css?raw';

// ---------- CSS 파싱 ----------
type Vars = Record<string, string>;

function collectBlocks(selector: ':root' | '.dark'): Vars {
  const escaped = selector.replace('.', '\\.');
  const blockRe = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`, 'g');
  const vars: Vars = {};
  for (const block of css.matchAll(blockRe)) {
    for (const decl of block[1].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
      vars[decl[1]] = decl[2].trim();
    }
  }
  return vars;
}

function themeInlineBlock(): Vars {
  const match = /@theme inline\s*\{([\s\S]*?)\n\}/.exec(css);
  if (!match) throw new Error('@theme inline 블록이 없습니다.');
  const vars: Vars = {};
  for (const decl of match[1].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[decl[1]] = decl[2].trim();
  return vars;
}

const lightVars = collectBlocks(':root');
const darkVars = { ...lightVars, ...collectBlocks('.dark') };
const darkOnly = collectBlocks('.dark');
const themeVars = themeInlineBlock();

function resolve(vars: Vars, name: string, depth = 0): string {
  const value = vars[name];
  if (value === undefined) throw new Error(`--${name}가 정의되지 않았습니다.`);
  const alias = /^var\(--([\w-]+)\)$/.exec(value);
  if (alias && depth < 10) return resolve(vars, alias[1], depth + 1);
  return value;
}

// ---------- 색 계산 (OKLCH → 선형 sRGB → WCAG 2.1 상대 휘도) ----------
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function oklchToLinearSrgb(value: string): [number, number, number] {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(value);
  if (!m) throw new Error(`OKLCH 값이 아닙니다: ${value}`);
  const [L, C, h] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const rad = (h * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    clamp01(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s),
    clamp01(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s),
    clamp01(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s),
  ];
}

const luminance = ([r, g, b]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function contrast(vars: Vars, fg: string, bg: string): number {
  const a = luminance(oklchToLinearSrgb(resolve(vars, fg)));
  const b = luminance(oklchToLinearSrgb(resolve(vars, bg)));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// ---------- S2 3장 토큰 ----------
const shadcnTokens = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
  'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground',
  'sidebar-accent', 'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring',
];
const semanticTokens = ['success', 'warning', 'info'].flatMap((n) => [
  n, `${n}-foreground`, `${n}-soft`, `${n}-soft-foreground`,
]).concat(['destructive-soft', 'destructive-soft-foreground']);
const extraTokens = ['surface-2', 'highlight', 'highlight-soft', 'highlight-soft-foreground'];
const chartTokens = ['chart-weight', 'chart-muscle', 'chart-fat'];
const muscleTokens = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs',
  'quadriceps', 'hamstrings', 'glutes', 'calves', 'full-body', 'cardio',
].map((m) => `muscle-${m}`);
/** 3.4절 도메인 상태 별칭: 테마별 값 없이 의미 색을 가리킨다 */
const domainAliases: Record<string, string> = {
  'plan-done': 'success',
  'plan-missed': 'warning',
  'plan-scheduled': 'muted-foreground',
  'plan-today': 'primary',
  'set-done': 'success',
  'set-done-soft': 'success-soft',
  unsaved: 'destructive',
  'unsaved-soft': 'destructive-soft',
  'unsaved-soft-foreground': 'destructive-soft-foreground',
};
const themedTokens = [...shadcnTokens, ...semanticTokens, ...extraTokens, ...chartTokens, ...muscleTokens];

describe('S2 3장 토큰 → Tailwind 색', () => {
  it.each([...themedTokens, ...Object.keys(domainAliases)])(
    '--color-%s가 @theme inline에 연결되어 bg-·text- 클래스로 쓸 수 있다',
    (token) => {
      expect(themeVars[`color-${token}`]).toBe(`var(--${token})`);
    },
  );

  it.each(themedTokens)('--%s가 라이트·다크 모두 OKLCH 값으로 정의되어 있다', (token) => {
    expect(lightVars[token]).toMatch(/^oklch\(/);
    expect(darkOnly[token]).toMatch(/^oklch\(/);
  });

  it.each(Object.entries(domainAliases))('--%s는 --%s의 별칭이다', (alias, target) => {
    expect(lightVars[alias]).toBe(`var(--${target})`);
    expect(darkOnly[alias]).toBeUndefined();
  });

  it('글자 크기·모션·라운드 토큰이 있다', () => {
    for (const name of ['text-num-lg', 'text-num-xl', 'text-num-display', 'font-sans']) {
      expect(themeVars[name]).toBeDefined();
    }
    for (const name of ['ease-out', 'ease-in', 'ease-sheet', 'radius-sm', 'radius-xl']) {
      expect(themeVars[name]).toBeDefined();
    }
    for (const name of ['duration-fast', 'duration-base', 'duration-exit', 'duration-sheet']) {
      expect(lightVars[name]).toMatch(/^\d+ms$/);
    }
    expect(css).toContain('font-variant-numeric: tabular-nums');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});

// ---------- S2 4장 명도 대비 ----------
// [전경, 배경, 기준, 용도] — design-tokens.md 4장 표와 같은 순서
const pairs: Array<[string, string, number, string]> = [
  ['foreground', 'background', 4.5, '본문'],
  ['card-foreground', 'card', 4.5, '카드 본문'],
  ['muted-foreground', 'background', 4.5, '보조 텍스트'],
  ['muted-foreground', 'muted', 4.5, '보조 텍스트(muted 위), placeholder'],
  ['muted-foreground', 'card', 4.5, '보조 텍스트(카드 위)'],
  ['primary-foreground', 'primary', 4.5, 'Primary 버튼 라벨'],
  ['primary', 'background', 4.5, '링크·강조 텍스트, 활성 탭'],
  ['primary', 'card', 4.5, '카드 안 강조 텍스트'],
  ['secondary-foreground', 'secondary', 4.5, 'Secondary 버튼 라벨'],
  ['accent-foreground', 'accent', 4.5, '선택된 칩·hover 행'],
  ['destructive-foreground', 'destructive', 4.5, '파괴적 버튼 라벨'],
  ['destructive', 'background', 4.5, '오류 문구'],
  ['destructive', 'card', 4.5, '카드 안 오류 문구'],
  ['input', 'background', 3, '입력 테두리'],
  ['input', 'card', 3, '카드 안 입력 테두리'],
  ['ring', 'background', 3, '포커스 링'],
  ['ring', 'card', 3, '카드 안 포커스 링'],
  ['muted-foreground', 'background', 3, '보조 아이콘(탭 바 비활성 탭 등)'],
  ['sidebar-foreground', 'sidebar', 4.5, '사이드 내비 항목'],
  ['sidebar-accent-foreground', 'sidebar-accent', 4.5, '사이드 내비 활성 항목'],
  ['foreground', 'surface-2', 4.5, '안쪽 면 본문'],
  ['muted-foreground', 'surface-2', 4.5, '보조 텍스트(안쪽 면 위), placeholder'],
  ['primary', 'accent', 4.5, '선택 칩 안 primary 글자'],
  ['input', 'surface-2', 3, '안쪽 면 위 입력 테두리'],
  ['foreground', 'card', 4.5, '카드 본문(foreground)'],
  ['muted-foreground', 'sidebar', 4.5, '사이드 내비 보조'],
  ['success', 'card', 4.5, '카드 위 완료 텍스트'],
  ['highlight', 'background', 4.5, '개인 기록 텍스트'],
  ['highlight', 'card', 4.5, '개인 기록 텍스트(카드 위)'],
  ['highlight-soft-foreground', 'highlight-soft', 4.5, '개인 기록 배지'],
  ['highlight', 'highlight-soft', 3, '개인 기록 아이콘'],
  ['success', 'background', 4.5, '완료 텍스트·아이콘'],
  ['success-foreground', 'success', 4.5, '성공 배지(채움)'],
  ['success-soft-foreground', 'success-soft', 4.5, '성공 배지(옅은 배경)'],
  ['warning', 'background', 4.5, '경고·놓침 텍스트'],
  ['warning-foreground', 'warning', 4.5, '경고 배지(채움)'],
  ['warning-soft-foreground', 'warning-soft', 4.5, '경고 배지(옅은 배경)'],
  ['info', 'background', 4.5, '정보 텍스트'],
  ['info-foreground', 'info', 4.5, '정보 배지(채움)'],
  ['info-soft-foreground', 'info-soft', 4.5, '정보 배지(옅은 배경)'],
  ['foreground', 'set-done-soft', 4.5, '세트 완료 행 본문'],
  ['set-done', 'set-done-soft', 3, '세트 완료 행 체크 아이콘'],
  ['unsaved-soft-foreground', 'unsaved-soft', 4.5, '저장 안 됨 행 문구'],
  ['foreground', 'unsaved-soft', 4.5, '저장 안 됨 행 본문(값)'],
  ['unsaved', 'unsaved-soft', 3, '저장 안 됨 행 아이콘·세로 막대'],
  ['plan-scheduled', 'background', 3, '주간 계획 예정 아이콘'],
  ['plan-today', 'accent', 3, '주간 계획 오늘 테두리(accent 위)'],
  ['chart-1', 'card', 3, '차트 1'],
  ['chart-2', 'card', 3, '차트 2'],
  ['chart-3', 'card', 3, '차트 3'],
  ['chart-4', 'card', 3, '차트 4'],
  ['chart-5', 'card', 3, '차트 5'],
  ['chart-weight', 'card', 3, '체중 선'],
  ['chart-muscle', 'card', 3, '골격근량 선'],
  ['chart-fat', 'card', 3, '체지방량 선'],
  ...muscleTokens.map((m): [string, string, number, string] => [m, 'card', 3, `부위 ${m}`]),
];

describe('S2 4장 명도 대비 (IA 5.6절)', () => {
  it.each(pairs)('%s / %s ≥ %s:1 (%s)', (fg, bg, min) => {
    expect(contrast(lightVars, fg, bg)).toBeGreaterThanOrEqual(min);
    expect(contrast(darkVars, fg, bg)).toBeGreaterThanOrEqual(min);
  });

  it('ui-redesign 3.2절 값과 같게 계산된다(대표 조합)', () => {
    // docs/5.improvements/ui-redesign.md 3.2절 표(라이트 / 다크)
    expect(contrast(lightVars, 'foreground', 'background')).toBeCloseTo(17.31, 0);
    expect(contrast(darkVars, 'foreground', 'background')).toBeCloseTo(17.54, 0);
    expect(contrast(lightVars, 'primary-foreground', 'primary')).toBeCloseTo(6.69, 0);
    expect(contrast(darkVars, 'primary-foreground', 'primary')).toBeCloseTo(9.57, 0);
    expect(contrast(lightVars, 'destructive-foreground', 'destructive')).toBeCloseTo(5.37, 0);
    expect(contrast(darkVars, 'destructive-foreground', 'destructive')).toBeCloseTo(6.63, 0);
  });

  it('카드·버튼 반경과 float 그림자 토큰이 있다', () => {
    expect(lightVars.radius).toBe('0.75rem');
    expect(themeVars['radius-xl']).toBe('1rem');
    expect(themeVars['shadow-float']).toBeDefined();
  });

  it('Pretendard를 self-host로 불러온다', () => {
    expect(css).toContain('pretendardvariable-dynamic-subset.css');
    expect(themeVars['font-sans']).toMatch(/^'Pretendard Variable'/);
  });
});
