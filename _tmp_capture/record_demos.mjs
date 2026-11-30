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
    return el ? el.getAttribute('data-next-key') || '' : '';
  });
}

async function setTheme(page, themeLabel) {
  const btn = page.locator('header button', { hasText: themeLabel }).first();
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(250);
  }
}

async function setScriptSimp(page) {
  const btn = page.locator('button', { hasText: '仅简体' }).first();
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(200);
  }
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
    async captureSpan(totalMs, intervalMs = 85) {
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
    buildGif(outName, fps = 12, width = 960) {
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

  // Mute audio & ensure clean state
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem('inkkey_script_mode', 'simp');
      localStorage.setItem('inkkey_ui_script', 'simp');
      localStorage.setItem('inkkey_keystroke_cloud', 'true');
      localStorage.setItem('inkkey_hide_code_hints', 'false');
    } catch {}
  });

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await setScriptSimp(page);

  // =========================================================================
  // 1. HERO & STEP 1A: 记忆宫殿反射 (dojo-reflex-demo.gif, dark theme)
  // =========================================================================
  {
    await setTheme(page, '玄墨');
    const rec = await makeRecorder(page, 'reflex');

    // Brief peek at homepage Step 01 entry, then click 记忆宫殿反射
    await rec.snap(5);
    await page.locator('button', { hasText: '记忆宫殿反射' }).first().click();
    await page.waitForTimeout(450);
    await rec.captureSpan(550, 90);

    // Type 4 glyphs reading exact [data-next-key]
    for (let g = 0; g < 4; g++) {
      // On 2nd glyph, briefly press Tab (拉焦) so user sees pull-focus reveal!
      if (g === 1) {
        await page.keyboard.press('Tab');
        await rec.captureSpan(600, 90);
      }
      for (let stroke = 0; stroke < 6; stroke++) {
        const k = await getNextKey(page);
        if (!k) break;
        await page.keyboard.press(k);
        await rec.captureSpan(stroke === 0 ? 420 : 280, 90);
        // Check if glyph switched or finished
        const nextK = await getNextKey(page);
        if (!nextK) break;
      }
      await rec.captureSpan(350, 90);
    }

    rec.buildGif('dojo-reflex-demo.gif', 11, 960);
  }

  // =========================================================================
  // 2. STEP 1B: 记忆宫殿巡航 (palace-walk-demo.gif, dark theme, 基本云图 -> 万象变根)
  // =========================================================================
  {
    const rec = await makeRecorder(page, 'palace_walk');
    await page.locator('nav button', { hasText: '宫殿巡航' }).first().click();
    await page.waitForTimeout(600);
    await rec.captureSpan(600, 90);

    // Type 3 radicals in 基本云图
    for (let s = 0; s < 3; s++) {
      for (let stroke = 0; stroke < 4; stroke++) {
        const k = await getNextKey(page);
        if (!k) break;
        await page.keyboard.press(k);
        await rec.captureSpan(240, 85);
      }
      await rec.captureSpan(450, 85);
    }

    // Switch to 万象变根 on the unified top bar
    await page.locator('header button', { hasText: '万象变根' }).first().click();
    await page.waitForTimeout(450);
    await rec.captureSpan(500, 85);

    // Type 2 variant Hanzi stations
    for (let s = 0; s < 2; s++) {
      for (let stroke = 0; stroke < 4; stroke++) {
        const k = await getNextKey(page);
        if (!k) break;
        await page.keyboard.press(k);
        await rec.captureSpan(260, 85);
      }
      await rec.captureSpan(480, 85);
    }

    rec.buildGif('palace-walk-demo.gif', 12, 960);
  }

  // =========================================================================
  // 3. STEP 2: 拓扑焦点肌肉 (muscle-trainer-core.gif, wash Xuan-paper theme)
  // =========================================================================
  {
    const rec = await makeRecorder(page, 'muscle_trainer');
    await page.locator('nav button', { hasText: '焦点肌肉' }).first().click();
    await page.waitForTimeout(500);
    await setTheme(page, '水墨');
    await page.waitForTimeout(350);
    await rec.captureSpan(550, 85);

    // Type 2 radicals in 收敛 · 字根→共形 (capture ignition + red spread!)
    for (let s = 0; s < 2; s++) {
      for (let stroke = 0; stroke < 4; stroke++) {
        const k = await getNextKey(page);
        if (!k) break;
        await page.keyboard.press(k);
        await rec.captureSpan(stroke === 0 ? 480 : 320, 85);
      }
      await rec.captureSpan(450, 85);
    }

    // Switch to 扩张 · 共形→字根
    await page.locator('header button', { hasText: '扩张' }).first().click();
    await page.waitForTimeout(350);
    await rec.captureSpan(450, 85);

    // Type 2 radicals in 扩张 mode
    for (let s = 0; s < 2; s++) {
      for (let stroke = 0; stroke < 4; stroke++) {
        const k = await getNextKey(page);
        if (!k) break;
        await page.keyboard.press(k);
        await rec.captureSpan(stroke === 0 ? 480 : 320, 85);
      }
      await rec.captureSpan(450, 85);
    }

    rec.buildGif('muscle-trainer-core.gif', 12, 960);
  }

  // =========================================================================
  // 4. STEP 3: 拆字训练 (decomposition-lab-demo.gif, dark theme, dead-center + cloud)
  // =========================================================================
  {
    const rec = await makeRecorder(page, 'decomposition');
    await page.locator('nav button', { hasText: '拆字训练' }).first().click();
    await page.waitForTimeout(450);
    await setTheme(page, '玄墨');
    await page.waitForTimeout(350);
    await rec.captureSpan(600, 85);

    // Type '明' and '好' in 拆字四则 (shows color-split glyph + coincident palace cloud + Alice hits)
    for (let c = 0; c < 2; c++) {
      for (let stroke = 0; stroke < 5; stroke++) {
        const k = await getNextKey(page);
        if (!k) break;
        await page.keyboard.press(k);
        await rec.captureSpan(320, 85);
      }
      await rec.captureSpan(550, 85);
    }

    // Switch to 通理自测 and press Tab to flash color-split reveal, then type
    await page.locator('header button', { hasText: '通理自测' }).first().click();
    await page.waitForTimeout(350);
    await rec.captureSpan(450, 85);
    await page.keyboard.press('Tab');
    await rec.captureSpan(650, 85);

    for (let stroke = 0; stroke < 5; stroke++) {
      const k = await getNextKey(page);
      if (!k) break;
      await page.keyboard.press(k);
      await rec.captureSpan(300, 85);
    }
    await rec.captureSpan(500, 85);

    rec.buildGif('decomposition-lab-demo.gif', 12, 960);
  }

  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
