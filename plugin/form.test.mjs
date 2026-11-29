import assert from 'node:assert/strict';
import test from 'node:test';
import {buttonPressHandler, focusNextInput} from './form.mjs';

test('submit buttons call onClick first and respect cancellation', () => {
  const calls = [];
  const click = () => calls.push('click');
  const submit = () => calls.push('submit');
  const event = {preventDefault() { this.defaultPrevented = true; }};
  buttonPressHandler('submit', click, submit)(event);
  buttonPressHandler('button', click, submit)(event);
  buttonPressHandler('submit', click)(event);
  buttonPressHandler('submit', e => e.preventDefault(), submit)(event);
  assert.deepEqual(calls, ['click', 'submit', 'click', 'click']);
});

test('Next uses native screen positions among editable fields after reordering', async () => {
  let focused;
  const inputs = Array.from({length: 4}, (_, index) => ({
    index,
    measureInWindow(done) { done(0, index * 30); },
    isFocused() { return true; },
    focus() { focused = index; },
    blur() { focused = null; },
  }));
  // Field 1 is disabled. Field 2 was mounted after field 3.
  const fields = new Set([inputs[0], inputs[3], inputs[2]]);
  await focusNextInput(inputs[0], fields);
  assert.equal(focused, 2);
  await focusNextInput(inputs[2], fields);
  assert.equal(focused, 3);
  await focusNextInput(inputs[3], fields);
  assert.equal(focused, null);
});
