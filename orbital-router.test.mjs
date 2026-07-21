import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORBIT, makeOrbitRoute, relaxOrbitRoutes, orbitPoint } from './orbital-router.mjs';

const graph=JSON.parse(readFileSync(new URL('./graph.json',import.meta.url),'utf8'));
const positions=new Map(graph.nodes.map(n=>[n.id,n.pos.constellation]));
const relaxed=relaxOrbitRoutes(graph.edges,positions);

test('conserve exactement les deux extrémités', () => {
  const a=[-20,3,4], b=[18,-2,7], r=makeOrbitRoute('a','b');
  assert.deepEqual(orbitPoint(a,b,r,0), a);
  assert.deepEqual(orbitPoint(a,b,r,1), b);
  const e=graph.edges[0], rr=relaxed[0];
  assert.deepEqual(orbitPoint(positions.get(e.source),positions.get(e.target),rr,0),positions.get(e.source));
  assert.deepEqual(orbitPoint(positions.get(e.source),positions.get(e.target),rr,1),positions.get(e.target));
});

test('est déterministe et géométriquement indépendant de l’ordre de la paire', () => {
  const a=[-10,3,1], b=[12,-2,6];
  const ab=makeOrbitRoute('n1','n2'), ba=makeOrbitRoute('n2','n1');
  assert.deepEqual(orbitPoint(a,b,ab,.35), orbitPoint(b,a,ba,.65));
  assert.deepEqual(orbitPoint(a,b,ab,.35), orbitPoint(a,b,ab,.35));
});

test('la relaxation collective est déterministe et indépendante de l’ordre des arêtes', () => {
  const edges=graph.edges.slice(0,120);
  const forward=relaxOrbitRoutes(edges,positions,{iterations:8});
  const reversedEdges=[...edges].reverse();
  const reversed=relaxOrbitRoutes(reversedEdges,positions,{iterations:8});
  const key=e=>[e.source,e.target].sort().join('\u0000')+'\u0000'+e.type;
  const byKey=new Map(reversedEdges.map((e,i)=>[key(e),reversed[i]]));
  edges.forEach((e,i) => {
    const a=forward[i], b=byKey.get(key(e));
    assert.ok(b);
    assert.ok(Math.abs(a.offsetX-b.offsetX)<1e-10);
    assert.ok(Math.abs(a.offsetY-b.offsetY)<1e-10);
    assert.ok(Math.abs(a.offsetZ-b.offsetZ)<1e-10);
  });
});

test('écarte du cœur une corde diamétrale', () => {
  const p=orbitPoint([-30,0,0],[30,0,0],makeOrbitRoute('gauche','droite'),.5);
  assert.ok(Math.hypot(...p)>8);
});

test('courbe beaucoup moins un lien court qu’un lien traversant', () => {
  const r1=makeOrbitRoute('a','b'), r2=makeOrbitRoute('c','d');
  const short=orbitPoint([20,0,0],[24,0,0],r1,.5);
  const long=orbitPoint([-30,0,0],[30,0,0],r2,.5);
  const shortLift=Math.hypot(short[0]-22,short[1],short[2]);
  const longLift=Math.hypot(long[0],long[1],long[2]);
  assert.ok(longLift>shortLift*5);
});

function crowdedPairs(routes,threshold=2.5) {
  const samples=[];
  graph.edges.forEach((e,i) => {
    const a=positions.get(e.source), b=positions.get(e.target);
    for (const t of [.2,.4,.6,.8]) samples.push({edge:i,p:orbitPoint(a,b,routes[i],t)});
  });
  let count=0;
  for (let i=0;i<samples.length;i++) for (let j=i+1;j<samples.length;j++) {
    if (samples[i].edge===samples[j].edge) continue;
    const a=samples[i].p,b=samples[j].p;
    if (Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<threshold) count++;
  }
  return count;
}

test('réduit fortement la congestion des tracés du graphe réel', () => {
  const individual=graph.edges.map(e=>makeOrbitRoute(e.source,e.target));
  const before=crowdedPairs(individual), after=crowdedPairs(relaxed);
  assert.ok(after<before*.45,`paires trop proches : ${before} → ${after}`);
});

test('borne la répulsion et produit des courbes finies pour les 594 arêtes', () => {
  assert.equal(relaxed.length,graph.edges.length);
  graph.edges.forEach((e,i) => {
    const a=positions.get(e.source), b=positions.get(e.target), r=relaxed[i];
    assert.ok(a && b && r?.repelled);
    const base=makeOrbitRoute(e.source,e.target);
    const pm=orbitPoint(a,b,r,.5), bm=orbitPoint(a,b,base,.5);
    const shift=Math.hypot(pm[0]-bm[0],pm[1]-bm[1],pm[2]-bm[2]);
    assert.ok(shift<=ORBIT.repulsionMaxShift+1e-9);
    for (let k=0;k<=10;k++) assert.ok(orbitPoint(a,b,r,k/10).every(Number.isFinite));
  });
});
