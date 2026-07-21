import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const htmlBytes = readFileSync(new URL('./index.html', import.meta.url));
const readme = readFileSync(new URL('./README.md', import.meta.url), 'utf8');

test('le parseur sûr et la porte de libération URL sont les seuls points d’entrée', () => {
  assert.match(html, /import \{ parseStateHash \} from '\.\/url-state\.mjs'/);
  assert.match(html, /import \{ armUrlLabelRelease \} from '\.\/url-label-gate\.mjs'/);
  assert.doesNotMatch(html, /function parseStateHash\s*\(/);
  assert.match(html, /const releaseUrlLabels = armUrlLabelRelease\(window,/);
  assert.match(html, /applyUrlState\(urlState, releaseUrlLabels\)/);
});

test('une URL de focus restaure aussi son panneau de zone', () => {
  assert.match(html,
    /if \(u\.focus[\s\S]*?setFocus\(u\.focus\.axis, u\.focus\.key\);[\s\S]*?openGroupPanel\(u\.focus\.axis, u\.focus\.key\);/);
});

test('la poignée mobile reste atteignable et le panneau passe au-dessus du bandeau', () => {
  const mobile = html.match(/@media \(orientation: portrait\) and \(max-width: 640px\)\{([\s\S]*?)\n  \}/)?.[1] || '';
  assert.match(mobile, /#detail-panel\{ width: 100vw; z-index:45; \}/);
  assert.match(mobile, /#detail-panel\.open:not\(\.folded\) #detail-fold\{ left:30px; \}/);
  assert.match(mobile, /#detail-panel\.open\.folded #detail-fold\{ left:0; \}/);
});

test('le document conserve le zoom, les dialogues et un parcours clavier du canvas', () => {
  const viewport = html.match(/<meta name="viewport" content="([^"]+)">/)?.[1] || '';
  assert.doesNotMatch(viewport, /user-scalable=no|maximum-scale=1/);
  assert.match(html, /id="modal" role="dialog" aria-modal="true"/);
  assert.match(html, /id="stats" role="dialog" aria-modal="true"/);
  assert.match(html, /const KEYBOARD_CLICK_SELECTOR/);
  assert.match(html, /renderer\.domElement\.addEventListener\('keydown'/);
  assert.match(html, /<img id="detail-image" alt=""/);
});

test('Sélection et Recherche déplient les mêmes choix que Zone', () => {
  const helper = html.match(/function makePanelNodeChoice\([\s\S]*?\n\}/)?.[0] || '';
  assert.match(helper, /y aller sur la carte/);
  assert.match(helper, /ouvrir la fiche/);
  assert.match(helper, /goToNode\(node\)/);
  assert.match(helper, /selectNode\(node\)/);

  const connections = html.match(/function renderConnections\([\s\S]*?\n\}/)?.[0] || '';
  const search = html.match(/function renderSearchPanel\([\s\S]*?\n\}/)?.[0] || '';
  assert.match(connections, /makePanelNodeChoice/);
  assert.match(connections, /detailConnectionOpenId/);
  assert.match(search, /makePanelNodeChoice/);
  assert.match(search, /searchPanelOpenId/);
});

test('un isolé reste recentrable mais ne peut pas armer un chemin', () => {
  const selection = html.match(/function selectNode\([\s\S]*?\n\}/)?.[0] || '';
  assert.match(selection, /pathBtnEl\.style\.display = connectionCount \? '' : 'none'/);
  assert.match(selection, /egoFromBtn\.style\.display = ''/);
  assert.match(html, /if \(n && \(adjacency\.get\(n\.id\) \|\| \[\]\)\.length\) armPath/);
  assert.match(html, /state\.egoMaxD === 0/);
  assert.match(html, /'nœud seul'/);
  assert.match(html, /state\.egoDepth = state\.egoMaxD === 0[\s\S]*?\? 0/);
});

test('« y aller » utilise un viseur temporaire sans recolorer le nœud', () => {
  const beacon = html.match(/function showMapBeacon\([\s\S]*?\n\}/)?.[0] || '';
  assert.match(html, /function goToNode\(n\)[\s\S]*?showMapBeacon\(n\);[\s\S]*?flyToNode\(n\)/);
  assert.match(html, /mapBeaconPoint\.project\(camera\)/);
  assert.match(html, /#map-beacon\.show/);
  assert.doesNotMatch(beacon, /colorFor\(/);
});

test('l’intro décrit et anime uniquement les objets réellement dessinés', () => {
  assert.doesNotMatch(html, /sectionFloor/);
  assert.doesNotMatch(html, /filigrane comme amers/);
  assert.doesNotMatch(readme, /18 % comme amers/);
  assert.match(readme, /ne sont pas\s+dessinées comme des nœuds/);
});

test('le document ne contient aucun octet NUL et le routeur emploie une sentinelle textuelle', () => {
  assert.equal(htmlBytes.includes(0), false);
  assert.match(html, /const ABSENT_ROUTE_NODE = '__route_absent__'/);
  assert.match(html, /source: ABSENT_ROUTE_NODE, target: ABSENT_ROUTE_NODE/);
});

test('les écouteurs permettant d’abréger l’intro sont nettoyés dans tous les cas', () => {
  assert.match(html, /let removeIntroSkipListeners = null/);
  const end = html.match(/function endIntro\(\)[\s\S]*?\n\}/)?.[0] || '';
  const start = html.match(/function startIntro\(\)[\s\S]*?\n\}/)?.[0] || '';
  assert.match(end, /removeIntroSkipListeners\(\)/);
  assert.match(end, /removeIntroSkipListeners = null/);
  assert.match(start, /removeIntroSkipListeners = \(\) =>/);
  assert.match(start, /removeEventListener\('pointerdown', skip\)/);
  assert.match(start, /removeEventListener\('keydown', skip\)/);
  assert.match(start, /removeEventListener\('wheel', skip\)/);
});
