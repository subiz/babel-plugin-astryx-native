import assert from 'node:assert/strict';
import test from 'node:test';
import {cssLength} from './length.mjs';

test('radio dots use the content box and the themed border width', () => {
  const dot = 'calc((100% + 2 * var(--border-width)) * 8 / 20)';
  for (const border of [1, 2]) {
    const units = {'%': (20 - 2 * border) / 100};
    assert.equal(cssLength(dot, {'--border-width': border}, units), 8);
  }
});

test('resolves the inbox content inset and control height with the inherited theme', () => {
  const vars = {'--pad': '16px', '--alignment': '100cqi', '--size': '2rem'};
  const units = {cqi: 3.9, lh: 24, rem: 16};
  assert.equal(cssLength('max(var(--pad), calc(100cqi - var(--alignment) + var(--pad)))', vars, units), 16);
  assert.equal(cssLength('max(var(--pad), calc((100cqi - var(--alignment)) / 2 + var(--pad)))', vars, units), 16);
  assert.equal(cssLength('max(var(--size), 1lh)', vars, units), 32);
  assert.equal(cssLength('calc(-1 * var(--missing, 4px))', vars, units), -4);
  assert.equal(cssLength('var(--a, 8px)', {'--a': 'var(--b)', '--b': 'var(--a)'}, units), 8);
  assert.equal(cssLength('calc(100% + 4px)', vars, units), undefined);
});
