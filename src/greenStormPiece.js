// Upgraded widescreen halftone thunderstorm piece for ascii.rest's mount() engine.
// 240x76 Bayer-dithered dot-matrix storm at sea with 24fps sub-pixel interpolated
// dual-layer 3D cumulonimbus clouds, jagged forked emerald-white lightning illuminating
// cloud lobes in 3D relief, dark coastal headlands, rain, rippling sea reflections, and fade into #0b0b0b.

export const meta = {
  name: 'green storm',
  category: 'scenes',
  note: 'a thunderstorm at sea with smooth rolling storm clouds and forked emerald-white lightning over dark swells',
  cols: 240,
  rows: 76,
  cell: 1,
  fps: 24,
  still: 0.45,
  ground: '#0b0b0b',
  palette: [
    // 0..9: brooding charcoal-slate -> crisp silver cloud highlights
    '#151616', '#1e2020', '#2a2d2d', '#3a3e3e', '#4f5555',
    '#676e6e', '#848c8c', '#a5adad', '#c8d0d0', '#e8eeee',
    // 10..15: muted sage / storm mist
    '#16221c', '#1f3229', '#2b483b', '#3d6553', '#548971', '#73ae93',
    // 16..26: electric storm emerald -> white-mint core
    '#0d2e20', '#134932', '#1b6c4a', '#249464', '#31bc81',
    '#3ecf8e', '#62dda6', '#8de8bf', '#baf3d9', '#e4fcf0', '#ffffff',
  ],
};

const W = meta.cols;
const H = meta.rows;
const HORIZON = 54;
const CLOUD_H = 34;
const DOTS = ' ·•●';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);

function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise2(x, y, periodX = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  let x0 = xi;
  let x1 = xi + 1;
  if (periodX > 0) {
    x0 = ((x0 % periodX) + periodX) % periodX;
    x1 = ((x1 % periodX) + periodX) % periodX;
  }
  const a = hash(x0, yi);
  const b = hash(x1, yi);
  const c = hash(x0, yi + 1);
  const d = hash(x1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, octaves = 3, periodX = 0) {
  let sum = 0;
  let norm = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, y * freq, periodX ? periodX * freq : 0);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  const k = clamp01(((px - ax) * dx + (py - ay) * dy) / lenSq);
  const ex = px - ax - dx * k;
  const ey = py - ay - dy * k;
  return Math.sqrt(ex * ex + ey * ey);
}

// Bake a single seamlessly-tiling sculpted 3D cloud layer for smooth sub-pixel sampling
function bakeCloudLayer(puffs, shadeScale, seedOffset) {
  const hMap = new Float32Array(W * CLOUD_H);
  const ambientMap = new Float32Array(W * CLOUD_H);
  const nxMap = new Float32Array(W * CLOUD_H);
  const nyMap = new Float32Array(W * CLOUD_H);

  for (let y = 0; y < CLOUD_H; y++) {
    for (let x = 0; x < W; x++) {
      const warpX = (fbm(x * 0.05 + seedOffset, y * 0.08, 3, 12) - 0.5) * 6.5;
      const warpY = (fbm(x * 0.05 + 7.1 + seedOffset, y * 0.08 + 3.4, 3, 12) - 0.5) * 3.8;
      const sx = x + warpX;
      const sy = y + warpY;

      // Organic undulating storm-base underside (never a flat horizontal ruler line)
      const baseCut = 24.5 + (fbm(x * 0.035 + seedOffset, 2.7, 2, 12) - 0.5) * 5.2;
      const shelf = smooth(baseCut + 4.0, baseCut - 3.5, sy);

      let bestH = 0;
      for (let i = 0; i < puffs.length; i++) {
        const [cx, cy, rx, ry, bulge] = puffs[i];
        let dx = sx - cx;
        if (dx > W * 0.5) dx -= W;
        if (dx < -W * 0.5) dx += W;
        const nx = dx / rx;
        const ny = (sy - cy) / ry;
        const q = 1 - nx * nx - ny * ny;
        if (q <= 0) continue;
        const val = Math.sqrt(q) * bulge * shelf;
        if (val > bestH) bestH = val;
      }

      if (bestH > 0.01) {
        const grain = fbm(x * 0.09 + seedOffset, y * 0.14, 3, 24);
        bestH = clamp01(bestH * (0.82 + grain * 0.36));
      }
      hMap[y * W + x] = bestH;
    }
  }

  const hAt = (x, y) => {
    const wx = ((x % W) + W) % W;
    const wy = y < 0 ? 0 : y >= CLOUD_H ? CLOUD_H - 1 : y;
    return hMap[wy * W + wx];
  };

  for (let y = 0; y < CLOUD_H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const h = hMap[idx];
      if (h < 0.03) continue;

      const gx = (hAt(x + 1, y) - hAt(x - 1, y)) * 2.4;
      const gy = (hAt(x, y + 1) - hAt(x, y - 1)) * 2.4;
      const invLen = 1 / Math.hypot(gx, gy, 0.85);
      const nx = -gx * invLen;
      const ny = -gy * invLen;
      const nz = 0.85 * invLen;
      nxMap[idx] = nx;
      nyMap[idx] = ny;

      const topLight = clamp01(nx * -0.42 + ny * -0.84 + nz * 0.34);
      const softFade = smooth(0.03, 0.18, h);
      const rim = smooth(0.04, 0.26, h) * smooth(0.55, 0.14, h);
      const shade = (0.14 + Math.pow(topLight, 1.32) * 0.58 + rim * 0.24) * softFade * shadeScale;
      ambientMap[idx] = clamp01(shade);
    }
  }

  return { hMap, ambientMap, nxMap, nyMap };
}

function bakeDualClouds() {
  const foreground = bakeCloudLayer(
    [
      // Left heavy thunderhead cluster
      [14, 14, 17, 9.5, 1.0],
      [29, 10, 19, 9.8, 1.18],
      [44, 16, 16, 8.5, 0.96],
      [6, 19, 14, 7.2, 0.86],
      [32, 20, 19, 6.8, 0.9],

      // Center-left towering cumulonimbus
      [74, 13, 18, 9.5, 1.1],
      [91, 9, 21, 10.5, 1.25],
      [107, 15, 17, 8.5, 1.0],
      [84, 19, 20, 6.8, 0.92],

      // Main central storm front
      [127, 11, 22, 11.0, 1.3],
      [145, 15, 18, 9.0, 1.05],
      [118, 20, 18, 7.0, 0.95],
      [137, 21, 21, 6.8, 0.95],

      // Right heavy bank
      [176, 12, 20, 10.0, 1.15],
      [194, 9, 22, 10.5, 1.25],
      [212, 15, 18, 8.8, 1.0],
      [229, 13, 19, 9.2, 1.05],
      [187, 20, 21, 6.8, 0.9],
      [207, 20, 18, 6.5, 0.88],
    ],
    1.0,
    0,
  );

  // Slower, softer background cloud deck for real atmospheric parallax depth
  const background = bakeCloudLayer(
    [
      [56, 8, 20, 8.5, 0.85],
      [112, 7, 22, 8.8, 0.88],
      [162, 9, 21, 8.5, 0.85],
      [218, 8, 20, 8.5, 0.85],
      [22, 7, 18, 7.8, 0.8],
    ],
    0.58,
    31.7,
  );

  return { fg: foreground, bg: background };
}

function buildBolt(startX, startY, endY, seed, spread = 24, major = true) {
  const segs = [];
  let s = seed * 97 + 13;
  const rnd = () => hash(s++, seed * 31 + 7);

  const steps = major ? 15 : 9;
  const mainPts = [[startX, startY]];
  let cx = startX;
  let cy = startY;
  const dy = (endY - startY) / steps;
  const drift = (rnd() - 0.5) * (major ? 14 : 9);

  for (let i = 1; i <= steps; i++) {
    const progress = i / steps;
    const jitter = (rnd() - 0.5) * spread * (0.45 + 0.55 * Math.sin(progress * Math.PI));
    cx += drift / steps + jitter * 0.36;
    cy = startY + dy * i;
    mainPts.push([cx, cy]);
  }

  for (let i = 0; i < mainPts.length - 1; i++) {
    const [ax, ay] = mainPts[i];
    const [bx, by] = mainPts[i + 1];
    segs.push({
      ax,
      ay,
      bx,
      by,
      width: major ? 1.48 - (i / steps) * 0.45 : 0.9,
      weight: major ? 1.0 : 0.66,
    });

    const branchChance = major ? 0.45 : 0.28;
    if (i >= 2 && i < steps - 4 && rnd() < branchChance) {
      const dir = (i % 2 === 0 ? 1 : -1) * (rnd() > 0.25 ? 1 : -1);
      let fx = bx;
      let fy = by;
      const bSteps = major ? 4 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 2);
      for (let b = 0; b < bSteps; b++) {
        const kink = (b % 2 === 0 ? 1 : 0.25) * dir * (2.6 + rnd() * 4.4) + (rnd() - 0.5) * 3.8;
        const nx = fx + kink;
        const ny = fy + (2.0 + rnd() * 3.2);
        if (ny > endY - 2) break;
        const fade = 1 - b / (bSteps + 0.5);
        segs.push({
          ax: fx,
          ay: fy,
          bx: nx,
          by: ny,
          width: (major ? 0.85 : 0.6) * fade,
          weight: (major ? 0.68 : 0.46) * fade,
        });

        if (major && b === 1 && rnd() < 0.5) {
          const tx = nx - dir * (1.8 + rnd() * 2.8);
          const ty = ny + (2.0 + rnd() * 2.4);
          if (ty < endY - 2) {
            segs.push({ ax: nx, ay: ny, bx: tx, by: ty, width: 0.52, weight: 0.4 });
          }
        }
        fx = nx;
        fy = ny;
      }
    }
  }

  const impactX = mainPts[mainPts.length - 1][0];
  return { segs, startX, startY, impactX, endY, major };
}

function strikeEnvelope(age) {
  if (age < 0 || age > 2.4) return { core: 0, glow: 0 };
  if (age < 0.07) {
    const k = age / 0.07;
    return { core: k, glow: k * 0.9 };
  }
  if (age < 0.22) return { core: 1.0, glow: 1.0 };
  if (age < 0.34) return { core: 0.3, glow: 0.66 };
  if (age < 0.50) return { core: 0.92, glow: 0.95 };
  const tail = (age - 0.50) / 1.90;
  return {
    core: Math.max(0, Math.pow(1 - tail * 1.45, 2.2)),
    glow: Math.max(0, Math.pow(1 - tail, 1.8)),
  };
}

export default function greenStorm(options = {}) {
  const triggerRef = options.triggerRef || null;
  const { fg, bg } = bakeDualClouds();

  const hillTop = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const u = x / W;
    const leftMass = Math.pow(smooth(0.36, 0.0, u), 1.35) * 14.0;
    const rightMass = Math.pow(smooth(0.64, 1.0, u), 1.35) * 12.5;
    const centerLow = smooth(0.26, 0.5, u) * smooth(0.74, 0.5, u) * 2.0;
    const crags = (fbm(x * 0.045, 4.1, 3) - 0.35) * 4.8;
    const height = Math.max(
      0.8,
      leftMass + rightMass + centerLow + crags * (0.35 + (leftMass + rightMass) / 16),
    );
    hillTop[x] = HORIZON - height;
  }

  const LOOP = 10.8;
  const SCHEDULED = [
    { at: 0.25, bolt: buildBolt(128, 19, HORIZON, 11, 23, true) },
    { at: 3.9, bolt: buildBolt(86, 18, HORIZON - 1, 23, 22, true) },
    { at: 7.5, bolt: buildBolt(186, 19, HORIZON - 1, 37, 24, true) },
    { at: 2.1, bolt: buildBolt(204, 19, HORIZON - 8, 51, 14, false) },
    { at: 5.7, bolt: buildBolt(142, 20, HORIZON - 10, 67, 13, false) },
    { at: 9.2, bolt: buildBolt(36, 19, HORIZON - 9, 83, 14, false) },
  ];

  const customStrikes = [];
  let customSeed = 101;
  let lastTriggerToken = 0;

  const out = new Array(H);
  const rowChars = new Array(W);

  const pickGrey = (v) => Math.min(9, Math.max(0, Math.round(v * 9)));
  const pickSage = (v) => 10 + Math.min(5, Math.max(0, Math.round(v * 5)));
  const pickEmerald = (v) => 16 + Math.min(10, Math.max(0, Math.round(v * 10)));

  return function frame(t, env) {
    const color = env?.color;

    if (triggerRef && triggerRef.current && triggerRef.current.token !== lastTriggerToken) {
      lastTriggerToken = triggerRef.current.token;
      const tx = Math.max(20, Math.min(W - 20, Math.round(triggerRef.current.xFrac * W)));
      customStrikes.push({
        startTime: t,
        bolt: buildBolt(tx, 18, HORIZON, customSeed++, 23, true),
      });
      if (customStrikes.length > 4) customStrikes.shift();
    }

    const loopT = ((t % LOOP) + LOOP) % LOOP;
    const active = [];
    for (let i = 0; i < SCHEDULED.length; i++) {
      const s = SCHEDULED[i];
      let age = loopT - s.at;
      if (age < -LOOP * 0.5) age += LOOP;
      if (age >= 0 && age <= 2.4) {
        const envVal = strikeEnvelope(age);
        if (envVal.glow > 0.015) {
          active.push({ bolt: s.bolt, core: envVal.core, glow: envVal.glow });
        }
      }
    }
    for (let i = customStrikes.length - 1; i >= 0; i--) {
      const cs = customStrikes[i];
      const age = t - cs.startTime;
      if (age > 2.45) {
        customStrikes.splice(i, 1);
      } else if (age >= 0) {
        const envVal = strikeEnvelope(age);
        if (envVal.glow > 0.015) {
          active.push({ bolt: cs.bolt, core: envVal.core, glow: envVal.glow });
        }
      }
    }

    const sheetCycle = Math.sin(t * 1.1) * Math.sin(t * 2.5 + 1.1);
    const sheetPulse = sheetCycle > 0.65 ? Math.pow((sheetCycle - 0.65) / 0.35, 1.8) * 0.58 : 0;
    const sheetX = 42 + ((Math.floor(t * 0.3) * 67) % 156);

    let globalFlash = sheetPulse * 0.45;
    for (let i = 0; i < active.length; i++) {
      globalFlash = Math.max(globalFlash, active[i].glow * (active[i].bolt.major ? 1.0 : 0.45));
    }

    // Continuous floating-point sub-pixel offsets for silky smooth 24fps cloud rolling (zero cell snapping!)
    const fgDrift = (t * 2.4) % W;
    const fgBase = Math.floor(fgDrift);
    const fgFrac = fgDrift - fgBase;

    const bgDrift = (t * 1.05) % W;
    const bgBase = Math.floor(bgDrift);
    const bgFrac = bgDrift - bgBase;

    const rainTick = t * 44;

    for (let y = 0; y < H; y++) {
      const bayerRow = (y & 3) << 2;
      const rowOffset = y * W;
      const bottomMask = y >= HORIZON + 7 ? smooth(H - 1, HORIZON + 7, y) : 1;

      for (let x = 0; x < W; x++) {
        const idx = rowOffset + x;
        const bayer = BAYER[bayerRow | (x & 3)];
        let lum = 0;
        let palIdx = 0;

        if (y < HORIZON) {
          const isHill = y >= hillTop[x];

          if (isHill) {
            const crestDist = y - hillTop[x];
            let rim = 0;
            for (let a = 0; a < active.length; a++) {
              const st = active[a];
              const dx = Math.abs(x - st.bolt.impactX);
              const reach = st.bolt.major ? 96 : 52;
              if (dx < reach) {
                rim = Math.max(rim, (1 - dx / reach) * st.glow * (st.bolt.major ? 0.94 : 0.45));
              }
            }
            if (crestDist < 1.6) {
              lum = (0.16 + rim * 0.66) * (1 - crestDist / 1.8);
              palIdx = rim > 0.4 ? pickEmerald(0.28 + rim * 0.48) : rim > 0.12 ? pickSage(0.35 + rim * 0.55) : pickGrey(0.32);
            } else {
              lum = 0.045 + rim * 0.14 * Math.exp(-crestDist * 0.28);
              palIdx = rim > 0.22 ? pickSage(0.12 + rim * 0.28) : pickGrey(0.08 + lum * 0.5);
            }
          } else {
            let inCloud = false;
            if (y < CLOUD_H) {
              // Sub-pixel linearly interpolated foreground storm cloud sample
              const fx0 = ((x - fgBase) % W + W) % W;
              const fx1 = fx0 === 0 ? W - 1 : fx0 - 1;
              const fi0 = rowOffset + fx0;
              const fi1 = rowOffset + fx1;
              const fgH = fg.hMap[fi0] * (1 - fgFrac) + fg.hMap[fi1] * fgFrac;

              // Sub-pixel linearly interpolated background parallax cloud sample
              const bx0 = ((x - bgBase) % W + W) % W;
              const bx1 = bx0 === 0 ? W - 1 : bx0 - 1;
              const bi0 = rowOffset + bx0;
              const bi1 = rowOffset + bx1;
              const bgH = bg.hMap[bi0] * (1 - bgFrac) + bg.hMap[bi1] * bgFrac;

              const useFg = fgH >= 0.05;
              const useBg = !useFg && bgH >= 0.05;

              if (useFg || useBg) {
                inCloud = true;
                const ch = useFg ? fgH : bgH;
                const baseShade = useFg
                  ? fg.ambientMap[fi0] * (1 - fgFrac) + fg.ambientMap[fi1] * fgFrac
                  : bg.ambientMap[bi0] * (1 - bgFrac) + bg.ambientMap[bi1] * bgFrac;
                const nx = useFg
                  ? fg.nxMap[fi0] * (1 - fgFrac) + fg.nxMap[fi1] * fgFrac
                  : bg.nxMap[bi0] * (1 - bgFrac) + bg.nxMap[bi1] * bgFrac;
                const ny = useFg
                  ? fg.nyMap[fi0] * (1 - fgFrac) + fg.nyMap[fi1] * fgFrac
                  : bg.nyMap[bi0] * (1 - bgFrac) + bg.nyMap[bi1] * bgFrac;

                // Soft billowing breath modulation so clouds feel alive
                const breath = 0.94 + 0.06 * Math.sin(x * 0.06 - t * 0.65 + y * 0.12);

                let cloudFlash = 0;
                if (sheetPulse > 0.01) {
                  const dx = sheetX - x;
                  const dy = 16 - y;
                  const dist = Math.hypot(dx * 0.55, dy * 1.2);
                  cloudFlash = Math.max(cloudFlash, sheetPulse * Math.exp(-dist * 0.036) * (0.4 + ch * 0.7));
                }
                for (let a = 0; a < active.length; a++) {
                  const st = active[a];
                  const lx = st.bolt.startX - x;
                  const ly = st.bolt.startY + 5 - y;
                  const dist = Math.hypot(lx * 0.55, ly * 1.05) || 1;
                  const ndotl = clamp01(((nx * lx + ny * ly) / dist) * 0.65 + 0.48);
                  const atten = Math.exp(-dist * (st.bolt.major ? 0.025 : 0.042));
                  const contribution = atten * ndotl * st.glow * (st.bolt.major ? 1.12 : 0.55);
                  cloudFlash = Math.max(cloudFlash, contribution);
                }

                lum = clamp01(baseShade * breath + cloudFlash * (0.35 + ch * 0.72));

                if (cloudFlash > 0.34) {
                  palIdx = pickEmerald(0.24 + Math.min(0.72, cloudFlash * 0.76));
                } else if (cloudFlash > 0.12) {
                  palIdx = pickSage(0.25 + Math.min(0.75, cloudFlash * 1.3));
                } else {
                  palIdx = pickGrey(0.12 + baseShade * 0.85);
                }
              }
            }

            if (!inCloud) {
              const horizonMist = smooth(32, HORIZON, y) * (0.07 + globalFlash * 0.22);
              lum = horizonMist;
              palIdx = globalFlash > 0.22 ? pickSage(0.18 + globalFlash * 0.42) : pickGrey(0.14);

              const rx = Math.floor(x + y * 0.34);
              const ry = Math.floor(y - rainTick * (0.85 + (rx % 3) * 0.14));
              const drop = hash(rx, Math.floor(ry / 4));
              if (drop > 0.962 && y > 14) {
                const rainLum = 0.28 + globalFlash * 0.36;
                if (rainLum > lum) {
                  lum = rainLum;
                  palIdx = globalFlash > 0.25 ? pickSage(0.45 + globalFlash * 0.42) : pickGrey(0.32 + rainLum * 0.52);
                }
              }
            }
          }

          for (let a = 0; a < active.length; a++) {
            const st = active[a];
            const bolt = st.bolt;
            if (Math.abs(x - bolt.startX) > 48 && Math.abs(x - bolt.impactX) > 48) continue;

            let minDist = 99;
            let bestWeight = 1;
            let bestWidth = 1;
            const segs = bolt.segs;
            for (let s = 0; s < segs.length; s++) {
              const seg = segs[s];
              if (y < Math.min(seg.ay, seg.by) - 7 || y > Math.max(seg.ay, seg.by) + 7) continue;
              const d = segDist(x, y, seg.ax, seg.ay, seg.bx, seg.by);
              if (d < minDist) {
                minDist = d;
                bestWeight = seg.weight;
                bestWidth = seg.width;
              }
            }

            if (minDist < 7.0) {
              if (minDist <= bestWidth && st.core > 0.08) {
                const coreIntensity = clamp01((1 - minDist / (bestWidth + 0.42)) * st.core * bestWeight);
                const totalCore = clamp01(0.5 + coreIntensity * 0.6);
                if (totalCore > lum) {
                  lum = totalCore;
                  palIdx = coreIntensity > 0.5 ? 26 : pickEmerald(0.68 + coreIntensity * 0.32);
                }
              } else {
                const halo = Math.exp(-minDist * 0.52) * st.glow * bestWeight;
                if (halo > 0.08 && halo > lum) {
                  lum = clamp01(halo * 0.94);
                  palIdx = halo > 0.55 ? pickEmerald(0.45 + halo * 0.5) : pickEmerald(0.14 + halo * 0.65);
                }
              }
            }
          }
        } else {
          const depth = (y - HORIZON) / (H - HORIZON);
          const persp = 1 / (depth + 0.14);
          const wave1 = Math.sin(persp * 2.1 - t * 2.6 + Math.sin(x * 0.08 + t * 0.5) * 1.4);
          const wave2 = Math.sin(x * 0.16 + persp * 1.3 + t * 1.9);
          const crest = smooth(0.38, 0.96, wave1 * 0.65 + wave2 * 0.35);

          lum = (0.07 + crest * (0.20 + globalFlash * 0.22) * (1 - depth * 0.3)) * bottomMask;
          palIdx = globalFlash > 0.22 ? pickSage(0.18 + crest * 0.42) : pickGrey(0.15 + crest * 0.44);

          for (let a = 0; a < active.length; a++) {
            const st = active[a];
            const bolt = st.bolt;
            if (!bolt.major && st.glow < 0.35) continue;

            const rippleX = Math.sin(y * 1.9 - t * 7.5 + x * 0.11) * (1.5 + depth * 5.2);
            const dx = Math.abs(x - (bolt.impactX + rippleX));
            const spreadW = 4.5 + depth * (bolt.major ? 28 : 14);
            if (dx < spreadW) {
              const falloffX = Math.exp(-(dx * dx) / (spreadW * spreadW * 0.28));
              const rippleBand = 0.42 + 0.58 * smooth(-0.2, 0.85, Math.sin(y * 2.5 - t * 6.2 + wave2));
              const refl = falloffX * rippleBand * st.glow * (1 - depth * 0.4) * (bolt.major ? 1.05 : 0.48);

              const impactDist = Math.hypot((x - bolt.impactX) * 0.6, (y - HORIZON) * 1.8);
              const splash = bolt.major && impactDist < 7 ? Math.exp(-impactDist * 0.38) * st.core * 1.15 : 0;

              const totalRefl = clamp01(Math.max(refl, splash)) * bottomMask;
              if (totalRefl > lum) {
                lum = totalRefl;
                if (splash > 0.68) palIdx = 26;
                else if (totalRefl > 0.38) palIdx = pickEmerald(0.35 + totalRefl * 0.6);
                else palIdx = pickEmerald(0.1 + totalRefl * 0.72);
              }
            }
          }
        }

        const scaled = lum * 3.15 + bayer * 0.88;
        const dotIdx = scaled < 0.34 ? 0 : scaled < 1.24 ? 1 : scaled < 2.22 ? 2 : 3;
        rowChars[x] = DOTS[dotIdx];
        if (color) color[idx] = palIdx;
      }
      out[y] = rowChars.join('');
    }

    return out.join('\n');
  };
}
