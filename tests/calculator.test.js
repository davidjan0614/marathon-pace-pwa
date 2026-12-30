'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const calc = require('../calculator.js');

test('驗收 1：1K / 6 分鐘 → 6:00/km、10 km/h', () => {
  const res = calc.calculateFromFinishTime('1', '0', '6', '0');
  assert.equal(res.ok, true);
  assert.equal(res.paceDisplay, '6:00/km');
  assert.equal(res.speedDisplay, '10 km/h');
  assert.equal(res.timeFormatted, '6:00');
});

test('驗收 2：5K / 25 分鐘 → 5:00/km、12 km/h', () => {
  const res = calc.calculateFromFinishTime('5', '0', '25', '0');
  assert.equal(res.ok, true);
  assert.equal(res.paceDisplay, '5:00/km');
  assert.equal(res.speedDisplay, '12 km/h');
  assert.equal(res.timeFormatted, '25:00');
});

test('驗收 3：全馬 (42.195K) / 4 小時 → 5:41/km、10.55 km/h', () => {
  const res = calc.calculateFromFinishTime('42.195', '4', '0', '0');
  assert.equal(res.ok, true);
  assert.equal(res.paceDisplay, '5:41/km');
  assert.equal(res.speedDisplay, '10.55 km/h');
  assert.equal(res.timeFormatted, '4:00:00');
  assert.equal(res.distanceLabel, '全馬 42.195 km');
});

test('驗收 4：0 公里 → 明確錯誤訊息', () => {
  const r1 = calc.calculateFromFinishTime('0', '0', '25', '0');
  assert.equal(r1.ok, false);
  assert.match(r1.error, /大於 0/);

  const r2 = calc.calculateFromTargetPace(0, 5, 30);
  assert.equal(r2.ok, false);
  assert.match(r2.error, /大於 0/);
});

test('驗收 5：10K / 5:30 配速 → 55 分鐘', () => {
  const res = calc.calculateFromTargetPace('10', '5', '30');
  assert.equal(res.ok, true);
  assert.equal(res.timeFormatted, '55:00');
  assert.equal(res.timeZh, '55 分鐘');
  assert.equal(res.paceDisplay, '5:30/km');
  assert.equal(res.speedDisplay, '10.91 km/h');
});

test('半馬 (21.0975K) 反算與正算一致性', () => {
  const res = calc.calculateFromTargetPace('21.0975', '5', '0');
  assert.equal(res.ok, true);
  assert.equal(res.distanceLabel, '半馬 21.0975 km');
  assert.equal(res.speedDisplay, '12 km/h');
  assert.equal(res.timeFormatted, '1:45:29');

  const finishSplit = res.splits[res.splits.length - 1];
  assert.equal(finishSplit.isFinish, true);
  assert.equal(finishSplit.km, 21.0975);
});

test('邊界與錯誤處理：負數、空白距離、配速秒數 >= 60、總時間為 0', () => {
  assert.equal(calc.calculateFromFinishTime('', '1', '0', '0').ok, false);
  assert.equal(calc.calculateFromFinishTime('-5', '0', '25', '0').ok, false);
  assert.equal(calc.calculateFromFinishTime('5', '0', '0', '0').ok, false);
  assert.equal(calc.calculateFromFinishTime('5', '0', '-10', '0').ok, false);
  assert.equal(calc.calculateFromTargetPace('10', '5', '60').ok, false);
  assert.equal(calc.calculateFromTargetPace('10', '0', '0').ok, false);
  assert.equal(calc.calculateFromTargetPace('10', '-5', '0').ok, false);
  assert.equal(calc.formatPace(359.8), '6:00');
});

test('PWA 靜態檢查：manifest 相對路徑與圖示尺寸正確', () => {
  const root = path.resolve(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.length >= 2);

  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('./'), `Icon path must be relative: ${icon.src}`);
    const iconPath = path.join(root, icon.src);
    assert.ok(fs.existsSync(iconPath), `Missing icon file: ${icon.src}`);

    const buf = fs.readFileSync(iconPath);
    // Verify PNG signature and IHDR width/height
    assert.deepEqual(Array.from(buf.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(`${width}x${height}`, icon.sizes, `Icon dimension mismatch for ${icon.src}`);
  }

  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(indexHtml, /https?:\/\//i, 'index.html must not contain external URLs');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.doesNotMatch(css, /https?:\/\//i, 'styles.css must not contain external URLs');
  const appJs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.doesNotMatch(appJs, /https?:\/\//i, 'app.js must not contain external URLs');
  const swJs = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.doesNotMatch(swJs, /https?:\/\//i, 'sw.js must not contain external URLs');
});
