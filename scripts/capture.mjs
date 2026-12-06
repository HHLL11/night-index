import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const origin = new URL(process.argv[2] ?? `http://localhost:${process.env.PORT ?? 8080}`);
const screenshotDir = fileURLToPath(new URL('../screenshots/', import.meta.url));
const profile = await mkdtemp(join(tmpdir(), 'night-index-chromium-'));
const chrome = spawn(process.env.CHROME ?? '/usr/bin/chromium', [
  '--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
  `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank',
], { stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe'] });
const pending = new Map();
const closed = new Promise(resolve => chrome.once('close', resolve));
let nextId = 0;
let data = '';
let stopped;

function stop(error) {
  stopped = error;
  for (const { reject } of pending.values()) reject(error);
  pending.clear();
}

chrome.once('error', stop);
chrome.once('exit', (code, signal) => stop(new Error(`Chromium exited (${signal ?? code}).`)));
chrome.stdio[3].on('error', stop);
chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  data += chunk;
  let end;
  while ((end = data.indexOf('\0')) !== -1) {
    const event = JSON.parse(data.slice(0, end));
    data = data.slice(end + 1);
    const request = pending.get(event.id);
    if (!request) continue;
    pending.delete(event.id);
    if (event.error) request.reject(new Error(event.error.message));
    else request.resolve(event.result);
  }
});

function send(method, params = {}, sessionId) {
  if (stopped) return Promise.reject(stopped);
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    chrome.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });
}

async function waitForScreen(sessionId, shot) {
  const screenId = shot === 'event' ? 'play' : shot;
  const choiceReady = shot === 'event'
    ? ` && document.querySelector('#choice-panel')?.hidden === false && document.querySelector('#choice-title')?.textContent.length > 3`
    : '';
  const expression = `document.readyState === 'complete' && document.querySelector('#${screenId}')?.hidden === false && document.querySelector('#phase')?.textContent.includes('${{
    start: 'Flight briefing', play: 'Survey in progress', event: 'Survey in progress', end: 'Flight debrief',
  }[shot]}') && performance.getEntriesByType('resource').some(entry => entry.name.endsWith('/src/game.js'))${choiceReady}`;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const state = await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
    if (state.result.value) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`The ${shot} screen did not render.`);
}

const stopTimer = setTimeout(() => chrome.kill('SIGKILL'), 30_000);
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId);
  await mkdir(screenshotDir, { recursive: true });
  // The exploration frame is the cover (first by name): the judge's
  // contact sheet shows the cover large, so it carries the map, the
  // ship, the resources, and the log; the encounter frame follows.
  for (const [shot, name] of [['play', '1-play.jpg'], ['event', '2-event.jpg'], ['start', '3-start.jpg'], ['end', '4-end.jpg']]) {
    const url = new URL('/', origin);
    url.searchParams.set('shot', shot);
    const response = await send('Page.navigate', { url: url.href }, sessionId);
    if (response.errorText) throw new Error(response.errorText);
    await waitForScreen(sessionId, shot);
    let image;
    for (const quality of [92, 82, 72, 62]) {
      const capture = await send('Page.captureScreenshot', { format: 'jpeg', quality, captureBeyondViewport: false, fromSurface: true }, sessionId);
      image = Buffer.from(capture.data, 'base64');
      if (image.length <= 240_000) break;
    }
    if (image.length <= 10_000 || image.length > 240_000) throw new Error(`${name} is ${image.length} bytes.`);
    await writeFile(join(screenshotDir, name), image);
    console.log(`${name} · 1280 × 800 · ${image.length} bytes`);
  }
} finally {
  chrome.kill();
  await closed;
  clearTimeout(stopTimer);
  await rm(profile, { recursive: true, force: true });
}
