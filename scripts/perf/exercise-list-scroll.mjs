// S-02 운동 목록(시드 141개) 스크롤 성능 측정. 사용: pnpm build && pnpm preview --port 4173 후
// node scripts/perf/exercise-list-scroll.mjs [baseURL]
// 기록: docs/4.issue/exercise-list-scroll-performance.md
import { chromium } from '@playwright/test';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const RUNS = 3;
const CPU_RATE = Number(process.env.CPU_RATE ?? 4);
// STUB_IMAGES=1이면 운동 그림을 빈 SVG로 바꿔 이미지 디코딩·래스터 비용을 뺀 기준선을 잰다
const STUB_IMAGES = process.env.STUB_IMAGES === '1';
// STUB_IMAGES=png이면 같은 크기의 PNG로 바꿔 래스터 이미지일 때를 잰다
const STUB_PNG = process.env.STUB_IMAGES === 'png';
// IMMEDIATE=1이면 목록이 그려지자마자 스크롤한다(유휴 미리 불러오기 전)
const IMMEDIATE = process.env.IMMEDIATE === '1';
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>';

async function measure(browser) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  if (STUB_PNG) {
    const png = await (
      await context.newPage()
    ).evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 168;
      c.height = 168;
      const g = c.getContext('2d');
      g.lineWidth = 6;
      g.strokeRect(20, 20, 128, 128);
      return c.toDataURL('image/png').split(',')[1];
    });
    await page.route('**/exercise-media/**', (route) =>
      route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') }),
    );
  }
  if (STUB_IMAGES) {
    await page.route('**/exercise-media/**', (route) =>
      route.fulfill({ contentType: 'image/svg+xml', body: EMPTY_SVG }),
    );
  }
  // 시드가 들어간 상태에서 재도록 먼저 한 번 연다
  await page.goto(`${BASE}/exercises`);
  await page.locator('ul[aria-label="운동 목록"] > li').nth(140).waitFor({ state: 'attached' });

  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const imageRequests = [];
  page.on('request', (r) => {
    if (r.url().includes('/exercise-media/')) imageRequests.push(r.url());
  });

  const start = Date.now();
  await page.goto(`${BASE}/exercises`);
  await page.locator('ul[aria-label="운동 목록"] > li').nth(140).waitFor({ state: 'attached' });
  const renderMs = Date.now() - start;
  if (!IMMEDIATE) await page.waitForLoadState('networkidle');
  const rows = await page.locator('ul[aria-label="운동 목록"] > li').count();
  const initialImages = imageRequests.length;

  // 끝까지 약 4초 동안 rAF마다 스크롤하며 프레임 간격과 long task를 기록한다
  const scroll = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const longTasks = [];
        const po = new PerformanceObserver((list) => {
          for (const e of list.getEntries()) longTasks.push(e.duration);
        });
        po.observe({ type: 'longtask', buffered: false });
        const el = document.scrollingElement;
        const total = el.scrollHeight - el.clientHeight;
        const duration = 4000;
        const intervals = [];
        const t0 = performance.now();
        let last = t0;
        const step = (now) => {
          intervals.push(now - last);
          last = now;
          const p = Math.min(1, (now - t0) / duration);
          el.scrollTop = total * p;
          if (p < 1) requestAnimationFrame(step);
          else {
            po.disconnect();
            const sorted = [...intervals].sort((a, b) => a - b);
            resolve({
              scrollHeight: total,
              frames: intervals.length,
              avgFrameMs: intervals.reduce((a, b) => a + b, 0) / intervals.length,
              p95FrameMs: sorted[Math.floor(sorted.length * 0.95)],
              maxFrameMs: sorted[sorted.length - 1],
              // 60Hz 기준 두 프레임 이상 걸린 프레임
              droppedFrames: intervals.filter((d) => d > 33.4).length,
              longTasks: longTasks.length,
              longTaskMaxMs: longTasks.length ? Math.max(...longTasks) : 0,
            });
          }
        };
        requestAnimationFrame(step);
      }),
  );
  await page.waitForLoadState('networkidle');
  const domNodes = await page.evaluate(() => document.getElementsByTagName('*').length);
  await context.close();
  return {
    rows,
    renderMs,
    initialImages,
    imagesAfterScroll: imageRequests.length,
    domNodes,
    ...scroll,
  };
}

const browser = await chromium.launch();
const results = [];
for (let i = 0; i < RUNS; i += 1) results.push(await measure(browser));
await browser.close();
console.log(
  `CPU ${CPU_RATE}x, 360x780, 캐시 끔, ${RUNS}회${STUB_IMAGES ? ', 이미지 빈 SVG' : ''}${STUB_PNG ? ', 이미지 PNG' : ''}${IMMEDIATE ? ', 즉시 스크롤' : ''}`,
);
console.table(
  results.map((r) => ({
    ...r,
    avgFrameMs: r.avgFrameMs.toFixed(1),
    p95FrameMs: r.p95FrameMs.toFixed(1),
    maxFrameMs: r.maxFrameMs.toFixed(1),
    longTaskMaxMs: r.longTaskMaxMs.toFixed(0),
  })),
);
