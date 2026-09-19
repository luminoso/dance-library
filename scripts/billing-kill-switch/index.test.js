const test = require('node:test');
const assert = require('node:assert');

const { shouldDisable } = require('./index');

test('over budget disables', () => {
  assert.equal(shouldDisable({ costAmount: 5.01, budgetAmount: 5 }), true);
});

test('equal to budget does not disable', () => {
  assert.equal(shouldDisable({ costAmount: 5, budgetAmount: 5 }), false);
});

test('under budget does not disable', () => {
  assert.equal(shouldDisable({ costAmount: 0.01, budgetAmount: 5 }), false);
});

test('missing fields do not disable', () => {
  assert.equal(shouldDisable({}), false);
  assert.equal(shouldDisable({ costAmount: 9 }), false);
  assert.equal(shouldDisable({ budgetAmount: 5 }), false);
  assert.equal(shouldDisable(undefined), false);
});

test('strings do not disable', () => {
  assert.equal(shouldDisable({ costAmount: '9', budgetAmount: '5' }), false);
  assert.equal(shouldDisable({ costAmount: 9, budgetAmount: '5' }), false);
});
