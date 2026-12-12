// 디자인 토큰 검증 스크립트 (FP-33)
// design-tokens.md의 명도 대비 표·색각 이상 시뮬레이션 표를 재현한다.
// 실행: npx vitest run docs/1.architectur/design-system/tools/verify-tokens.test.mjs
// 앱 코드가 아니며 외부 의존성은 vitest뿐이다.
import { test, expect } from 'vitest';

// ---------- 색 변환 ----------
const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
};
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const linToOklab = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const oklabToLin = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(clamp01);
};

// hex → CSS에 적을 oklch(반올림) → 실제 렌더링될 선형 RGB
const toOklchCss = (hex) => {
  const [L, a, b] = linToOklab(hexToRgb(hex).map(toLin));
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  const Lr = Math.round(L * 1000) / 1000;
  const Cr = Math.round(C * 1000) / 1000;
  const hr = Cr < 0.002 ? 0 : Math.round(h * 10) / 10;
  return { css: `oklch(${Lr} ${Cr} ${hr})`, L: Lr, C: Cr, h: hr };
};
const renderedLin = (hex) => {
  const { L, C, h } = toOklchCss(hex);
  const rad = (h * Math.PI) / 180;
  return oklabToLin([L, C * Math.cos(rad), C * Math.sin(rad)]);
};
const linToHex = (lin) =>
  '#' + lin.map((c) => Math.round(clamp01(toGamma(c)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (fg, bg) => {
  const a = luminance(renderedLin(fg));
  const b = luminance(renderedLin(bg));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

// Machado et al. 2009, severity 1.0 (선형 RGB에 적용)
const CVD = {
  normal: null,
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const simulate = (hex, kind) => {
  const lin = renderedLin(hex);
  const M = CVD[kind];
  if (!M) return lin;
  return M.map((row) => clamp01(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]));
};
const deltaE = (h1, h2, kind) => {
  const a = linToOklab(simulate(h1, kind));
  const b = linToOklab(simulate(h2, kind));
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};

// ---------- 토큰 (design-tokens.md 3장과 같은 값) ----------
const light = {
  background: '#FFFFFF', foreground: '#18181B',
  card: '#FFFFFF', 'card-foreground': '#18181B',
  popover: '#FFFFFF', 'popover-foreground': '#18181B',
  primary: '#0F766E', 'primary-foreground': '#FFFFFF',
  secondary: '#F4F4F5', 'secondary-foreground': '#18181B',
  muted: '#F4F4F5', 'muted-foreground': '#5C5C66',
  accent: '#E6F4F2', 'accent-foreground': '#134E4A',
  destructive: '#DC2626', 'destructive-foreground': '#FFFFFF',
  border: '#E4E4E7', input: '#8B8B94', ring: '#0D9488',
  'chart-1': '#0F766E', 'chart-2': '#C2410C', 'chart-3': '#1E3A8A', 'chart-4': '#A21CAF', 'chart-5': '#3F3F46',
  sidebar: '#FAFAFA', 'sidebar-foreground': '#18181B',
  'sidebar-primary': '#0F766E', 'sidebar-primary-foreground': '#FFFFFF',
  'sidebar-accent': '#E6F4F2', 'sidebar-accent-foreground': '#134E4A',
  'sidebar-border': '#E4E4E7', 'sidebar-ring': '#0D9488',
  success: '#15803D', 'success-foreground': '#FFFFFF', 'success-soft': '#DCFCE7', 'success-soft-foreground': '#14532D',
  warning: '#B45309', 'warning-foreground': '#FFFFFF', 'warning-soft': '#FEF3C7', 'warning-soft-foreground': '#78350F',
  info: '#1D4ED8', 'info-foreground': '#FFFFFF', 'info-soft': '#DBEAFE', 'info-soft-foreground': '#1E3A8A',
  'destructive-soft': '#FEE2E2', 'destructive-soft-foreground': '#991B1B',
  'chart-weight': '#3F3F46', 'chart-muscle': '#1D4ED8', 'chart-fat': '#C2410C',
};
const dark = {
  background: '#09090B', foreground: '#FAFAFA',
  card: '#18181B', 'card-foreground': '#FAFAFA',
  popover: '#18181B', 'popover-foreground': '#FAFAFA',
  primary: '#2DD4BF', 'primary-foreground': '#042F2E',
  secondary: '#27272A', 'secondary-foreground': '#FAFAFA',
  muted: '#27272A', 'muted-foreground': '#A1A1AA',
  accent: '#123B37', 'accent-foreground': '#CCFBF1',
  destructive: '#F87171', 'destructive-foreground': '#450A0A',
  border: '#2E2E33', input: '#76767F', ring: '#2DD4BF',
  'chart-1': '#2DD4BF', 'chart-2': '#FB923C', 'chart-3': '#C7D2FE', 'chart-4': '#E879F9', 'chart-5': '#A1A1AA',
  sidebar: '#111113', 'sidebar-foreground': '#FAFAFA',
  'sidebar-primary': '#2DD4BF', 'sidebar-primary-foreground': '#042F2E',
  'sidebar-accent': '#123B37', 'sidebar-accent-foreground': '#CCFBF1',
  'sidebar-border': '#2E2E33', 'sidebar-ring': '#2DD4BF',
  success: '#4ADE80', 'success-foreground': '#052E16', 'success-soft': '#0F2E1C', 'success-soft-foreground': '#BBF7D0',
  warning: '#FBBF24', 'warning-foreground': '#451A03', 'warning-soft': '#33240A', 'warning-soft-foreground': '#FDE68A',
  info: '#60A5FA', 'info-foreground': '#172554', 'info-soft': '#14223F', 'info-soft-foreground': '#BFDBFE',
  'destructive-soft': '#3A1414', 'destructive-soft-foreground': '#FECACA',
  'chart-weight': '#D4D4D8', 'chart-muscle': '#60A5FA', 'chart-fat': '#FB923C',
};
const muscles = {
  light: {
    CHEST: '#B91C1C', BACK: '#1D4ED8', SHOULDERS: '#C2410C', BICEPS: '#6D28D9', TRICEPS: '#A21CAF',
    FOREARMS: '#BE185D', ABS: '#A16207', QUADRICEPS: '#15803D', HAMSTRINGS: '#0F766E', GLUTES: '#4D7C0F',
    CALVES: '#0E7490', FULL_BODY: '#475569', CARDIO: '#92400E',
  },
  dark: {
    CHEST: '#F87171', BACK: '#60A5FA', SHOULDERS: '#FB923C', BICEPS: '#A78BFA', TRICEPS: '#E879F9',
    FOREARMS: '#F472B6', ABS: '#FACC15', QUADRICEPS: '#4ADE80', HAMSTRINGS: '#2DD4BF', GLUTES: '#A3E635',
    CALVES: '#22D3EE', FULL_BODY: '#94A3B8', CARDIO: '#D97706',
  },
};

// [전경, 배경, 기준, 용도]
const pairs = [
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
  ['success', 'background', 4.5, '완료 텍스트·아이콘'],
  ['success-foreground', 'success', 4.5, '성공 배지(채움)'],
  ['success-soft-foreground', 'success-soft', 4.5, '성공 배지(옅은 배경)'],
  ['warning', 'background', 4.5, '경고·놓침 텍스트'],
  ['warning-foreground', 'warning', 4.5, '경고 배지(채움)'],
  ['warning-soft-foreground', 'warning-soft', 4.5, '경고 배지(옅은 배경)'],
  ['info', 'background', 4.5, '정보 텍스트'],
  ['info-foreground', 'info', 4.5, '정보 배지(채움)'],
  ['info-soft-foreground', 'info-soft', 4.5, '정보 배지(옅은 배경)'],
  ['foreground', 'success-soft', 4.5, '세트 완료 행 본문'],
  ['success', 'success-soft', 3, '세트 완료 행 체크 아이콘'],
  ['destructive-soft-foreground', 'destructive-soft', 4.5, '저장 안 됨 행 문구'],
  ['foreground', 'destructive-soft', 4.5, '저장 안 됨 행 본문(값)'],
  ['destructive', 'destructive-soft', 3, '저장 안 됨 행 아이콘'],
  ['muted-foreground', 'background', 3, '주간 계획 예정 아이콘'],
  ['primary', 'accent', 3, '주간 계획 오늘 테두리(accent 위)'],
  ['chart-1', 'card', 3, '차트 1'],
  ['chart-2', 'card', 3, '차트 2'],
  ['chart-3', 'card', 3, '차트 3'],
  ['chart-4', 'card', 3, '차트 4'],
  ['chart-5', 'card', 3, '차트 5'],
  ['chart-weight', 'card', 3, '체중 선'],
  ['chart-muscle', 'card', 3, '골격근량 선'],
  ['chart-fat', 'card', 3, '체지방량 선'],
];

const fmt = (v) => v.toFixed(2);

test('tokens: oklch 값', () => {
  for (const [name, t] of [['light', light], ['dark', dark]]) {
    console.log(`\n### ${name} oklch`);
    for (const [k, hex] of Object.entries(t)) {
      console.log(`--${k}: ${toOklchCss(hex).css}; /* ${hex} → ${linToHex(renderedLin(hex))} */`);
    }
  }
  for (const [name, t] of Object.entries(muscles)) {
    console.log(`\n### muscle ${name} oklch`);
    for (const [k, hex] of Object.entries(t)) console.log(`${k}: ${toOklchCss(hex).css}; /* ${hex} */`);
  }
});

test('명도 대비 (IA 5.6절)', () => {
  const failures = [];
  console.log('\n| 용도 | 전경 / 배경 | 기준 | 라이트 | 다크 | 판정 |');
  for (const [fg, bg, min, use] of pairs) {
    const l = contrast(light[fg], light[bg]);
    const d = contrast(dark[fg], dark[bg]);
    const ok = l >= min && d >= min;
    if (!ok) failures.push(`${use}: ${fg}/${bg} L ${fmt(l)} D ${fmt(d)}`);
    console.log(`| ${use} | \`${fg}\` / \`${bg}\` | ${min}:1 | ${fmt(l)} | ${fmt(d)} | ${ok ? '충족' : '미달'} |`);
  }
  for (const [theme, set] of Object.entries(muscles)) {
    const bg = theme === 'light' ? light.card : dark.card;
    const vals = Object.entries(set).map(([k, hex]) => [k, contrast(hex, bg)]);
    const min = Math.min(...vals.map((v) => v[1]));
    console.log(`muscle ${theme} vs card: ${vals.map(([k, v]) => `${k} ${fmt(v)}`).join(', ')} (min ${fmt(min)})`);
    if (min < 3) failures.push(`muscle ${theme} min ${fmt(min)}`);
  }
  console.log('FAILURES', failures);
  expect(failures).toEqual([]);
});

const groupReport = (label, colors) => {
  const keys = Object.keys(colors);
  for (const kind of Object.keys(CVD)) {
    let min = Infinity;
    let minPair = '';
    const close = [];
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const d = deltaE(colors[keys[i]], colors[keys[j]], kind);
        if (d < min) { min = d; minPair = `${keys[i]}-${keys[j]}`; }
        if (d < 0.08) close.push(`${keys[i]}-${keys[j]} ${d.toFixed(3)}`);
      }
    }
    console.log(`${label} ${kind}: minΔE ${min.toFixed(3)} (${minPair}); <0.08: ${close.join(', ') || '없음'}`);
  }
};

test('색각 이상 시뮬레이션 (OKLab ΔE)', () => {
  for (const [name, t] of [['light', light], ['dark', dark]]) {
    groupReport(`${name} chart-1~5`, Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`chart-${i}`, t[`chart-${i}`]])));
    groupReport(`${name} 체성분`, { weight: t['chart-weight'], muscle: t['chart-muscle'], fat: t['chart-fat'] });
    groupReport(`${name} 주간 계획`, { done: t.success, missed: t.warning, scheduled: t['muted-foreground'], today: t.primary });
    groupReport(`${name} 부위 13`, muscles[name]);
  }
});
