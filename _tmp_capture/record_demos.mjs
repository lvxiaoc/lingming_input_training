import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/share/bun-global/node_modules/playwright-core');

const CHROME_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE_URL = 'http://localhost:3000';
const OUT_ROOT = path.resolve('_tmp_capture/frames');
const DOCS_DIR = path.resolve('docs');

fs.mkdirSync(OUT_ROOT, { recursive: true });

async function getNextKey(page) {
  return page.evaluate(() => {
    const el = document.querySelector('[data-next-key]');
    return el ? (el.getAttribute('data-next-key') || '').trim() : '';
  });
}

async function makeRecorder(page, name) {
  const dir = path.join(OUT_ROOT, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  let frameIdx = 0;

  return {
    async snap(repeat = 1) {
      const buf = await page.screenshot({ type: 'png' });
      for (let i = 0; i < repeat; i++) {
        const fname = path.join(dir, `frame_${String(frameIdx++).padStart(4, '0')}.png`);
        fs.writeFileSync(fname, buf);
      }
    },
    async captureSpan(totalMs, intervalMs = 95) {
      const steps = Math.max(1, Math.round(totalMs / intervalMs));
      for (let i = 0; i < steps; i++) {
        const t0 = Date.now();
        await this.snap(1);
        const spent = Date.now() - t0;
        if (spent < intervalMs) {
          await page.waitForTimeout(intervalMs - spent);
        }
      }
    },
    buildGif(outName, fps = 10, width = 960) {
      const outPath = path.join(DOCS_DIR, outName);
      const palettePath = path.join(dir, 'palette.png');
      const inputPattern = path.join(dir, 'frame_%04d.png');
      execSync(
        `ffmpeg -y -framerate ${fps} -i "${inputPattern}" -vf "scale=${width}:-1:flags=lanczos,palettegen=max_colors=192:stats_mode=diff" "${palettePath}"`,
        { stdio: 'pipe' }
      );
      execSync(
        `ffmpeg -y -framerate ${fps} -i "${inputPattern}" -i "${palettePath}" -lavfi "scale=${width}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle" "${outPath}"`,
        { stdio: 'pipe' }
      );
      const sz = (fs.statSync(outPath).size / 1024).toFixed(0);
      console.log(`Built ${outName} (${frameIdx} frames, ${sz} KB)`);
    },
  };
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });

  const page = await context.newPage();

  // Force crisp dark Zen (玄墨夜练) + 仅简体 + 击键云图 ON
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem('inkkey_theme_mode_v1', 'night');
      localStorage.setItem('inkkey_script_mode_v2', 'simp');
      localStorage.setItem('inkkey_ui_script_v2', 'simp');
      localStorage.setItem('inkkey_keystroke_cloud', 'true');
      localStorage.setItem('inkkey_hide_code_hints', 'false');
    } catch {}
  });

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // =========================================================================
  // 1. STEP 1A (HERO + STEP 1): 记忆宫殿反射 (docs/dojo-reflex-demo.gif)
  // =========================================================================
  {
    await page.locator('button', { hasText: '记忆宫殿反射' }).first().click();
    await page.waitForTimeout(650);
    const rec = await makeRecorder(page, 'reflex');

    await rec.captureSpan(550, 95);

    // Type ~9 keystrokes across ~3-4 radicals (with a Tab pull-focus peek on stroke 3)
    for (let i = 0; i < 10; i++) {
      if (i === 3) {
        await page.keyboard.press('Tab');
        await rec.captureSpan(550, 95);
      }
      const k = await getNextKey(page);
      if (!k) {
        await page.waitForTimeout(150);
        continue;
      }
      await page.keyboard.press(k);
      await rec.captureSpan(i % 3 === 0 ? 480 : 320, 95);
    }
    await rec.captureSpan(400, 95);

    rec.buildGif('dojo-reflex-demo.gif', 10, 960);
  }

  // =========================================================================
  // 2. STEP 1B: 记忆宫殿巡航 — 玄墨 Q 又宫 (docs/palace-walk-demo.gif)
  // Matches user's dark Palace Cruise screenshot (image_c4cc0f5f.png)
  // =========================================================================
  {
    await page.locator('nav button', { hasText: '宫殿巡航' }).first().click();
    await page.waitForTimeout(700);
    const rec = await makeRecorder(page, 'palace_walk');

    await rec.captureSpan(600, 95);

    // Advance through 3 radicals in 基本云图
    for (let i = 0; i < 7; i++) {
      const k = await getNextKey(page);
      if (!k) break;
      await page.keyboard.press(k);
      await rec.captureSpan(360, 95);
    }
    await rec.captureSpan(400, 95);

    // Switch to 万象变根 on the unified single-row top bar
    await page.locator('header button', { hasText: '万象变根' }).first().click();
    await page.waitForTimeout(500);
    await rec.captureSpan(550, 95);

    // Advance through 2 variant Hanzi stations
    for (let i = 0; i < 5; i++) {
      const k = await getNextKey(page);
      if (!k) break;
      await page.keyboard.press(k);
      await rec.captureSpan(360, 95);
    }
    await rec.captureSpan(450, 95);

    rec.buildGif('palace-walk-demo.gif', 10, 960);
  }

  // =========================================================================
  // 3. STEP 2: 拓扑焦点肌肉 — 玄墨 + Alice 景深 (docs/muscle-trainer-core.gif)
  // Matches user's dark Topology Muscle screenshot (image_a50f95c5.png)
  // =========================================================================
  {
    await page.locator('nav button', { hasText: '焦点肌肉' }).first().click();
    await page.waitForTimeout(650);
    const rec = await makeRecorder(page, 'muscle_trainer');

    await rec.captureSpan(650, 95);

    // Strike 5 keys (~2 radicals in 收敛 · 字根→共形): primary key ignites vermilion core + Alice key, vowel sweeps full radical!
    for (let i = 0; i < 5; i++) {
      const k = await getNextKey(page);
      if (!k) break;
      await page.keyboard.press(k);
      await rec.captureSpan(i % 2 === 0 ? 520 : 480, 95);
    }
    await rec.captureSpan(420, 95);

    // Switch to 扩张 · 共形→字根 on unified top bar
    await page.locator('header button', { hasText: '扩张' }).first().click();
    await page.waitForTimeout(450);
    await rec.captureSpan(500, 95);

    // Strike 4 keys (~2 radicals in 扩张)
    for (let i = 0; i < 4; i++) {
      const k = await getNextKey(page);
      if (!k) break;
      await page.keyboard.press(k);
      await rec.captureSpan(500, 95);
    }
    await rec.captureSpan(450, 95);

    rec.buildGif('muscle-trainer-core.gif', 10, 960);
  }

  // =========================================================================
  // 4. STEP 3: 拆字训练 — 玄墨居中舞台 + 重合云图 + Alice 景深 (docs/decomposition-lab-demo.gif)
  // =========================================================================
  {
    await page.locator('nav button', { hasText: '拆字训练' }).first().click();
    await page.waitForTimeout(600);
    const rec = await makeRecorder(page, 'decomposition');

    await rec.captureSpan(600, 95);

    // Type '明' (4 keys) + '好' (4 keys) in 拆字四则 — shows coincident palace clouds + Alice hits + centered root equation
    for (let i = 0; i < 8; i++) {
      const k = await getNextKey(page);
      if (!k) {
        await page.waitForTimeout(250);
        continue;
      }
      await page.keyboard.press(k);
      await rec.captureSpan(i === 3 || i === 7 ? 620 : 380, 95);
    }

    // Switch to 通理自测 — show blind center stage, press Tab to reveal color-split, then type
    await page.locator('header button', { hasText: '通理自测' }).first().click();
    await page.waitForTimeout(400);
    await rec.captureSpan(450, 95);
    await page.keyboard.press('Tab');
    await rec.captureSpan(650, 95);

    for (let i = 0; i < 4; i++) {
      const k = await getNextKey(page);
      if (!k) break;
      await page.keyboard.press(k);
      await rec.captureSpan(360, 95);
    }
    await rec.captureSpan(480, 95);

    rec.buildGif('decomposition-lab-demo.gif', 10, 960);
  }

  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
