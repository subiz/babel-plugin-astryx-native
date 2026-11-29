export function ensureExpoGo(run, apk) {
  const name = 'host.exp.exponent';
  const packages = run('shell', 'pm', 'list', 'packages', name);
  if (packages.split(/\r?\n/).includes('package:' + name)) return;
  if (!apk) throw Error('Install Expo Go SDK 58 or set EXPO_GO_APK to its APK.');
  run('install', apk);
}

export function dismissExpoIntro(run) {
  const tree = run('exec-out', 'uiautomator', 'dump', '/dev/tty');
  if (tree.includes('package="host.exp.exponent"') && tree.includes('text="This is the developer menu.')) {
    run('shell', 'input', 'keyevent', 'KEYCODE_BACK');
  }
}
