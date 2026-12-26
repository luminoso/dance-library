import assert from 'node:assert/strict';
import test from 'node:test';
import enUS from '../i18n/locales/en-US.json';
import ptPT from '../i18n/locales/pt-PT.json';

const keys = (node: object, prefix = ''): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    value && typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`]
  );

test('both locales have the same keys', () => {
  assert.deepEqual(keys(ptPT).sort(), keys(enUS).sort());
});
