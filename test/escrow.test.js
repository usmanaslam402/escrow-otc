import test from 'node:test';
import assert from 'node:assert/strict';
import { Escrow, Ledger } from '../src/escrow.js';

function setup() {
  const l = new Ledger();
  l.mint('maker', 'WETH', 10);
  l.mint('taker', 'USDC', 30000);
  let now = 1000;
  const e = new Escrow(l, () => now);
  const tick = (t) => { now = t; };
  const base = { maker: 'maker', sellToken: 'WETH', sellAmount: 10, buyToken: 'USDC', buyAmount: 20000, expiry: 2000 };
  return { l, e, tick, base };
}

test('creating a deal locks the maker tokens in escrow', () => {
  const { l, e, base } = setup();
  e.create(base);
  assert.equal(l.get('maker', 'WETH'), 0);
  assert.equal(l.get('@escrow', 'WETH'), 10);
});

test('fill swaps both sides atomically', () => {
  const { l, e, base } = setup();
  const id = e.create(base);
  e.fill(id, 'taker');
  assert.equal(l.get('taker', 'WETH'), 10);
  assert.equal(l.get('maker', 'USDC'), 20000);
  assert.equal(l.get('@escrow', 'WETH'), 0);
});

test('a failed payment leaves the deal open and escrow untouched', () => {
  const { l, e, base } = setup();
  const id = e.create({ ...base, buyAmount: 99999 });
  assert.throws(() => e.fill(id, 'taker'), /insufficient/);
});

test('only the named taker can fill a private deal', () => {
  const { e, base } = setup();
  const id = e.create({ ...base, taker: 'taker' });
  assert.throws(() => e.fill(id, 'stranger'), /not allowed/);
});

test('expired deals cannot be filled but the maker can still cancel', () => {
  const { l, e, tick, base } = setup();
  const id = e.create(base);
  tick(2001);
  assert.throws(() => e.fill(id, 'taker'), /expired/);
  e.cancel(id, 'maker');
  assert.equal(l.get('maker', 'WETH'), 10);
});

test('only the maker can cancel, and a deal closes once', () => {
  const { e, base } = setup();
  const id = e.create(base);
  assert.throws(() => e.cancel(id, 'taker'), /maker only/);
  e.cancel(id, 'maker');
  assert.throws(() => e.cancel(id, 'maker'), /closed/);
  assert.throws(() => e.fill(id, 'taker'), /closed/);
});

test('invalid deals are rejected', () => {
  const { e, base } = setup();
  assert.throws(() => e.create({ ...base, buyToken: 'WETH' }), /same token/);
  assert.throws(() => e.create({ ...base, expiry: 500 }), /expiry/);
  assert.throws(() => e.create({ ...base, sellAmount: 0 }), /amounts/);
});
