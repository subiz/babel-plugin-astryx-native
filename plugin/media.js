import {AppState, Dimensions} from 'react-native';

export function matchesNativeMedia(query) {
  return query.split(',').some(part => {
    const tests = [...part.matchAll(/\(([^)]+)\)/g)].map(match => match[1].trim());
    return tests.length > 0 && tests.every(test => {
      if (/^(?:any-)?pointer:\s*coarse$|^(?:any-)?hover:\s*none$/.test(test)) return true;
      const screen = Dimensions.get('window');
      const range = /^(width|height)\s*(<=|>=|<|>)\s*([\d.]+)px$/.exec(test);
      if (range) {
        const [, axis, op, value] = range;
        if (op === '<') return screen[axis] < Number(value);
        if (op === '>') return screen[axis] > Number(value);
        if (op === '<=') return screen[axis] <= Number(value);
        return screen[axis] >= Number(value);
      }
      const limit = /^(min|max)-(width|height):\s*([\d.]+)px$/.exec(test);
      return !!limit && (limit[1] === 'min' ? screen[limit[2]] >= +limit[3] : screen[limit[2]] <= +limit[3]);
    });
  });
}

function matchMedia(media) {
  const subscriptions = new Map();
  return {media, get matches() { return matchesNativeMedia(media); },
    addEventListener(type, listener) {
      if (type !== 'change' || subscriptions.has(listener)) return;
      let previous = matchesNativeMedia(media);
      subscriptions.set(listener, Dimensions.addEventListener('change', () => {
        const matches = matchesNativeMedia(media);
        if (matches === previous) return;
        previous = matches;
        listener({type, media, matches});
      }));
    },
    removeEventListener(type, listener) {
      if (type !== 'change') return;
      subscriptions.get(listener)?.remove();
      subscriptions.delete(listener);
    },
  };
}

// Window-wide subscriptions have native equivalents for app focus and resize.
// Presses and keyboard input belong to individual native controls.
const subscriptions = new Map();
function addEventListener(type, listener) {
  if (!['resize', 'focus', 'blur'].includes(type)) return;
  if (!subscriptions.has(type)) subscriptions.set(type, new Map());
  const listeners = subscriptions.get(type);
  if (listeners.has(listener)) return;
  const subscription = type === 'resize'
    ? Dimensions.addEventListener('change', () => listener({type}))
    : AppState.addEventListener('change', state => {
        if ((state === 'active') === (type === 'focus')) listener({type});
      });
  listeners.set(listener, subscription);
}
function removeEventListener(type, listener) {
  const listeners = subscriptions.get(type);
  listeners?.get(listener)?.remove();
  listeners?.delete(listener);
}

export const nativeWindow = Object.create(globalThis, {
  addEventListener: {value: addEventListener},
  removeEventListener: {value: removeEventListener},
  matchMedia: {value: matchMedia},
  innerWidth: {get: () => Dimensions.get('window').width},
  innerHeight: {get: () => Dimensions.get('window').height},
});
