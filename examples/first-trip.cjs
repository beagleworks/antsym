'use strict';
// Run from the repository root with: node examples/first-trip.cjs
// A worker's first haul of soil, using the same model as the 3D viewer.
const { Colony, Eco } = require('../tools/engine3d.cjs');

const colony = new Colony({ start: 'young', layout: 0, seed: 809394, temp: 25 });
const start = colony.tick;
const worker = colony.workers.find(ant => ant.id === 8);

// Advance at most one colony day. The model records the worker and tick
// when each grain is deposited. A change of task alone is not a deposit.
let grain;
while (!grain && colony.tick - start < Eco.STEPS) {
  colony.advance(1);
  grain = colony.nest.grains?.find(g => g.id === worker.id);
}

function report(tick, action) {
  const elapsed = tick - start;
  const minutes = (elapsed * 1440 / Eco.STEPS).toFixed(1);
  console.log(elapsed + 'ステップ後（' + minutes + '分後）  ' + action);
}

console.log('働きアリ ' + worker.id + ' 番の最初の土運び');
const cuts = colony.nest.edges.flatMap(edge => edge.cuts ?? []);
for (const [tick, , , id] of cuts.sort((a, b) => a[0] - b[0])) {
  if (id === worker.id) report(tick, '壁から土を取る');
}
if (grain) report(grain.tick, '巣口の外に土を置く');
else console.log('この個体は最初の1日には土を運び出しませんでした。');
