import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const graphText = readFileSync(new URL('./graph.json', import.meta.url), 'utf8');
const graph = JSON.parse(graphText);
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const content = graph.nodes.filter(n => n.kind !== 'section');
const sections = graph.nodes.filter(n => n.kind === 'section');
const byId = new Map(graph.nodes.map(n => [n.id, n]));
const events = [...content, ...graph.edges];

test('couvre chaque post-it et chaque lien par un rang normalisé', () => {
  events.forEach(event => {
    assert.ok(Number.isFinite(event.intro));
    assert.ok(event.intro >= 0 && event.intro <= 1);
  });
  sections.forEach(section => assert.equal(section.intro, undefined));
  assert.equal(graph.method.params.introChronology.events, events.length);
  const ordered = events.map(event => event.intro).sort((a, b) => a - b);
  assert.equal(ordered[0], 0);
  assert.equal(ordered.at(-1), 1);
});

test('ne révèle jamais un lien avant ses deux extrémités', () => {
  graph.edges.forEach(edge => {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    assert.ok(source && target, `extrémité absente pour ${edge.source} → ${edge.target}`);
    assert.ok(edge.intro >= source.intro, `lien antérieur à ${edge.source}`);
    assert.ok(edge.intro >= target.intro, `lien antérieur à ${edge.target}`);
  });
});

test('respecte l’ordre civil public des créations de post-its', () => {
  const ordered = [...content].sort((a, b) => a.intro - b.intro);
  for (let i = 1; i < ordered.length; i++) {
    assert.ok(ordered[i - 1].date <= ordered[i].date,
      `${ordered[i - 1].date} devrait précéder ${ordered[i].date}`);
  }
});

test('ne publie ni heure complète, ni métadonnée personnelle', () => {
  assert.doesNotMatch(graphText, /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  const forbidden = new Set(['createdAt', 'modifiedAt', 'createdBy', 'modifiedBy']);
  const visit = value => {
    if (!value || typeof value !== 'object') return;
    Object.entries(value).forEach(([key, child]) => {
      assert.ok(!forbidden.has(key), `champ privé publié : ${key}`);
      visit(child);
    });
  };
  visit(graph);
});

test('maintient la construction visuelle sous trois secondes', () => {
  const block = page.match(/const intro = \{([\s\S]*?)\n\};/);
  assert.ok(block, 'configuration intro absente');
  const number = key => Number(block[1].match(new RegExp(`${key}:\\s*([0-9.]+)`))?.[1]);
  const span = number('span');
  const nodeRise = number('nodeRise');
  const edgeRise = number('edgeRise');
  assert.ok(Number.isFinite(span) && Number.isFinite(nodeRise) && Number.isFinite(edgeRise));
  assert.ok(span + Math.max(nodeRise, edgeRise) <= 3000);
});

test('conserve un module JavaScript inline syntaxiquement valide', () => {
  const source = page.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(source, 'module inline absent');
  const withoutImports = source.replace(/^import .*;\s*$/gm, '');
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  assert.doesNotThrow(() => new AsyncFunction(withoutImports));
});
