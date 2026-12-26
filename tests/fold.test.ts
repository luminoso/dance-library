import assert from 'node:assert/strict';
import test from 'node:test';
import { fold } from '../src/lib/fold.ts';

test('folding drops case and accents', () => {
  assert.equal(fold('José Conceição'), 'jose conceicao');
  assert.equal(fold('ÁGUA'), 'agua');
});
