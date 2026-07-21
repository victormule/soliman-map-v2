import test from 'node:test';
import assert from 'node:assert/strict';
import { armUrlLabelRelease } from './url-label-gate.mjs';

class FakeTarget {
  listeners = new Map();
  addEventListener(type, fn) { this.listeners.set(type, fn); }
  removeEventListener(type, fn) { if (this.listeners.get(type) === fn) this.listeners.delete(type); }
  fire(type) { this.listeners.get(type)?.(); }
}

test('une reprise en main libère les étiquettes une seule fois', () => {
  const target = new FakeTarget();
  let releases = 0;
  armUrlLabelRelease(target, () => { releases++; }, 60000);
  target.fire('pointerdown');
  target.fire('click');
  assert.equal(releases, 1);
  assert.equal(target.listeners.size, 0);
});

test('la fin normale désarme aussi tous les écouteurs', () => {
  const target = new FakeTarget();
  let releases = 0;
  const finish = armUrlLabelRelease(target, () => { releases++; }, 60000);
  finish();
  target.fire('keydown');
  assert.equal(releases, 1);
  assert.equal(target.listeners.size, 0);
});
