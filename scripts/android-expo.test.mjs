import assert from 'node:assert/strict';
import test from 'node:test';
import {dismissExpoIntro, ensureExpoGo} from './android-expo.mjs';

test('the verifier dismisses only the Expo Go first-launch introduction', () => {
  const back = [];
  const inspect = xml => dismissExpoIntro((...args) => {
    if (args[0] === 'exec-out') return xml;
    back.push(args);
  });
  inspect('<node package="host.exp.exponent" text="Continue"/>');
  inspect('<node package="another.app" text="This is the developer menu."/>');
  assert.equal(back.length, 0);
  inspect('<node package="host.exp.exponent" text="This is the developer menu. It gives you access to useful tools."/>');
  assert.deepEqual(back, [['shell', 'input', 'keyevent', 'KEYCODE_BACK']]);
});

test('Expo Go setup handles installed, absent, and disconnected devices', () => {
  const calls = [];
  function runner(packages) {
    return (...args) => {
      if (args[0] === 'install') calls.push(args);
      else {
        assert.deepEqual(args, ['shell', 'pm', 'list', 'packages', 'host.exp.exponent']);
        return packages;
      }
    };
  }
  ensureExpoGo(runner('package:host.exp.exponent'), 'expo.apk');
  assert.deepEqual(calls, []);
  ensureExpoGo(runner('package:host.exp.exponent.other'), 'expo.apk');
  ensureExpoGo(runner(''), 'expo.apk');
  assert.deepEqual(calls, [['install', 'expo.apk'], ['install', 'expo.apk']]);
  assert.throws(() => ensureExpoGo(runner('')), /EXPO_GO_APK/);
  assert.throws(() => ensureExpoGo(() => { throw Error('device offline'); }, 'expo.apk'), /device offline/);
});
