/* Model units and empirical response curves. No DOM and no real-time clock here. */
(() => {
  'use strict';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const DT = .2, STEPS = 3600;         // 0.2 s movement sample, 24 calendar seconds.
  const W = 720, H = 420, HOLE = 352;
  const groundY = z => 148 + z * .30;
  // Kipyatkov et al. 2004, Table 2. Borisovka, 1994. [actual °C, mean days, n].
  const stages = [
    [[17.1,53.7,31],[20.7,25.3,72],[22.8,20.7,86],[24.7,16.7,138],[26.8,14.7,115]],
    [[20.6,21.1,32],[23,13.5,77],[24.8,10.2,127],[27,8.7,133]],
    [[20.2,24.5,32],[22,20.4,66],[25.4,14.5,112],[27.2,12.5,104]]
  ];
  const duration = [[20.5,70.5,7],[22.6,54.4,57],[25,41.1,110],[27,35.7,99]];
  const success = [[17,0,20],[20.5,12,19],[22.5,20,21],[25,20,20],[27,18,18]];
  // Rate, not duration, interpolates linearly. No missing observations are manufactured.
  function interpolate(rows, t, value) {
    if (t <= rows[0][0]) return value(rows[0]);
    for (let i = 1; i < rows.length; ++i) {
      if (t <= rows[i][0]) {
        const a = rows[i-1], b = rows[i];
        return lerp(value(a), value(b), (t - a[0]) / (b[0] - a[0]));
      }
    }
    return value(rows[rows.length-1]);
  }
  function rates(t) {
    const r = stages.map(table => interpolate(table, t, a => 1/a[1]));
    // At 17°C the larvae in this experiment did not pupate. The transition
    // and the response of already formed pupae below 20.2°C are model assumptions.
    r[1] *= clamp((t - 17) / 3.6, 0, 1);
    r[2] *= clamp((t - 13.5) / 6.7, 0, 1);
    return r;
  }
  const successAt = temp => interpolate(success, temp, a => a[1] / a[2]);

  // Czaczkes et al. 2016, open maze. Pool the two observation sites, not ants.
  // Ignore trip 7 (probe). Saturate at trip 6. The second choice, without
  // pheromone, provides a noisy proxy for reliance on a learned destination.
  const ratio = ([positive, observed]) => positive / observed;
  // A movement unit is 0.58 canvas pixels per mm at reference activity.
  // 10-cm sections are numbered from the food. Convert population means to
  // conditional intensity because the decision to mark is sampled separately.
  const MM = .58;
  const sectionRates = ['short','long'].map(k=>{
    const r=Measured.runway[k];
    return r.segments.map(pair=>ratio(pair)/ratio(r.ants));
  });
  function markDensity(length, fromFood) {
    const t=clamp(fromFood,0,.999999);
    const w=clamp((length/MM-200)/800,0,1);
    return lerp(sectionRates[0][Math.floor(t*2)],sectionRates[1][Math.floor(t*10)],w);
  }
  function freshChance(length,visit) {
    // A first trip on a clean, straight track has a different base rate
    // from a learned maze. Keep the relative change on repeated clean trips.
    const w=clamp((length/MM-200)/800,0,1);
    const baseline=lerp(ratio(Measured.runway.short.ants),ratio(Measured.runway.long.ants),w);
    return baseline*markChance(visit,true,false)/markChance(1,true,false);
  }
  // Relative contrast of crowded and uncrowded trails, Czaczkes et al. 2013.
  // Six opposing encounters as a saturation point is a display-model choice.
  const crowdFactor = meetings => Math.pow(.055/.315,clamp(meetings/6,0,1));
  // Koch & Czaczkes: observed choice on a single marked arm of a Y.
  // For two partially marked directions, scale the bias with local contrast.
  function branchChance(first,other,returning=false) {
    const accuracy=ratio(Measured.fork[returning?1:0]);
    const contrast=(first-other)/Math.max(.12,first+other);
    return .5+(accuracy-.5)*contrast;
  }
  function markChance(trip, home, marked = true) {
    const row = Measured.maze[marked ? 'allowed' : 'removed'][clamp(trip - 1, 0, 5)];
    const [a,b] = home ? row.slice(4,6) : row.slice(2,4);
    return (a[0]+b[0]) / (a[1]+b[1]);
  }
  function memoryChance(trip) {
    if (trip < 1) return 0;
    return ratio(Measured.maze.removed[Math.min(trip,6)-1][1]);
  }
  const FOOD = {
    honey:   {name:'蜜',      sugar:1,    protein:0,    strength:1.24, color:'#f6b62f'},
    berry:   {name:'イチゴ',  sugar:.76,  protein:.03,  strength:1,    color:'#f86b60'},
    protein: {name:'魚のかけら',sugar:0,  protein:.87,  strength:.82,  color:'#e78b57'}
  };
  // Trail concentration in arbitrary units. 47 min is only a reference time,
  // not a chemically measured half-life. See research/README.md.
  const life = weather => weather === 'rain' ? 12 : 47;
  const retention = (minutes, weather) => Math.exp(-minutes / life(weather));
  const NX = 121, NZ = 27, CELL = 6, MID = 13;
  class Trail {
    constructor() { this.grid = new Float32Array(NX * NZ); this.active=false; }
    sense(x,z) {
      const i = clamp(x/CELL, 0, NX-1.001), j = clamp(MID+z/CELL, 0, NZ-1.001);
      const a = i|0, b = j|0, k = a + b * NX, g = this.grid;
      return lerp(lerp(g[k],g[k+1],i-a), lerp(g[k+NX],g[k+NX+1],i-a), j-b);
    }
    drop(x,z,q) {
      this.active=true;
      const a = clamp(Math.round(x/CELL),1,NX-2);
      const b = clamp(MID + Math.round(z/CELL),1,NZ-2);
      const g = this.grid;
      for (let j=-1; j<=1; j++) for (let i=-1; i<=1; i++) {
        const k = a+i+(b+j)*NX;
        g[k] = Math.min(9, g[k] + q * (i ? .52 : 1) * (j ? .52 : 1));
      }
    }
    fade(minutes,weather) {
      if(!this.active) return;
      this.active=false;
      const k = retention(minutes,weather), g = this.grid;
      for (let i=0; i<g.length; i++) if (g[i]) {
        const q = g[i]*k;
        g[i] = q < .008 ? 0 : q;
        if(g[i]) this.active=true;
      }
    }
  }
  // Seeded RNG. Independent from effects and drawing.
  function random(state) {
    let z = state.seed = (state.seed + 0x6D2B79F5) >>> 0;
    z = Math.imul(z ^ z >>> 15, z | 1);
    z ^= z + Math.imul(z ^ z >>> 7, z | 61);
    return ((z ^ z >>> 14) >>> 0) / 4294967296;
  }
  globalThis.Eco = { W,H,HOLE,groundY,DT,STEPS,clamp,lerp,random,stages,duration,success,
    successAt,rates,FOOD,memoryChance,markChance,branchChance,retention,Trail,NX,NZ,CELL,MID,MM,markDensity,freshChance,crowdFactor };
})();
