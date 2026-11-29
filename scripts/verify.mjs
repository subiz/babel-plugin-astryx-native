import {spawn, execFileSync} from 'node:child_process';
import {createServer} from 'node:net';
import {randomBytes} from 'node:crypto';
import {mkdir, writeFile, readFile, open} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {PNG} from 'pngjs';
import {chromium} from 'playwright';
import {buildWeb, serveWeb} from './web.mjs';
import {dismissExpoIntro, ensureExpoGo} from './android-expo.mjs';

const out = 'artifacts/gallery';
await mkdir(out, {recursive: true});
const marker = randomBytes(3).toString('hex');
const cmd = (name, args) => execFileSync(name, args, {encoding: 'utf8', timeout: 180000}).trim();
const adb = (...args) => cmd('adb', args);
const simctl = (...args) => cmd('xcrun', ['simctl', ...args]);

async function waitFor(description, get, timeout = 120000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const result = await get();
    if (result) return result;
    await sleep(1000);
  }
  throw Error('Timed out: ' + description);
}

async function android() {
  const avds = cmd('emulator', ['-list-avds']).split(/\r?\n/).filter(Boolean);
  const avd = process.env.ANDROID_AVD ?? avds[0];
  if (!avd) throw Error('Create an Android Virtual Device first.');
  function running() {
    const serials = [...adb('devices').matchAll(/^(emulator-\d+)\s+device$/gm)].map(match => match[1]);
    return serials.find(serial => adb('-s', serial, 'emu', 'avd', 'name').split(/\r?\n/)[0] === avd);
  }
  if (!running()) {
    const child = spawn('emulator', ['-avd', avd, '-no-snapshot-save', '-no-boot-anim'], {detached: true, stdio: 'ignore'});
    child.unref();
  }
  const serial = await waitFor(avd, running);
  const run = (...args) => adb('-s', serial, ...args);
  await waitFor('Android boot', () => run('shell', 'getprop', 'sys.boot_completed') === '1');
  ensureExpoGo(run, process.env.EXPO_GO_APK);
  run('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP');
  run('shell', 'wm', 'dismiss-keyguard');
  return {
    name: 'android', device: avd,
    launch(port) {
      run('reverse', 'tcp:' + port, 'tcp:' + port);
      run('shell', 'am', 'start', '-S', '-W', '-a', 'android.intent.action.VIEW', '-d', 'exp://127.0.0.1:' + port, '-p', 'host.exp.exponent');
    },
    capture() { return execFileSync('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], {maxBuffer: 32 * 1024 * 1024}); },
    dismissIntro() { dismissExpoIntro(run); },
    cleanup(port) { run('reverse', '--remove', 'tcp:' + port); },
  };
}

async function ios() {
  const phones = Object.values(JSON.parse(simctl('list', 'devices', 'available', '-j')).devices)
    .flat().filter(device => device.name.startsWith('iPhone'));
  const phone = process.env.IOS_UDID ? phones.find(device => device.udid === process.env.IOS_UDID)
    : phones.find(device => device.state === 'Booted') ?? phones[0];
  if (!phone) throw Error('No matching iPhone Simulator installed.');
  if (phone.state !== 'Booted') simctl('boot', phone.udid);
  simctl('bootstatus', phone.udid, '-b');
  if (!simctl('listapps', phone.udid).includes('"host.exp.Exponent"')) {
    if (!process.env.EXPO_GO_APP) throw Error('Install Expo Go SDK 58 or set EXPO_GO_APP to its simulator .app.');
    simctl('install', phone.udid, process.env.EXPO_GO_APP);
  }
  return {
    name: 'ios', device: phone.name,
    launch(port) { simctl('openurl', phone.udid, 'exp://127.0.0.1:' + port); },
    async capture() {
      const file = out + '/ios-screen.png';
      simctl('io', phone.udid, 'screenshot', file);
      return readFile(file);
    },
  };
}

// Two bands outside the gallery identify its allocated frame in the real device screenshot.
// The upper 160-point ruler also measures DPR without assuming an iPhone model or Android density.
function frame(png) {
  const rgb = (x, y) => png.data.readUIntBE((png.width * y + x) * 4, 3);
  const startColor = parseInt(marker, 16);
  let start = -1, bottom = -1, ruler = 0;
  for (let y = 0; y < png.height; y++) {
    if (rgb(8, y) === startColor) {
      start = y + 1;
      let rowWidth = 0;
      while (rowWidth < png.width && rgb(rowWidth, y) === startColor) rowWidth++;
      ruler = Math.max(ruler, rowWidth);
    } else if (start > 0 && rgb(8, y) === 0xe724b4) { bottom = y; break; }
  }
  if (!ruler || bottom <= start) return;
  const crop = new PNG({width: png.width, height: bottom - start});
  PNG.bitblt(png, crop, 0, start, crop.width, crop.height, 0, 0);
  return {crop, dpr: ruler / 160};
}

async function compare(target, browser, port, webURL) {
  target.launch(port);
  const result = await waitFor(target.name + ' gallery with loaded fonts', async () => {
    const bytes = await target.capture();
    await writeFile(out + '/' + target.name + '-screen.png', bytes);
    const result = frame(PNG.sync.read(bytes));
    if (!result) target.dismissIntro?.();
    return result;
  });
  const {crop, dpr} = result;
  const prefix = out + '/' + target.name;
  await writeFile(prefix + '.png', PNG.sync.write(crop));
  if (dpr < 1 || dpr > 6) throw Error('Invalid density from the capture ruler: ' + dpr);
  const width = crop.width / dpr;
  const page = await browser.newPage({viewport: {width: Math.ceil(width), height: 900}, deviceScaleFactor: dpr,
    hasTouch: true, isMobile: true, locale: 'en', colorScheme: 'light', reducedMotion: 'reduce'});
  try {
    await page.goto(webURL + '/?demo=gallery');
    await page.getByRole('button', {name: 'Add item', exact: true}).waitFor();
    if (await page.getByRole('button').count() !== 8) throw Error('Expected eight web buttons.');
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (const animation of document.getAnimations()) {animation.pause(); animation.currentTime = 0;}
    });
    const gallery = page.locator('#root');
    // Android may expose a fractional logical width, e.g. 1080 / 2.625.
    await gallery.evaluate((node, width) => {node.style.width = width + 'px';}, width);
    const bounds = await gallery.boundingBox();
    const full = PNG.sync.read(await page.screenshot({fullPage: true}));
    const web = new PNG({width: Math.round(bounds.width * dpr), height: Math.round(bounds.height * dpr)});
    PNG.bitblt(full, web, 0, 0, web.width, web.height, 0, 0);
    await writeFile(prefix + '-web.png', PNG.sync.write(web));
    const diff = new PNG({width: Math.max(web.width, crop.width), height: Math.max(web.height, crop.height)});
    let changed = 0;
    for (let y = 0; y < diff.height; y++) {
      for (let x = 0; x < diff.width; x++) {
        const a = (y * crop.width + x) * 4, b = (y * web.width + x) * 4;
        const inside = y < crop.height && y < web.height && x < crop.width && x < web.width;
        const equal = inside && crop.data.readUInt32BE(a) === web.data.readUInt32BE(b);
        if (!equal) changed++;
        diff.data.writeUInt32BE(equal ? 0xffffffff : 0xcf1144ff, (y * diff.width + x) * 4);
      }
    }
    await writeFile(prefix + '-diff.png', PNG.sync.write(diff));
    return {platform: target.name, device: target.device, viewport: width, dpr,
      native: [crop.width, crop.height], web: [web.width, web.height], differentPixels: changed,
      percent: +(100 * changed / (diff.width * diff.height)).toFixed(3), exact: changed === 0};
  } finally { await page.close(); }
}

async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

await buildWeb();
const web = await serveWeb();
const port = await freePort();
const log = await open(out + '/metro.log', 'w');
const metro = spawn(process.execPath, ['node_modules/expo/bin/cli', 'start', '--go', '--localhost',
  '--port', String(port)], {env: {...process.env, CI: '1',
  EXPO_PUBLIC_GALLERY_CAPTURE: '#' + marker, EXPO_NO_TELEMETRY: '1'}, stdio: ['ignore', log.fd, log.fd]});
let browser;
const results = [];
try {
  await waitFor('Metro server', async () => {
    if (metro.exitCode !== null) throw Error('Metro failed. See ' + out + '/metro.log');
    try {return (await (await fetch('http://127.0.0.1:' + port + '/status')).text()).includes('packager-status:running');}
    catch {return false;}
  });
  browser = await chromium.launch();
  for (const prepare of [ios, android]) {
    let target;
    try {
      target = await prepare();
      results.push(await compare(target, browser, port, 'http://127.0.0.1:' + web.address().port));
    } catch (error) {
      results.push({platform: prepare.name, error: error.message});
    } finally {target?.cleanup?.(port);}
  }
  console.table(results);
  await writeFile(out + '/report.json', JSON.stringify(results, null, 2) + '\n');
  if (results.some(result => !result.exact)) process.exitCode = 1;
} finally {
  metro.kill();
  await log.close();
  await browser?.close();
  web.close();
}
