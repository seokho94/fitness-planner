// 운동 동작 SVG 생성기 (docs/1.architectur/mvp-design/exercise-media.md 3장).
// 수동 실행: pnpm exercise-media. 결과물(public/exercise-media, exerciseMedia.v1.json)을 커밋한다. CI에서는 돌리지 않는다.
// 각도는 SVG 좌표 기준이다. 0=오른쪽, 90=아래, -90=위, 180=왼쪽. 사람은 옆모습이다.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const outDir = join(root, 'public', 'exercise-media');
const seed = JSON.parse(readFileSync(join(root, 'src/data/seed/exercises.v1.json'), 'utf8'));
const mapping = JSON.parse(readFileSync(join(here, 'mapping.json'), 'utf8'));

const TORSO = 50;
const UARM = 32;
const FARM = 30;
const THIGH = 45;
const SHIN = 45;
const FLOOR = 212;

const n = (v) => Math.round(v * 10) / 10;
const rad = (a) => (a * Math.PI) / 180;
const step = (p, a, len) => [p[0] + Math.cos(rad(a)) * len, p[1] + Math.sin(rad(a)) * len];
const line = (p, q) => `M${n(p[0])} ${n(p[1])}L${n(q[0])} ${n(q[1])}`;

/** 포즈: h=엉덩이 [x,y], t=몸통 각도(엉덩이→목), a=[위팔,아래팔], l=[허벅지,종아리] */
function joints({ h, t, a, l }) {
  const neck = step(h, t, TORSO);
  const head = step(neck, t, 13);
  const elbow = step(neck, a[0], UARM);
  const hand = step(elbow, a[1], FARM);
  const knee = step(h, l[0], THIGH);
  const foot = step(knee, l[1], SHIN);
  return { h, neck, head, elbow, hand, knee, foot };
}

function drawFigure(j) {
  const body = [
    line(j.h, j.neck),
    line(j.neck, j.elbow),
    line(j.elbow, j.hand),
    line(j.h, j.knee),
    line(j.knee, j.foot),
    line(j.foot, [j.foot[0] + 9, j.foot[1]]),
  ];
  return `<path d="${body.join('')}"/><circle cx="${n(j.head[0])}" cy="${n(j.head[1])}" r="9" fill="#000" stroke="none"/>`;
}

/** 손에 든 장비. 종류는 시드 equipment로 정한다 */
function drawHeld(equipment, j, pose) {
  const [x, y] = j.hand;
  switch (equipment) {
    case 'BARBELL': {
      const p = step([x, y], pose.a[1] + 90, 24);
      const q = step([x, y], pose.a[1] - 90, 24);
      return `<path d="${line(p, q)}"/><circle cx="${n(x)}" cy="${n(y)}" r="11"/>`;
    }
    case 'DUMBBELL':
      return `<circle cx="${n(x)}" cy="${n(y)}" r="7" fill="#000"/>`;
    case 'KETTLEBELL':
      return `<circle cx="${n(x)}" cy="${n(y + 8)}" r="9" fill="#000"/>`;
    case 'CABLE':
      return `<path d="${line(pose.cable, [x, y])}" stroke-width="2"/>`;
    case 'MACHINE':
      return `<circle cx="${n(x)}" cy="${n(y)}" r="5"/>`;
    case 'BAND':
      return `<path d="${line(pose.cable, [x, y])}" stroke-width="2" stroke-dasharray="4 3"/>`;
    default:
      return '';
  }
}

/** 발(또는 손)이 바닥에 닿고 몸이 가로 가운데에 오도록 자세를 옮긴다. 매달리는 자세(hang)는 고정 물체에 맞춰 두었으므로 옮기지 않는다 */
function grounded(pose) {
  if (pose.hang) return pose;
  const j = joints(pose);
  const pts = [j.head, j.neck, j.elbow, j.hand, j.knee, j.foot, j.h];
  const low = Math.max(...pts.map((p) => p[1]));
  const left = Math.min(...pts.map((p) => p[0]));
  const right = Math.max(...pts.map((p) => p[0]));
  const dy = FLOOR - 4 - low;
  const dx = 160 - (left + right) / 2;
  return {
    ...pose,
    h: [pose.h[0] + dx, pose.h[1] + dy],
    cable: [pose.cable[0] + dx, pose.cable[1]],
  };
}

function frameSvg(rawPose, equipment, statics) {
  const pose = grounded(rawPose);
  const j = joints(pose);
  const bench = pose.bench
    ? `<path d="${line([j.h[0] + 22, j.h[1] + 12], [j.neck[0] - 26, j.neck[1] + 12])}" stroke-width="8"/>`
    : '';
  const fixed = (statics ?? [])
    .map((s) => `<path d="${line([s[0], s[1]], [s[2], s[3]])}" stroke-width="4"/>`)
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M20 ${FLOOR}H300" stroke-width="3"/>` +
    bench +
    fixed +
    drawFigure(j) +
    drawHeld(equipment, j, pose) +
    `</svg>\n`
  );
}

const STAND = { h: [160, 120], t: -90, a: [90, 90], l: [90, 90] };
const LYING = { h: [215, 164], t: 180, a: [-90, -90], l: [-25, 90], bench: true };
const lie = (a) => ({ ...LYING, a });
const stand = (extra) => ({ ...STAND, ...extra });
const PL = { h: [190, 150], t: 192, a: [90, 90], l: [35, 35] };

/** 템플릿 id -> [시작 자세, 끝 자세, 고정 물체 선분(선택)] */
const TEMPLATES = {
  P01: [lie([-90, -90]), lie([65, -85])],
  P02: [lie([-90, -90]), lie([160, 150])],
  P03: [lie([-90, -90]), lie([-175, -175])],
  P04: [PL, { ...PL, h: [190, 168], t: 186, a: [55, 125] }],
  P05: [
    stand({ h: [160, 105], l: [100, 80] }),
    stand({ h: [160, 135], t: -80, a: [60, 120], l: [100, 80] }),
    [
      [135, 62, 135, 95],
      [185, 62, 185, 95],
    ],
  ],
  P06: [
    { h: [190, 160], t: -100, a: [80, 90], l: [20, 80] },
    { h: [190, 185], t: -100, a: [60, 120], l: [20, 80] },
    [[90, 170, 150, 170]],
  ],
  P07: [
    { h: [190, 130], t: -150, a: [95, 90], l: [-100, 80] },
    stand({ h: [165, 118], t: -95, l: [95, 90] }),
  ],
  P08: [stand({}), { h: [190, 118], t: -165, a: [100, 90], l: [-110, 95] }],
  P09: [
    { h: [200, 118], t: -160, a: [95, 90], l: [-110, 95] },
    { h: [200, 118], t: -160, a: [50, 150], l: [-110, 95] },
  ],
  P10: [
    { h: [180, 175], t: -172, a: [-60, -70], l: [8, 8] },
    { h: [180, 160], t: -172, a: [-30, 100], l: [8, 8] },
    [[60, 100, 60, 212]],
  ],
  P11: [
    stand({ h: [170, 150], t: -95, a: [-85, -85], l: [-10, 80] }),
    stand({ h: [170, 150], t: -95, a: [40, 140], l: [-10, 80] }),
    [[170, 20, 170, 40]],
  ],
  P12: [
    stand({ hang: true, h: [160, 130], a: [-90, -90], l: [100, 85] }),
    stand({ hang: true, h: [160, 90], a: [-120, 110], l: [100, 85] }),
    [[100, 40, 220, 40]],
  ],
  P13: [
    { h: [150, 175], t: -95, a: [0, 0], l: [0, 90] },
    { h: [150, 175], t: -85, a: [100, 170], l: [0, 90] },
  ],
  P14: [
    { h: [200, 150], t: 100, a: [90, 90], l: [0, 20] },
    { h: [200, 150], t: 145, a: [90, 90], l: [0, 20] },
  ],
  P15: [stand({}), stand({ h: [160, 124] })],
  P16: [stand({ a: [20, -110] }), stand({ a: [-85, -90] })],
  P17: [stand({}), stand({ a: [10, 90] })],
  P18: [stand({}), stand({ a: [0, 0] })],
  P19: [
    { h: [190, 118], t: -165, a: [90, 90], l: [-110, 95] },
    { h: [190, 118], t: -165, a: [10, 20], l: [-110, 95] },
  ],
  P20: [stand({ a: [0, 0] }), stand({ a: [-60, -170] })],
  P21: [stand({}), stand({ a: [90, -60] })],
  P22: [stand({ a: [90, -30] }), stand({}), [[190, 20, 190, 70]]],
  P23: [stand({ a: [-90, 120] }), stand({ a: [-90, -90] })],
  P24: [lie([-90, -160]), lie([-90, -90])],
  P25: [
    { h: [195, 112], t: -165, a: [90, 90], l: [-110, 95] },
    { h: [195, 112], t: -165, a: [100, 175], l: [-110, 95] },
  ],
  P26: [stand({ a: [0, 20] }), stand({ a: [0, -20] })],
  P27: [
    stand({ hang: true, a: [-90, -90] }),
    stand({ hang: true, h: [160, 128], a: [-90, -90] }),
    [[100, 40, 220, 40]],
  ],
  P28: [stand({ a: [0, 0] }), { h: [140, 150], t: -115, a: [0, 0], l: [-20, 100] }],
  P29: [
    { h: [190, 150], t: -135, a: [0, 0], l: [-120, 70] },
    { h: [190, 165], t: -135, a: [0, 0], l: [-165, 70] },
  ],
  P30: [
    { h: [150, 165], t: -90, a: [90, 90], l: [0, 90] },
    { h: [150, 165], t: -90, a: [90, 90], l: [0, 0] },
  ],
  P31: [stand({}), { h: [150, 160], t: -90, a: [90, 90], l: [10, 90] }],
  P32: [stand({}), { h: [140, 165], t: -90, a: [90, 90], l: [0, 90] }, [[110, 60, 110, 212]]],
  P33: [
    { h: [150, 168], t: -95, a: [90, 60], l: [20, 90] },
    { h: [150, 168], t: -95, a: [90, 60], l: [-20, 90] },
  ],
  P34: [
    { h: [190, 160], t: 180, a: [90, 90], l: [0, 0], bench: true },
    { h: [190, 160], t: 180, a: [90, 90], l: [0, -110], bench: true },
  ],
  P35: [
    { h: [200, 190], t: -150, a: [90, 90], l: [-70, 90] },
    { h: [200, 150], t: -170, a: [90, 90], l: [-45, 90] },
  ],
  P36: [
    { h: [190, 125], t: -160, a: [95, 90], l: [90, 90] },
    { h: [190, 125], t: -160, a: [95, 90], l: [30, 30] },
  ],
  P37: [{ h: [180, 118], t: -140, a: [60, 70], l: [-110, 95] }, stand({ a: [-5, 0] })],
  P38: [stand({}), stand({ h: [160, 105] })],
  P39: [
    { h: [200, 180], t: 180, a: [-40, 20], l: [-45, 90] },
    { h: [200, 180], t: 215, a: [-40, 20], l: [-45, 90] },
  ],
  P40: [
    { h: [200, 180], t: 200, a: [-150, 150], l: [-100, 20] },
    { h: [200, 180], t: 205, a: [-150, 150], l: [-30, 60] },
  ],
  P41: [
    { h: [180, 185], t: 180, a: [100, 100], l: [0, 0] },
    { h: [180, 185], t: 180, a: [100, 100], l: [-85, -85] },
  ],
  P42: [
    { hang: true, h: [160, 100], t: -90, a: [-90, -90], l: [90, 90] },
    { hang: true, h: [160, 100], t: -90, a: [-90, -90], l: [0, 0] },
    [[100, 40, 220, 40]],
  ],
  P43: [
    { h: [180, 175], t: -125, a: [30, 30], l: [-60, 60] },
    { h: [180, 175], t: -125, a: [60, 60], l: [-60, 60] },
  ],
  P44: [
    { h: [190, 150], t: 195, a: [90, 90], l: [40, 80] },
    { h: [190, 150], t: 195, a: [90, 90], l: [-5, 80] },
  ],
  P45: [
    { h: [180, 150], t: -155, a: [95, 90], l: [90, 90] },
    { h: [180, 165], t: 175, a: [180, 180], l: [60, 90] },
  ],
  P46: [
    { h: [190, 165], t: 188, a: [90, 90], l: [10, 10] },
    { h: [190, 167], t: 188, a: [90, 90], l: [10, 10] },
  ],
  P47: [stand({}), stand({ h: [160, 100], a: [-90, -90] })],
  P48: [stand({}), stand({ a: [-90, -90], l: [60, 60] })],
  P49: [{ h: [160, 150], t: -100, a: [-40, -110], l: [-40, 90] }, stand({ a: [-90, -90] })],
  P50: [{ h: [170, 190], t: -95, a: [-90, -90], l: [0, 20] }, stand({ a: [-90, -90] })],
  P51: [stand({ a: [40, 10] }), stand({ a: [40, 60] })],
  P52: [
    { h: [160, 150], t: -95, a: [90, 60], l: [100, 85] },
    { h: [175, 150], t: -95, a: [90, 60], l: [60, 85] },
  ],
  P53: [
    { h: [190, 125], t: -160, a: [90, 90], l: [20, 25] },
    { h: [190, 140], t: -150, a: [70, 100], l: [20, 25] },
  ],
};

/** 이름 속 키워드로 자세를 조금 바꾼다(인클라인·디클라인) */
function variant(code, pose) {
  if (code.includes('INCLINE') && pose.bench) return { ...pose, t: pose.t + 30 };
  if (code.includes('DECLINE') && pose.bench) return { ...pose, t: pose.t - 25 };
  return pose;
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const fallback = (code, reason) => ({
  code,
  frames: [],
  thumb: null,
  source: null,
  license: null,
  matchedFrom: null,
  fallbackReason: reason,
});

const entries = [];
for (const ex of seed.exercises) {
  const id = mapping[ex.code];
  if (!id) throw new Error(`매핑 없음: ${ex.code}`);
  if (!id.startsWith('P')) {
    entries.push(fallback(ex.code, id));
    continue;
  }
  const tpl = TEMPLATES[id];
  if (!tpl) {
    entries.push(fallback(ex.code, 'NOT_YET'));
    continue;
  }
  const dir = join(outDir, ex.code);
  mkdirSync(dir, { recursive: true });
  const frames = [];
  for (let i = 0; i < 2; i += 1) {
    const pose = variant(ex.code, tpl[i]);
    const cable = [pose.h[0] + 40, 30];
    writeFileSync(join(dir, `${i}.svg`), frameSvg({ ...pose, cable }, ex.equipment, tpl[2]));
    frames.push(`/exercise-media/${ex.code}/${i}.svg`);
  }
  entries.push({
    code: ex.code,
    frames,
    thumb: frames[0],
    source: 'self',
    license: 'own-work',
    matchedFrom: id,
    fallbackReason: null,
  });
}

writeFileSync(
  join(root, 'src/data/seed/exerciseMedia.v1.json'),
  `${JSON.stringify({ version: 1, entries }, null, 2)}\n`,
);
writeFileSync(
  join(outDir, 'LICENSE'),
  [
    '이 폴더의 SVG는 scripts/exercise-media/generate.mjs가 만든 자체 제작 그림이다. 외부 이미지를 쓰지 않았다.',
    '출처: 이 저장소의 scripts/exercise-media/generate.mjs (포즈 데이터에서 생성)',
    '생성 날짜: 2026-12-10',
    '라이선스: own-work (저장소 소유자가 권리를 가진다).',
    '',
  ].join('\n'),
);
console.log(
  `생성 ${entries.filter((e) => e.frames.length).length}개, 대체 ${entries.filter((e) => !e.frames.length).length}개`,
);
