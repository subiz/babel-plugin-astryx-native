import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir, writeFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';

// Run with the default source demo open in Expo Go on an Android emulator.
const adb = (...args) => execFileSync('adb', args, {timeout: 30000, maxBuffer: 8 * 1024 * 1024});
const out = 'artifacts/switch';
await mkdir(out, {recursive: true});
function readUI() {
  const xml = adb('exec-out', 'uiautomator', 'dump', '/dev/tty').toString();
  return [...xml.matchAll(/<node\b[^>]*>/g)].map(([node]) =>
    Object.fromEntries([...node.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value])));
}
let nodes = readUI();
function control(label) {
  const node = nodes.find(node => node.class === 'android.widget.Switch' && node['content-desc'] === label);
  assert.ok(node, `Missing native Switch: ${label}`);
  const [left, top, right, bottom] = node.bounds.match(/\d+/g).map(Number);
  return {...node, left, top, right, bottom, x: (left + right) / 2, y: (top + bottom) / 2};
}
const tap = (x, y) => adb('shell', 'input', 'tap', String(Math.round(x)), String(Math.round(y)));
const capture = name => writeFile(`${out}/android-${name}.png`, adb('exec-out', 'screencap', '-p'));
function checked(label, value) {
  nodes = readUI();
  assert.equal(control(label).checked, String(value), label);
}
const passed = [];
assert.equal(nodes.filter(node => node.class === 'android.widget.Switch').length, 6);
await capture('initial');
let toggle = control('Notifications');
assert.equal(toggle.checked, 'false', 'Reload the source demo before running this test.');
tap(toggle.x, toggle.y);
checked('Notifications', true);
assert.ok(!nodes.some(node => node.text === 'Enable updates to continue.'));
passed.push('Native tap updates controlled state and clears validation');

// The label and description occupy the right-hand side of the source row.
// Derive coordinates from the native control frame so display density can vary.
toggle = control('Notifications');
const labelX = toggle.right + (toggle.right - toggle.left);
tap(labelX, toggle.y - (toggle.bottom - toggle.top) / 5);
checked('Notifications', false);
tap(labelX, toggle.y + (toggle.bottom - toggle.top) / 4);
checked('Notifications', true);
passed.push('Label and description taps forward exactly one change');

toggle = control('Notifications');
adb('shell', 'input', 'swipe', String(toggle.right - 25), String(Math.round(toggle.y)),
  String(toggle.left + 10), String(Math.round(toggle.y)), '400');
checked('Notifications', false);
passed.push('Native drag turns the switch off');

toggle = control('Managed setting');
assert.equal(toggle.enabled, 'false');
assert.equal(toggle.checked, 'true');
tap(toggle.x, toggle.y);
tap(toggle.right + (toggle.right - toggle.left), toggle.y - (toggle.bottom - toggle.top) / 5);
checked('Managed setting', true);
passed.push('Disabled switch and label cannot change the value');

toggle = control('Compact layout');
tap(toggle.x, toggle.y);
checked('Compact layout', false);
assert.equal(control('Hidden label setting').checked, 'false');
toggle = control('Hidden label setting');
tap(toggle.x, toggle.y);
checked('Hidden label setting', true);
assert.equal(control('Compact layout').checked, 'true');
passed.push('Small/start/spread and hidden-label switches update together');

toggle = control('Save preference');
assert.equal(toggle.checked, 'false');
tap(toggle.x, toggle.y);
await sleep(250); // Allow the first native indicator frame while the action is pending.
await capture('saving');
tap(toggle.x, toggle.y);
checked('Save preference', true);
assert.equal(control('Save preference').enabled, 'true');
passed.push('Async change commits and ignores a second tap while busy');

assert.ok(!nodes.some(node => node.class === 'android.view.ViewGroup' &&
  ['Notifications', 'Managed setting', 'Compact layout'].includes(node['content-desc']) && node.focusable === 'true'));
passed.push('Visible labels do not duplicate the native accessibility control');
await capture('verified');
await writeFile(`${out}/android-report.json`, JSON.stringify({passed}, null, 2) + '\n');
for (const result of passed) console.log('PASS ' + result);
