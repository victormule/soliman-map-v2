import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStateHash } from './url-state.mjs';

test('parse un état profond complet sans perdre ses valeurs', () => {
  const state = parseStateHash(
    '#m=constellation&co=orbit&tr=circuit&hide.section=a,b&focus=section:b_cas&q=corps%20humain&qp=1&ego=42:2&path=42:7,8',
    () => assert.fail('aucun avertissement attendu'),
  );
  assert.deepEqual(state, {
    m: 'constellation', co: 'orbit', tr: 'circuit',
    hide: { section: ['a', 'b'] },
    focus: { axis: 'section', key: 'b_cas' },
    q: 'corps humain', searchPinned: true,
    ego: { id: '42', depth: 2 },
    path: [{ origin: '42', targets: ['7', '8'] }],
  });
});

test('une séquence percent malformée est ignorée sans exception', () => {
  const warnings = [];
  assert.doesNotThrow(() => parseStateHash('#q=%E0%A4%A', m => warnings.push(m)));
  assert.equal(parseStateHash('#q=%E0%A4%A', m => warnings.push(m)), null);
  assert.ok(warnings.length >= 1);
});

test('un champ malformé ne détruit pas les autres champs valides', () => {
  const state = parseStateHash('#q=%E0%A4%A&m=constellation&ego=42:3', () => {});
  assert.deepEqual(state, { m: 'constellation', ego: { id: '42', depth: 3 } });
});

test('les segments de chemin malformés sont écartés individuellement', () => {
  const state = parseStateHash('#path=%E0%A4%A:2;1:3,%E0%A4%A,4', () => {});
  assert.deepEqual(state, { path: [{ origin: '1', targets: ['3', '4'] }] });
});
