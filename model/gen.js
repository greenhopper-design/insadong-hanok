// 인사동 설계안 생성기 — 곡선 하나(용마루 선)를 따라 이어지는 한 채
// 높이 구간: 11 m 아래 = 기와 단층 한옥(오량, 끝 팔작) / 11~24 m = 지붕이 일어서 벽이 됨 / 24 m 이상 = 레퍼런스 타워
//   타워: 안쪽은 4 m마다 층층 처마 가구식, 바깥쪽은 지붕면이 솟은 모래시계 막대 격자(허리 0.42H, 꼭대기 벌어짐, 아래 치마)
// 반환: R(원형 부재) B(판재) SURF(기와 면 삼각형) Q(곡선 샘플) stoneStrips(기단 구간) area(건축면적 근사)
export function generate(pts, {sampleSpine, at, HALF, OVER, BAY}) {
  const Q = sampleSpine(pts), R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  if (!Q.length) return {R, B, SURF, Q, stoneStrips: [], area: 0};
  const Lm = HALF + OVER, LEV = 4.0, TOWER = 24, n = Q.length;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  let turn = 0; for (let i = 1; i < n; i++) turn += Q[i - 1].nx * Q[i].ny - Q[i - 1].ny * Q[i].nx;
  const OUT = turn > 0 ? -1 : 1, IN = -OUT;                                    // 격자는 곡선이 휘는 바깥쪽
  const isT = q => q.h >= TOWER;
  const eTop = q => clamp(q.h * 0.42, 0.35, 4.2);                             // 단층 기둥머리
  const wall = q => clamp((q.h - 11) / 13, 0, 1);                              // 0 기와지붕 -> 1 벽
  const roofH = q => isT(q) ? 0.76 * q.h : q.h;                                // 타워 몸체 지붕 마루
  const Re = q => roofH(q) - 3.2;                                              // 타워 몸체 지붕 처마(기둥머리)
  const levZ = k => 0.95 + LEV * k;
  const nLevT = q => Math.max(0, Math.floor((Re(q) - 1.0 - 0.95) / LEV));     // 타워 층 수 (지붕층 제외)
  const nLevW = q => !isT(q) && wall(q) > 0.3 ? Math.floor((q.h * 0.8 - 1) / LEV) : 0;
  // 타워 구간 끝까지 거리 (앙곡·끝 감싸기용)
  const tIdx = Q.map((q, i) => isT(q) ? i : -1).filter(i => i >= 0);
  const t0 = tIdx.length ? tIdx[0] : -1, t1 = tIdx.length ? tIdx[tIdx.length - 1] : -1;
  const dEnd = i => Math.min(Q[i].s - Q[t0].s, Q[t1].s - Q[i].s);
  // 모래시계 격자 단면: 높이 z에서 곡선 중심선으로부터 바깥쪽 거리
  const latT = (q, z) => {
    const H = q.h, u = clamp(z / H, 0, 1);
    const top = 3.4 * Math.pow(Math.max(0, (u - 0.42) / 0.58), 1.6);           // 위로 벌어짐
    const low = 1.2 * Math.pow(Math.max(0, (0.42 - u) / 0.42), 2);             // 허리 아래 살짝 불룩
    const skirt = 4.6 * Math.pow(Math.max(0, (4.5 - z) / 4.5), 2);             // 바닥 치마 (맨 아래 처마와 합쳐짐)
    return Lm + 0.6 + top + low + skirt;
  };
  // 낮은·전환 구간 단면 (처마 끝 -> 용마루 베지어)
  const ctrl = q => {
    const z0 = Math.max(0.2, eTop(q) - 0.5), d = q.h - z0, w = wall(q), mix = (a, b) => a + (b - a) * w;
    return [[Lm, z0], [mix(Lm * 0.7, Lm * 0.98), z0 + d * mix(0.2, 0.45)], [mix(Lm * 0.3, Lm * 0.9), z0 + d * mix(0.75, 1.0)], [0, q.h]];
  };
  // 타워 몸체 지붕 단면 (안쪽): 처마 끝 -> 마루, 오목
  const ctrlT = q => { const z0 = Re(q) - 0.5, d = roofH(q) - z0; return [[Lm + 0.4, z0], [Lm * 0.7, z0 + d * 0.2], [Lm * 0.3, z0 + d * 0.75], [0, roofH(q)]]; };
  const bz = (c, f) => { const g = 1 - f; return [0, 1].map(j => g * g * g * c[0][j] + 3 * g * g * f * c[1][j] + 3 * g * f * f * c[2][j] + f * f * f * c[3][j]); };
  const table = Q.map(q => { const c = isT(q) ? ctrlT(q) : ctrl(q); return Array.from({length: 41}, (_, k) => bz(c, k / 40)); });
  const latAtZ = (i, z) => { const T = table[i]; for (let k = 1; k < T.length; k++) if (T[k][1] >= z) { const a = T[k - 1], b = T[k], t = (z - a[1]) / ((b[1] - a[1]) || 1); return [a[0] + (b[0] - a[0]) * t, (b[1] - a[1]) / (Math.abs(a[0] - b[0]) + 1e-6)]; } return null; };
  const latInv = (i, lat) => { const T = table[i]; for (let k = 1; k < T.length; k++) if (T[k][0] <= lat) return T[k][1]; return null; };
  const frames = Q.map((q, i) => i % BAY === 0 && !isT(q) && eTop(q) >= 2.2);   // 타워 구간은 아래 레퍼런스 타워 블록이 따로 만듦
  const colTop = q => isT(q) ? Re(q) : (nLevW(q) ? levZ(nLevW(q)) : eTop(q) - 0.3);

  // ================= 가구 (칸마다)
  Q.forEach((q, i) => {
    if (!frames[i]) return;
    const T = false, top = T ? Re(q) : eTop(q), ct = colTop(q), nW = nLevW(q);
    for (const sd of [1, -1]) {
      add('stone', at(q, sd, HALF, 0.6), at(q, sd, HALF, 0.95), 0.34);                         // 원형 초석
      const hC = ct - 0.95, z1 = 0.95 + hC * 0.33, z2 = 0.95 + hC * 0.66;                     // 배흘림 기둥
      add('col', at(q, sd, HALF, 0.95), at(q, sd, HALF, z1), 0.155); add('col', at(q, sd, HALF, z1), at(q, sd, HALF, z2), 0.15); add('col', at(q, sd, HALF, z2), at(q, sd, HALF, ct), 0.138);   // 원주 Ø300
      add('cap', at(q, sd, HALF, ct), at(q, sd, HALF, ct + 0.25), 0.26);                       // 주두
      box('igong', at(q, sd, HALF - 0.5, top - 0.5), at(q, sd, HALF + 0.8, top - 0.34), 0.14, 0.22);   // 초익공
      box('igong', at(q, sd, HALF - 0.4, top - 0.22), at(q, sd, HALF + 0.55, top - 0.06), 0.14, 0.2);  // 이익공
      box('boaji', at(q, sd, HALF + 0.35, top - 0.05), at(q, sd, HALF - 1.0, top - 0.05), 0.16, 0.3);   // 보아지
      const levs = T ? nLevT(q) : nW;
      for (let k = 1; k <= levs; k++) add('steel', at(q, sd, HALF, levZ(k) - 0.2), at(q, sd, HALF, levZ(k) + 0.05), 0.25);
      if (!T && !nW) { const zm = latInv(i, HALF / 2); zm && box('post', at(q, sd, HALF / 2, top + 0.15), at(q, sd, HALF / 2, zm - 0.42), 0.26, 0.26); }   // 사각 동자주
      if (T) { const zm = latInv(i, HALF / 2); zm && box('post', at(q, sd, HALF / 2, top + 0.15), at(q, sd, HALF / 2, zm - 0.42), 0.26, 0.26); }
    }
    // 대들보 (배부른 형태)
    const L1 = HALF + 0.3, L2 = HALF * 0.45;
    add('beam', at(q, 1, L1, top + 0.05), at(q, 1, L2, top + 0.1), 0.17); add('beam', at(q, 1, L2, top + 0.1), at(q, -1, L2, top + 0.1), 0.2); add('beam', at(q, -1, L2, top + 0.1), at(q, -1, L1, top + 0.05), 0.17);   // 대들보 330x390
    { const zm = latInv(i, HALF / 2); if (zm && !nW) add('beam', at(q, 1, HALF / 2 + 0.25, zm - 0.32), at(q, -1, HALF / 2 + 0.25, zm - 0.32), 0.135); }   // 종보
    // 층 대들보: 타워는 격자까지, 전환 구간은 벽(지붕면)까지 뻗음
    const levs = T ? nLevT(q) : nW;
    for (let k = 1; k <= levs; k++) {
      const z = levZ(k);
      const outL = T ? latT(q, z) - 0.1 : ((latAtZ(i, z) || [L1])[0]);
      const inL = T ? HALF + 0.3 : ((latAtZ(i, z) || [L1])[0]);
      add('beam', at(q, IN, inL, z), at(q, OUT, Math.max(L1, outL), z), 0.18);
    }
    const ridgeZ = T ? roofH(q) : q.h;
    box('post', [q.x, q.y, (latInv(i, HALF / 2) || top) - 0.15], [q.x, q.y, ridgeZ - 0.3], 0.18, 0.6);   // 마루대공
  });

  // ================= 도리·장여·창방·평방·소로 (칸 사이)
  let lastF = -1, bayN = 0;
  Q.forEach((q, i) => {
    if (isT(q)) { lastF = -1; return; }
    if (!frames[i]) return;
    if (lastF >= 0) {
      const p = Q[lastF], tp = isT(p) ? Re(p) : eTop(p), tq = isT(q) ? Re(q) : eTop(q);
      for (const sd of [1, -1]) {
        add('purlin', at(p, sd, HALF, tp + 0.62), at(q, sd, HALF, tq + 0.62), 0.12);           // 주도리 Ø240
        box('changbang', at(p, sd, HALF, tp - 0.55), at(q, sd, HALF, tq - 0.55), 0.18, 0.24);
        box('pyeongbang', at(p, sd, HALF, tp - 0.26), at(q, sd, HALF, tq - 0.26), 0.26, 0.16);
        box('jangyeo', at(p, sd, HALF, tp + 0.45), at(q, sd, HALF, tq + 0.45), 0.105, 0.18);
        const A0 = at(p, sd, HALF, tp - 0.33), B0 = at(q, sd, HALF, tq - 0.33), L = (f) => [A0[0] + (B0[0] - A0[0]) * f, A0[1] + (B0[1] - A0[1]) * f, A0[2] + (B0[2] - A0[2]) * f];
        for (let f = 0.12; f < 0.92; f += 0.17) box('soro', L(f), L(f + 0.05), 0.2, 0.14);       // 소로
        const zp = latInv(lastF, HALF / 2), zq = latInv(i, HALF / 2);                          // 중도리 + 장여 (오량)
        if (zp && zq && !nLevW(p) && !nLevW(q)) { add('purlin', at(p, sd, HALF / 2, zp - 0.05), at(q, sd, HALF / 2, zq - 0.05), 0.12); box('jangyeo', at(p, sd, HALF / 2, zp - 0.27), at(q, sd, HALF / 2, zq - 0.27), 0.14, 0.13); }
        // 타워 층 테두리 도리 (안쪽)
        if (isT(p) && isT(q)) for (let k = 1; k <= Math.min(nLevT(p), nLevT(q)); k++) add('purlin', at(p, IN, HALF + 0.3, levZ(k)), at(q, IN, HALF + 0.3, levZ(k)), 0.12);
        // 벽: 단층 구간만 (타워 1층은 필로티로 비움)
        if (!isT(p) && !isT(q) && !nLevW(p) && !nLevW(q)) {
          const zLo = 1.3, zHi = Math.min(tp, tq) - 0.9;
          const bp = (f, z) => { const A = at(p, sd, HALF, z), Bq = at(q, sd, HALF, z); return [A[0] + (Bq[0] - A[0]) * f, A[1] + (Bq[1] - A[1]) * f, z]; };
          const zHa = 1.25, zSang = zHi;                                                      // 하방(바닥 위) · 상인방(창방 아래)
          box('inbang', bp(0, zHa), bp(1, zHa), 0.18, 0.2);                                   // 하방
          box('inbang', bp(0, zSang), bp(1, zSang), 0.16, 0.22);                              // 상인방
          for (const f of [0.035, 0.965]) box('inbang', bp(f, zHa + 0.1), bp(f, zSang - 0.1), 0.12, 0.14);   // 벽선 (기둥 옆 세로재)
          const kind = bayN % 3, bw = Math.hypot(...[0, 1].map(j => at(p, sd, HALF, 0)[j] - at(q, sd, HALF, 0)[j]));
          if (kind === 0) {                                                                    // 회벽: 중방이 가로질러 위아래 두 판
            const zJ = zHa + (zSang - zHa) * 0.45;
            box('inbang', bp(0.04, zJ), bp(0.96, zJ), 0.16, 0.2);                             // 중방
            box('wall', bp(0.05, (zHa + zJ) / 2), bp(0.95, (zHa + zJ) / 2), 0.1, zJ - zHa - 0.2);
            box('wall', bp(0.05, (zJ + zSang) / 2), bp(0.95, (zJ + zSang) / 2), 0.1, zSang - zJ - 0.2);
          } else if (kind === 1) {                                                             // 넉살문 두 짝 + 문인방 위 고창
            const zMun = Math.min(zHa + 2.1, zSang - 0.45), fL = 0.22, fR = 0.78;
            box('inbang', bp(0.04, zMun), bp(0.96, zMun), 0.15, 0.18);                        // 문인방
            for (const f of [fL, fR]) box('inbang', bp(f, zHa + 0.1), bp(f, zMun - 0.09), 0.11, 0.13);   // 문벽선
            box('wall', bp(0.05, (zHa + zMun) / 2), bp(fL - 0.02, (zHa + zMun) / 2), 0.1, zMun - zHa - 0.2);
            box('wall', bp(fR + 0.02, (zHa + zMun) / 2), bp(0.95, (zHa + zMun) / 2), 0.1, zMun - zHa - 0.2);
            const z0 = zHa + 0.1, z1 = zMun - 0.09;
            box('hanji', bp(fL, (z0 + z1) / 2), bp(fR, (z0 + z1) / 2), 0.03, z1 - z0);
            add('sal', bp(0.5, z0), bp(0.5, z1), 0.04);                                        // 두 짝 사이 울거미
            for (let f = fL; f <= fR + 1e-6; f += (fR - fL) / 10) add('sal', bp(f, z0), bp(f, z1), 0.018);   // 넉살 (정사각 격자)
            const cell = (fR - fL) * bw / 10;
            for (let z = z0; z <= z1 + 1e-6; z += cell) add('sal', bp(fL, z), bp(fR, z), 0.018);
            if (zSang - zMun > 0.35) {                                                         // 고창: 문인방과 상인방 사이 가로로 긴 창
              const g0 = zMun + 0.09, g1 = zSang - 0.11;
              box('hanji', bp(0.05, (g0 + g1) / 2), bp(0.95, (g0 + g1) / 2), 0.03, g1 - g0);
              for (let f = 0.05; f <= 0.951; f += 0.06) add('sal', bp(f, g0), bp(f, g1), 0.018);
              add('sal', bp(0.05, (g0 + g1) / 2), bp(0.95, (g0 + g1) / 2), 0.018);
            }
          } else {                                                                             // 머름 + 띠살 쌍창
            box('meoreum', bp(0.04, zHa + 0.15), bp(0.96, zHa + 0.15), 0.12, 0.2);            // 머름 (방바닥~머름대 윗면 약 0.36 m)
            box('inbang', bp(0.04, zHa + 0.3), bp(0.96, zHa + 0.3), 0.14, 0.1);              // 머름대
            const z0 = zHa + 0.36, z1 = zSang - 0.12;
            box('hanji', bp(0.05, (z0 + z1) / 2), bp(0.95, (z0 + z1) / 2), 0.03, z1 - z0);
            for (const f of [0.05, 0.5, 0.95]) add('sal', bp(f, z0), bp(f, z1), 0.045);
            for (let f = 0.05; f <= 0.951; f += 0.035) add('sal', bp(f, z0), bp(f, z1), 0.018);
            for (const zb of [z0 + 0.25, (z0 + z1) / 2, z1 - 0.25]) for (const dz of [-0.05, 0, 0.05]) add('sal', bp(0.05, zb + dz), bp(0.95, zb + dz), 0.018);
          }
        }
      }
      bayN++;
    }
    lastF = i;
  });
  // 종도리 + 평고대 (곡선 전체)
  for (let i = 1; i < n; i++) {
    const p = Q[i - 1], q = Q[i], hp = p.h, hq = q.h; if (isT(p) || isT(q)) continue;
    add('purlin', [p.x, p.y, hp], [q.x, q.y, hq], 0.12);
    for (const sd of [1, -1]) { if (sd === OUT && (isT(p) || isT(q))) continue; add('purlin', at(p, sd, table[i - 1][0][0], table[i - 1][0][1]), at(q, sd, table[i][0][0], table[i][0][1]), 0.06); }
  }

  // ================= 지붕 (서까래·기와·부연·연함·용마루)
  const slope = (i, k) => { const T = table[i]; return (T[k + 1][1] - T[k][1]) / (Math.abs(T[k][0] - T[k + 1][0]) + 1e-6); };
  const steepK = i => { let k = 0; while (k < 39 && slope(i, k) < 1.2) k++; return k; };
  const nrm = (i, k) => { const T = table[i], a = T[Math.max(0, k - 1)], b = T[Math.min(40, k + 1)]; const dl = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dl, dz) || 1; return [dz / L, -dl / L]; };
  const tileP = (i, sd, k, off) => { const [l, z] = table[i][k], [nl, nz] = nrm(i, k); return at(Q[i], sd, l + nl * off, z + nz * off); };
  const roofSides = q => isT(q) ? [IN] : [1, -1];                       // 타워의 바깥쪽 지붕면은 격자가 대신함
  // 팔작 끝: 끝에서 HALF/2 안쪽 구간은 본 지붕을 중도리 선 위로만 (아래는 추녀·선자연 지붕이 덮음)
  const hipOK = i => { const q = Q[i]; return !isT(q) && wall(q) < 0.3 && eTop(q) >= 2.2; };
  const nearHip = i => (hipOK(0) && Q[i].s - Q[0].s < HALF / 2) || (hipOK(n - 1) && Q[n - 1].s - Q[i].s < HALF / 2);
  const k0 = i => { if (!nearHip(i)) return 0; let k = 0; while (k < 40 && table[i][k][0] > HALF / 2) k++; return k; };
  Q.forEach((q, i) => {
    if (isT(q)) return;
    for (const sd of roofSides(q)) { let a = null; for (let k = k0(i); k <= 40; k += 5) { const [l, z] = table[i][k], b = at(q, sd, l, z); if (a) add('rafter', a, b, 0.065); a = b; } }
    if (!nearHip(i)) for (const sd of roofSides(q)) { const [l, z] = table[i][0]; box('buyeon', at(q, sd, l - 0.4, z + 0.1), at(q, sd, l + 0.75, z + 0.24), 0.1, 0.1); }   // 부연
  });
  // 기와: 낮은 구간 양쪽 (타워 몸체 지붕은 레퍼런스처럼 서까래가 드러남)
  for (let i = 1; i < n; i++) if (!isT(Q[i]) && !isT(Q[i - 1])) for (const sd of [1, -1]) {
    const k1 = Math.min(steepK(i - 1), steepK(i));
    for (let k = Math.max(k0(i), k0(i - 1)); k < k1; k++) { const a = tileP(i - 1, sd, k, .3), b = tileP(i, sd, k, .3), c = tileP(i, sd, k + 1, .3), d = tileP(i - 1, sd, k + 1, .3); SURF.tile.push(a, b, c, a, c, d); }
    const [lp, zp] = table[i - 1][0], [lq, zq] = table[i][0];
    box('yeonham', at(Q[i - 1], sd, lp + 0.72, zp + 0.32), at(Q[i], sd, lq + 0.72, zq + 0.32), 0.14, 0.16);
  }
  // 기와골: 암키와 면 위로 수키와 줄을 약 0.3 m마다 (영상 6-2: 암키와 깔고 수키와로 덮음), 처마 끝은 막새
  const mix3 = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  for (let i = 1; i < n; i++) {
    if (isT(Q[i]) || isT(Q[i - 1])) continue;
    const kA = Math.max(k0(i), k0(i - 1)), k1 = Math.min(steepK(i - 1), steepK(i));
    const sA = Q[i - 1].s, sB = Q[i].s, fs = []; for (let t = Math.ceil(sA / 0.3) * 0.3; t < sB; t += 0.3) fs.push((t - sA) / ((sB - sA) || 1));   // 기와 폭 300 mm
    for (const sd of [1, -1]) for (const f of fs) {
      let a = null;
      for (let k = kA; k <= k1; k += 2) { const b = mix3(tileP(i - 1, sd, k, .38), tileP(i, sd, k, .38), f); if (a) add('tileRib', a, b, 0.075); a = b; }
      if (kA === 0) {
        const e = mix3(tileP(i - 1, sd, 0, .38), tileP(i, sd, 0, .38), f), e2 = mix3(tileP(i - 1, sd, 1, .38), tileP(i, sd, 1, .38), f);
        const u = [e[0] - e2[0], e[1] - e2[1], e[2] - e2[2]], L = Math.hypot(...u) || 1;
        add('makse', e, [e[0] + u[0] / L * 0.05, e[1] + u[1] / L * 0.05, e[2] + u[2] / L * 0.05], 0.08);              // 수막새 (원형, 수키와 폭 150)
        const m = mix3(tileP(i - 1, sd, 0, .3), tileP(i, sd, 0, .3), Math.min(1, f + 0.15 / ((sB - sA) || 1)));
        box('makse', m, [m[0] + u[0] / L * 0.04, m[1] + u[1] / L * 0.04, m[2] + u[2] / L * 0.04 - 0.08], 0.2, 0.1);   // 암막새 (드림새)
      }
    }
  }
  // 용마루: 적새 높이 0.5 m + 숫마루장, 낮은 구간 양 끝에서 0.35 m 들림(현수선처럼), 끝에 망와
  { const runs = []; let r0 = -1;
    for (let i = 1; i < n; i++) { const ok = !isT(Q[i - 1]) && !isT(Q[i]) && steepK(i) >= 39; if (ok && r0 < 0) r0 = i - 1; if ((!ok || i === n - 1) && r0 >= 0) { runs.push([r0, ok ? i : i - 1]); r0 = -1; } }
    for (const [a, b] of runs) {
      if (b <= a) continue;
      const lift = i => { const t = (Q[i].s - Q[a].s) / ((Q[b].s - Q[a].s) || 1); return 0.35 * Math.pow(2 * t - 1, 2); };
      for (let i = a + 1; i <= b; i++) { const p = Q[i - 1], q = Q[i];
        box('ridge', [p.x, p.y, p.h + 0.38 + lift(i - 1)], [q.x, q.y, q.h + 0.38 + lift(i)], 0.42, 0.5);
        add('tileRib', [p.x, p.y, p.h + 0.7 + lift(i - 1)], [q.x, q.y, q.h + 0.7 + lift(i)], 0.11); }       // 숫마루장
      for (const [i, j] of [[a, a + 1], [b, b - 1]]) { const q = Q[i], o = Q[j], dx = q.x - o.x, dy = q.y - o.y, L = Math.hypot(dx, dy) || 1;
        box('mangwa', [q.x, q.y, q.h + 0.55 + lift(i)], [q.x + dx / L * 0.08, q.y + dy / L * 0.08, q.h + 0.85 + lift(i)], 0.5, 0.45); }   // 망와
    }
  }
  // 전환 구간: 지붕면이 가파른 곳에 막대 (지붕이 벽이 되는 자리)
  { let layer = 0;
    for (let z = 1.0; z < 30; z += 0.32, layer++) for (let i = layer % 2; i + 2 < n; i += 2) {
      if (isT(Q[i]) || isT(Q[i + 2])) continue;
      const a = latAtZ(i, z), b = latAtZ(i + 2, z);
      if (!a || !b || a[1] < 1.2 || b[1] < 1.2) continue;
      for (const sd of [1, -1]) add('stick', at(Q[i], sd, a[0], z), at(Q[i + 2], sd, b[0], z), 0.055);
    } }

  // ================= 레퍼런스 타워 (컨셉참고_모형.jpg + 컨셉참고_단면.jpg를 그대로)
  //   단면(가로 l, +는 안쪽=IN): 오른쪽 7층 가구식 몸체(기둥 l = 2.3·4.9·7.4·9.3, 처마 끝 11.9),
  //   왼쪽 모래시계 격자 띠(바깥 면 lOut, 안쪽 면 lIn — 안쪽 면은 아래에서 2층 처마로 휘어 내려가 지붕이 벽이 됨)
  //   높이: 층 4.5·8.5·…·24.5, 지붕 30, 꼭대기 39.5 (사용자가 높이를 바꾸면 H/39.5 배로 함께 늘고 줆)
  //   단면도 픽셀을 21.5 px = 1 m로 읽어 옮긴 값. 길이 방향으로는 단면이 일정 (높이가 비탈지면 부채꼴이 되므로)
  if (t0 >= 0) {
    // shortcut: 타워 구간은 h >= 24인 첫 점~마지막 점을 한 덩어리로 봄, 곡선에 타워가 둘 이상이면 하나로 합쳐짐
    const H = Math.max(...tIdx.map(i => Q[i].h)), sc = H / 39.5, Z = z => z * sc;
    const lerpT = (zs, ls) => z => { z /= sc; if (z <= zs[0]) return ls[0] * sc; for (let k = 1; k < zs.length; k++) if (z <= zs[k]) { const t = (z - zs[k - 1]) / (zs[k] - zs[k - 1]); return (ls[k - 1] + (ls[k] - ls[k - 1]) * t) * sc; } return ls[ls.length - 1] * sc; };
    const lOut = lerpT([0, 1.5, 4.5, 8.5, 12.5, 16.5, 19.5, 22, 26, 30, 35, 39.5], [-11.5, -10.2, -9.4, -8.8, -8.0, -6.5, -4.6, -4.9, -7.4, -9.6, -10.8, -11.4]);
    const IN_Z = [3.65, 3.9, 4.4, 5.2, 6.5, 8.5, 12.5, 16.5, 20.5, 24.5, 30, 34.2, 39.5];   // 첫 점 = 2층 처마 끝 (격자가 처마로 내려앉음)
    const lIn = lerpT(IN_Z, [13.4, 11.0, 8.4, 5.6, 2.6, -1.2, -2.6, -0.8, 1.2, 1.6, 2.1, 1.9, -7.9]);
    const zInMin = Z(IN_Z[0]), COLS = [2.3, 4.9, 7.4, 9.3].map(v => v * sc), EDGE = 9.3 * sc, OV = 4.1 * sc, TIP = EDGE + OV, LIFT = 1.5;   // 처마 내밀기 4.1 m (모형 사진 비례), 모서리 들림 1.5 m
    const FL = [4.5, 8.5, 12.5, 16.5, 20.5, 24.5].map(Z), ROOF = Z(30);
    const P = (i, l, z) => at(Q[i], IN, l, z);                                             // l 부호 그대로 (+ 안쪽 몸체, - 바깥 격자)
    const tf = [];  for (let i = t0; i <= t1; i += BAY) tf.push(i); if (tf[tf.length - 1] !== t1) tf.push(t1);   // 몸체 기둥 줄
    const endT = (i, dir, l, z, d) => { const q = Q[i], tx = q.ny * dir, ty = -q.nx * dir, b = P(i, l, z); return [b[0] + tx * d, b[1] + ty * d, z]; };
    const ends = [[t0, t0 === 0 ? -1 : -1], [t1, 1]];

    // --- 몸체: 통기둥 (1층은 필로티처럼 가늘게 드러남) + 층 대들보 + 바닥판 + 바닥 테두리
    for (const i of tf) for (const l of COLS) {
      add('col', P(i, l, 0.2), P(i, l, ROOF - 0.3), 0.15);
      add('stone', P(i, l, 0), P(i, l, 0.25), 0.3);
    }
    for (const z of FL) {
      const full = z >= Z(16) || z <= Z(5);                                                 // 단면도: 2층·5층 위는 격자 바깥 면까지, 3·4층은 아트리움 쪽이 비어 있음
      const l0 = z => (full ? lOut(z) + 0.35 : Math.max(lIn(z), lOut(z) + 0.35) + 0.1);
      for (const i of tf) { add('beam', P(i, l0(z), z - 0.15), P(i, EDGE, z - 0.15), 0.17); add('steel', P(i, EDGE, z - 0.35), P(i, EDGE, z + 0.05), 0.2); }
      for (let j = 1; j < tf.length; j++) {
        const a = tf[j - 1], b = tf[j], la = l0(z), lc = (la + EDGE) / 2, w = EDGE - la;
        for (let i = a; i < b; i++) box('slab', P(i, lc, z), P(i + 1, lc, z), w, 0.22);                 // CLT 바닥
        box('changbang', P(a, EDGE, z - 0.3), P(b, EDGE, z - 0.3), 0.18, 0.3);                           // 바닥 테두리 보
      }
    }
    // --- 층마다 처마 (안쪽 면 + 양 끝면을 감쌈, 모서리 들림) — 2~7층 + 지붕(30 m)
    const eaveZ = [...FL, ROOF];
    for (const z of eaveZ) {
      const lift = i => LIFT * Math.pow(Math.max(0, 1 - Math.min(Q[i].s - Q[t0].s, Q[t1].s - Q[i].s) / 8), 2);
      let prev = null, pb = null, pt = null;
      const up = (v, o) => [v[0], v[1], v[2] + o];
      for (let i = t0; i <= t1; i++) {
        const tip = P(i, TIP + 0.8 * lift(i) / LIFT, z - 0.85 + lift(i)), bs = P(i, EDGE - 0.6, z + 0.15);
        if (pb) {
          SURF.tile.push(up(pb, .2), up(bs, .2), up(tip, .2), up(pb, .2), up(tip, .2), up(pt, .2));                    // 암키와 면
          for (const f of [0, 0.5]) add('tileRib', up(mix3(pb, bs, f), .3), up(mix3(pt, tip, f), .3), 0.07);          // 수키와 골 (약 0.22 m마다)
          add('makse', up(mix3(pt, tip, .25), .25), up(mix3(pt, tip, .25), .1), 0.08);                                // 막새
          box('ridge', up(pb, .32), up(bs, .32), 0.3, 0.3);                                                          // 벽에 붙는 마루 (적새)
        }
        pb = bs; pt = tip;
        add('rafter', P(i, EDGE - 0.6, z + 0.15), tip, 0.075);                              // 서까래
        box('buyeon', P(i, TIP + 0.8 * lift(i) / LIFT - 0.3, z - 0.72 + lift(i)), P(i, TIP + 0.8 * lift(i) / LIFT + 1.0, z - 0.52 + lift(i) * 1.1), 0.09, 0.09);   // 부연
        if (prev) add('purlin', prev, tip, 0.07);                                           // 평고대
        prev = tip;
      }
      for (const [i, dir] of ends) {                                                         // 끝면 처마: 몸체 폭(lIn~처마 끝)만큼 부채꼴로 돌아감
        const lA = Math.max(lIn(z), lOut(z) + 1), steps = Math.max(4, Math.round((TIP - lA) / 0.35));
        let pv = null, pB = null;
        for (let k = 0; k <= steps; k++) {
          const l = lA + (TIP - lA) * k / steps, u = k / steps, lf = LIFT * u * u;
          const base = endT(i, dir, l, z + 0.15, -0.6), tip = endT(i, dir, l, z - 0.85 + lf, OV + 0.8 * u * u);
          if (pB) { const o = 0.2, U = v => [v[0], v[1], v[2] + o]; SURF.tile.push(U(pB), U(base), U(tip), U(pB), U(tip), U(pv)); add('tileRib', [base[0], base[1], base[2] + .3], [tip[0], tip[1], tip[2] + .3], 0.07); box('ridge', [pB[0], pB[1], pB[2] + .32], [base[0], base[1], base[2] + .32], 0.3, 0.3); }
          pB = base;
          if (k === steps) {                                                                 // 모서리: 추녀(굵은 사선재) + 추녀마루 + 망와
            const cb = P(i, EDGE - 0.6, z + 0.15), ct = P(i, TIP + 0.8 * lift(i) / LIFT, z - 0.85 + lift(i)), cB = endT(i, dir, EDGE - 0.6, z + 0.15, -0.6);
            const c0 = mix3(cb, cB, 0.5), c1 = mix3(ct, tip, 0.5), c2 = [c1[0] + (c1[0] - c0[0]) * 0.12, c1[1] + (c1[1] - c0[1]) * 0.12, c1[2] + 0.35];
            add('hip', c0, c2, 0.14);                                                         // 추녀
            box('ridge', [c0[0], c0[1], c0[2] + .45], [c2[0], c2[1], c2[2] + .4], 0.32, 0.34);   // 추녀마루
            box('mangwa', [c2[0], c2[1], c2[2] + .55], [c2[0] + (c2[0] - c0[0]) * 0.02, c2[1] + (c2[1] - c0[1]) * 0.02, c2[2] + .85], 0.4, 0.4);   // 망와
          }
          add('rafter', base, tip, 0.075); box('buyeon', [tip[0], tip[1], tip[2] + 0.1], endT(i, dir, l, z - 0.62 + lf * 1.1, OV + 0.8 * u * u + 1.0), 0.09, 0.09); if (pv) add('purlin', pv, tip, 0.07); pv = tip;
        }
      }
      // 난간 (층 처마 위)
      if (z < ROOF) { let pr = null; for (let i = t0; i <= t1; i += 2) { const r = P(i, EDGE + 0.5, z + 1.0); add('rail', P(i, EDGE + 0.5, z + 0.1), r, 0.035); if (pr) add('rail', pr, r, 0.035); pr = r; } }
    }
    // 지붕(30 m): 처마에서 격자 안쪽 면까지 완만하게 오르는 서까래
    { let pa = null, pc = null;
      for (let i = t0; i <= t1; i++) {
        const a = P(i, EDGE - 0.6, ROOF + 0.15), c = P(i, lIn(ROOF + 1.2) + 0.2, ROOF + 1.2);
        add('rafter', a, c, 0.06);
        if (pa) { const U = v => [v[0], v[1], v[2] + .2]; SURF.tile.push(U(pa), U(a), U(c), U(pa), U(c), U(pc));
          add('tileRib', [a[0], a[1], a[2] + .3], [c[0], c[1], c[2] + .3], 0.07);
          box('ridge', [pc[0], pc[1], pc[2] + .4], [c[0], c[1], c[2] + .4], 0.42, 0.5); }                         // 용마루 (격자에 닿는 꼭대기)
        pa = a; pc = c;
      } }

    // --- 격자: 가는 수평재를 0.3 m마다 엇갈려 쌓음 (바깥 면 + 안쪽 면), 세로재 4칸마다
    const dz = 0.3 * sc;
    let layer = 0;
    for (let z = 0.3; z <= H + 1e-6; z += dz, layer++) {
      const hasIn = z >= zInMin && z <= Z(39.5) - 0.5;
      for (let i = t0 - (layer % 2); i < t1; i += 2) {
        const i1 = Math.max(t0, i), i2 = Math.min(t1, i + 2); if (i2 <= i1) continue;
        add('stick', P(i1, lOut(z), z), P(i2, lOut(z), z), 0.055);
      }
      // 끝면: 안쪽 면 ~ 바깥 면을 가로지르는 수평재 (모형 사진 앞면처럼 휘어 내려오는 격자 면)
      if (hasIn) for (const [i, dir] of ends) {
        const a = lOut(z), b = lIn(z), m = Math.max(2, Math.round(Math.abs(b - a) / 1.4));
        const sk = 0.15 + 5.5 * sc * Math.pow(Math.max(0, (Z(9) - z) / Z(9)), 2) + 1.2 * sc * Math.pow(Math.max(0, (z - Z(30)) / Z(9.5)), 1.5);   // 아래 치마 + 위 벌어짐
        for (let k = -(layer % 2) * 0.5; k < m; k += 1) { const f0 = Math.max(0, k / m), f1 = Math.min(1, (k + 1) / m); if (f1 > f0) add('stick', endT(i, dir, a + (b - a) * f0, z, sk), endT(i, dir, a + (b - a) * f1, z, sk), 0.055); }
      }
    }
    { const zA = zInMin, zB = Z(39.5) - 0.5, st = 0.3 * sc; let acc = 0, nx = 0, k = 0, pl = lIn(zA), pz = zA;
      for (let z = zA; z <= zB + 1e-6; z += 0.02) {
        const l = lIn(z); acc += Math.hypot(l - pl, z - pz); pl = l; pz = z;
        if (acc < nx) continue; nx += st; k++;
        for (let i = t0 - (k % 2); i < t1; i += 2) { const i1 = Math.max(t0, i), i2 = Math.min(t1, i + 2); if (i2 > i1) add('stick', P(i1, l, z), P(i2, l, z), 0.055); }
      } }
    for (let i = t0; i <= t1; i += 2) {
      let a = null, b2 = null;
      for (let z = 0; z <= H + 1.5 * sc; z += 0.8) {
        const zz = Math.min(z, H), o = P(i, lOut(zz), z); if (a) add('tcol', a, o, 0.08); a = o;
        if (z >= zInMin && z <= Z(39.5) - 0.5) { const w = P(i, lIn(z), z); if (b2) add('tcol', b2, w, 0.07); b2 = w; } else b2 = null;
      }
    }
    // 격자 꼭대기 테두리 (꼭대기는 열림)
    { let pr = null; for (let i = t0; i <= t1; i += 2) { const r = P(i, lOut(H), H + 0.2); if (pr) add('purlin', pr, r, 0.1); pr = r; } }

    // --- 아트리움 가지형 버팀대 (단면도 2~5층 사이 나무 같은 사재)
    for (let j = 0; j < tf.length; j++) {
      const i = tf[j], root = P(i, -3.2 * sc, 0.3), fork = P(i, -2.6 * sc, Z(7));
      add('brace', root, fork, 0.16);
      for (const [zz, side] of [[Z(11), 'out'], [Z(13.5), 'in'], [Z(16.3), 'out'], [Z(16.3), 'in']]) {
        const l = side === 'out' ? lOut(zz) + 0.4 : Math.max(lIn(zz), -1) - 0.2; add('brace', fork, P(i, l, zz), 0.1);
      }
      add('steel', [fork[0], fork[1], fork[2] - 0.25], [fork[0], fork[1], fork[2] + 0.25], 0.22);
    }
  }

  // ================= 양 끝: 기와지붕 끝은 팔작, 타워·벽 끝은 박공
  for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
    const q = Q[i], tx = q.ny * dir, ty = -q.nx * dir, sh = (pt, d) => [pt[0] + tx * d, pt[1] + ty * d, pt[2]];
    if (isT(q)) continue;                                                                       // 타워 끝은 격자가 감쌈
    const zMid = latInv(i, HALF / 2) || eTop(q) + 1, z0e = table[i][0][1];
    if (wall(q) < 0.3 && eTop(q) >= 2.2) {
      const E = u => { const a = Math.abs(u), o = OVER + 0.35 * (1 - a * a); return [q.x + q.nx * u * Lm + tx * o, q.y + q.ny * u * Lm + ty * o, z0e + 0.6 * a * a]; };   // 끝 처마선 (안허리 0.35 m)
      const In = u => [q.x + q.nx * u * HALF / 2 - tx * HALF / 2, q.y + q.ny * u * HALF / 2 - ty * HALF / 2, zMid + 0.1];                                   // 중도리 선에서 본 지붕과 만남
      let prev = null;
      for (let u = -1; u <= 1.0001; u += 1 / 14) {
        const e = E(u), inn = In(clamp(u, -1, 1));
        add('rafter', e, inn, 0.065);                                                          // 선자연
        if (prev) { add('purlin', prev[0], e, 0.06); const o = 0.3; SURF.tile.push([prev[0][0], prev[0][1], prev[0][2] + o], [e[0], e[1], e[2] + o], [inn[0], inn[1], inn[2] + o], [prev[0][0], prev[0][1], prev[0][2] + o], [inn[0], inn[1], inn[2] + o], [prev[1][0], prev[1][1], prev[1][2] + o]); }
        prev = [e, inn];
      }
      for (const sd of [1, -1]) {
        const C = E(sd), H0 = In(sd);
        add('hip', [C[0] + (C[0] - H0[0]) * 0.08, C[1] + (C[1] - H0[1]) * 0.08, C[2] - 0.1], H0, 0.15);   // 추녀
        box('sarae', C, [C[0] + (C[0] - H0[0]) * 0.18, C[1] + (C[1] - H0[1]) * 0.18, C[2] + 0.45], 0.16, 0.16);
        box('ridge', [C[0], C[1], C[2] + 0.5], [H0[0], H0[1], H0[2] + 0.55], 0.3, 0.32);                                 // 추녀마루
        box('mangwa', [C[0], C[1], C[2] + 0.6], [C[0] + (C[0] - H0[0]) * 0.03, C[1] + (C[1] - H0[1]) * 0.03, C[2] + 0.85], 0.34, 0.3);  // 끝 망와   // 사래
        for (let k = 0; k < 40; k += 4) if (table[i][k][0] <= HALF / 2 + 0.1) box('bakgong', sh(at(q, sd, table[i][k][0], table[i][k][1] + 0.25), -HALF / 2), sh(at(q, sd, table[i][k + 4][0], table[i][k + 4][1] + 0.25), -HALF / 2), 0.07, 0.4);
        for (let l = 0.15; l < HALF / 2; l += 0.2) { const zt = latInv(i, l); if (zt) add('pungpan', sh(at(q, sd, l, zMid + 0.35), -HALF / 2), sh(at(q, sd, l, zt - 0.1), -HALF / 2), 0.03); }   // 합각
      }
    } else {
      for (const sd of [1, -1]) {
        for (let k = 0; k < 40; k += 4) box('bakgong', sh(at(q, sd, table[i][k][0], table[i][k][1] + 0.25), 0.5), sh(at(q, sd, table[i][k + 4][0], table[i][k + 4][1] + 0.25), 0.5), 0.07, 0.45);
        for (let l = 0.15; l < HALF; l += 0.22) { const zt = latInv(i, l); if (zt) add('pungpan', sh(at(q, sd, l, eTop(q)), 0.35), sh(at(q, sd, l, zt - 0.1), 0.35), 0.03); }
      }
    }
  }

  // ================= 기단 구간 + 건축면적
  const stoneStrips = []; let cur = [];
  Q.forEach(q => { if (!isT(q) && eTop(q) >= 2.2) cur.push(q); else { if (cur.length > 2) stoneStrips.push(cur); cur = []; } });
  if (cur.length > 2) stoneStrips.push(cur);
  let area = 0;
  for (let i = 1; i < n; i++) { const q = Q[i], ds = q.s - Q[i - 1].s; area += ds * (isT(q) ? 9.9 + 11.9 : 2 * Lm); }
  return {R, B, SURF, Q, stoneStrips, area};
}

// ================= 층층 처마 목조 타워 (곡선 없이 반듯한 직사각형) — 2026-11-28 사용자: "파라메트릭은 빼자"
//   한옥 켜를 층마다 쌓음: 기단·주초 → 기둥 → 창방·장혀·보 → 바닥 → 창호(한지) → 서까래 → 기와·수키와·막새 → 마루·추녀·망와
//   o = {c:[x,y], u:[ux,uy] 긴 방향, W 긴 변, D 짧은 변, N 층수, FH 층고, OV 처마 내밀기}
export function tower(o) {
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, W, D, N, FH, OV} = o, v = [-u[1], u[0]], LIFT = 0.9;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const nb = L => Math.max(1, Math.round(L / (o.BAY || 3.6))), grid = L => Array.from({length: nb(L) + 1}, (_, i) => -L / 2 + L * i / nb(L));   // 칸 약 3.6 m
  const A = grid(W), Bc = grid(D), ZT = N * FH;
  const hR = k => k < (o.hideR || 0), hL = k => k < (o.hideL || 0);   // 이웃 덩어리와 맞닿은 +u / -u 면: 그 층까지는 벽·처마 없음
  // 기단(장대석 2단) + 주초 + 통기둥
  box('stone', pt(-W / 2 - 1.6, 0, 0.2), pt(W / 2 + 1.6, 0, 0.2), D + 3.2, 0.4);
  box('stone', pt(-W / 2 - 1.2, 0, 0.6), pt(W / 2 + 1.2, 0, 0.6), D + 2.4, 0.4);
  for (const a of A) for (const b of Bc) { add('stone', pt(a, b, 0.8), pt(a, b, 1.0), 0.28); add('col', pt(a, b, 1.0), pt(a, b, ZT + 0.2), 0.17); }
  // 네 면 (a0,b0)->(a1,b1), 바깥 법선 (na,nb)
  const sides = [[-W / 2, -D / 2, W / 2, -D / 2, 0, -1], [W / 2, -D / 2, W / 2, D / 2, 1, 0], [W / 2, D / 2, -W / 2, D / 2, 0, 1], [-W / 2, D / 2, -W / 2, -D / 2, -1, 0]];
  for (let k = 0; k < N; k++) {
    const z = 1.0 + k * FH, zt = z + FH;
    if (k > 0) box('slab', pt(-W / 2, 0, z), pt(W / 2, 0, z), D, 0.25);                                   // 마루
    for (const [si, [A0s, B0s, A1s, B1s]] of sides.entries()) {
      if ((si === 1 && hR(k)) || (si === 3 && hL(k))) continue;
      const AR = o.arcade && k === 0 ? o.arcade : 0;   // 2026-11-29 GPT 업데이트: 1층 인사동길(남) 쪽은 깊은 처마 밑 회랑, 가게 벽은 안으로
      let a0 = A0s, b0 = B0s, a1 = A1s, b1 = B1s;
      if (AR) { if (si === 0) { b0 += AR; b1 += AR; } if (si === 1) b0 += AR; if (si === 3) b1 += AR; }
      box('changbang', pt(a0, b0, zt - 0.45), pt(a1, b1, zt - 0.45), 0.2, 0.26);                          // 창방
      box('jangyeo', pt(a0, b0, zt - 0.05), pt(a1, b1, zt - 0.05), 0.12, 0.18);                            // 장혀
      const n = (o.openTop && k === N - 1) ? 0 : nb(Math.hypot(a1 - a0, b1 - b0));   // 2026-11-30 하늘 대청: 맨 위층은 벽 없이 기둥만 (사방이 트인 마루)
      for (let j = 0; j < n; j++) {                                                                       // 칸마다 하방·머름·한지 창호
        const f = (j + 0.5) / n, m = [a0 + (a1 - a0) * f, b0 + (b1 - b0) * f], hl = [(a1 - a0) / (2 * n) * 0.92, (b1 - b0) / (2 * n) * 0.92];
        const P0 = z2 => pt(m[0] - hl[0], m[1] - hl[1], z2), P1 = z2 => pt(m[0] + hl[0], m[1] + hl[1], z2);
        if (o.glassGF && k === 0) { box('inbang', P0(z + 0.12), P1(z + 0.12), 0.12, 0.16); box('glass', P0((z + 0.2 + zt - 0.55) / 2), P1((z + 0.2 + zt - 0.55) / 2), 0.04, zt - 0.55 - z - 0.2); continue; }   // 2026-11-30 레퍼런스: 1층은 나무 기둥 사이 통유리 (가게 안이 길에서 보임)
        box('inbang', P0(z + 0.15), P1(z + 0.15), 0.16, 0.22);                                             // 하방
        box('meoreum', P0(z + 0.45), P1(z + 0.45), 0.1, 0.4);                                              // 머름
        box('hanji', P0((z + 0.7 + zt - 0.6) / 2), P1((z + 0.7 + zt - 0.6) / 2), 0.05, zt - 0.6 - z - 0.7);  // 창호지
        for (let s = 1; s < 4; s++) { const g = s / 4; add('sal', pt(m[0] + hl[0] * (2 * g - 1), m[1] + hl[1] * (2 * g - 1), z + 0.7), pt(m[0] + hl[0] * (2 * g - 1), m[1] + hl[1] * (2 * g - 1), zt - 0.6), 0.025); }   // 살
      }
    }
    // 처마: 층마다 네 면을 두르는 겹처마 (모서리는 선자연처럼 부채꼴 + 추녀), 맨 위층은 아래 지붕이 받음
    // 2026-11-30 점검: 옆 단이 낮은 데크면 맨 위층 처마(3.0 m 내밈, 끝 0.55 m 처짐)가 데크 바닥 위 약 2.1 m까지 내려옴 → 2.4 m 내밈 + 0.25 m 처짐 (약 2.4 m 확보)
    const lowNb = (o.hideR && o.hideR < N) || (o.hideL && o.hideL < N), lowTop = k === N - 1 && lowNb;
    if (!(o.eaveMax && zt + 1.3 > o.eaveMax)) eave(zt + 0.1, k === N - 1 && !lowTop ? OV + 0.6 : OV, false, k, lowTop ? 0.25 : 0.55);   // 한 장 지붕(spine) 밑에 닿는 층 처마는 생략
  }
  // 2026-11-28 사용자: 낮은 덩어리 지붕은 "베란다처럼" → 지붕 대신 마루 데크 + 계자난간 (옆 높은 덩어리 처마가 그 위를 덮음)
  if (o.deck) {
    const zd = ZT + 0.75;
    box('slab', pt(-W / 2, 0, zd - 0.12), pt(W / 2, 0, zd - 0.12), D, 0.24);                                // 데크 받침
    for (let b = -D / 2 + 0.15; b < D / 2; b += 0.3) box('boaji', pt(-W / 2, b, zd + 0.02), pt(W / 2, b, zd + 0.02), 0.26, 0.05);   // 우물마루 널
    for (const [si, [a0, b0, a1, b1]] of sides.entries()) {
      if ((si === 1 && hR(N - 1)) || (si === 3 && hL(N - 1))) continue;                                  // 높은 이웃 벽 쪽은 난간 없음
      if (si === 1 && o.cutR) {   // 계단이 올라오는 곳은 난간을 열어 둠: 두 토막으로 나눠 그림
        for (const [q0, q1] of [[b0, o.cutR[0]], [o.cutR[1], b1]]) { const nn = Math.max(1, Math.round((q1 - q0) / 1.2)); for (let j = 0; j <= nn; j++) { const q = pt(a0, q0 + (q1 - q0) * j / nn, zd); add('rail', q, up(q, 1.0), 0.06); } for (const h of [0.15, 0.55, 1.0]) box('rail', pt(a0, q0, zd + h), pt(a0, q1, zd + h), h === 1.0 ? 0.14 : 0.07, h === 1.0 ? 0.1 : 0.06); }
        continue;
      }
      const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(2, Math.round(L / 1.2));
      for (let j = 0; j <= n; j++) { const f = j / n, q = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, zd); add('rail', q, up(q, 1.0), 0.06); }   // 난간 기둥
      for (const h of [0.15, 0.55, 1.0]) box('rail', pt(a0, b0, zd + h), pt(a1, b1, zd + h), h === 1.0 ? 0.14 : 0.07, h === 1.0 ? 0.1 : 0.06);   // 하엽·돌란대
      for (let j = 0; j < n * 3; j++) { const f = (j + 0.5) / (n * 3), q = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, zd + 0.15); add('sal', q, up(q, 0.4), 0.025); }   // 난간 살
    }
    if (!o.sw) return {R, B, SURF, Q: [], stoneStrips: [], area: (W + 2 * OV) * (D + 2 * OV)};
  }
  if (o.noRoof) return {R, B, SURF, Q: [], stoneStrips: [], area: (W + 2 * OV) * (D + 2 * OV)};   // 위는 spine() 한 지붕이 덮음
  // 2026-11-28 밤 사용자 스케치: 지붕 단면이 한쪽 가장자리에서 뿔처럼 솟고 반대로 길게 휘어 내려감, 덩어리마다 방향이 번갈아 (sw = +1 북쪽이 솟음, −1 남쪽)
  if (o.sw) {
    const sg = o.sw, HP = o.HP || 4.2, OVE = 1.2, y0 = -(D / 2 + 2.4), y1 = D / 2 + (o.TAIL || 6), yp = D / 2 * 0.55;
    const zb = ZT + (o.deck ? 3.55 : 1.0), AE = W / 2 + OVE;
    const prof = y => y <= yp ? HP * Math.pow((y - y0) / (yp - y0), 2.2) : -0.6 + (HP + 0.6) * Math.pow(1 - (y - yp) / (y1 - yp), 3);   // 완만히 오르다 뿔, 뿔에서 가파르게 떨어져 길게 펴짐
    const RZ = (a, y, d = 0) => pt(a, sg * y, zb + prof(y) + 0.9 * Math.pow(Math.abs(a) / AE, 4) + d);   // 양 끝 앙곡
    const NY = 32, NA = Math.ceil(2 * AE / 0.4), Ys = Array.from({length: NY + 1}, (_, j) => y0 + (y1 - y0) * j / NY), As = Array.from({length: NA + 1}, (_, i) => -AE + 2 * AE * i / NA);
    for (let i = 0; i < NA; i++) for (let j = 0; j < NY; j++) for (const d of [0, -0.32]) {
      const a = RZ(As[i], Ys[j], d), b = RZ(As[i + 1], Ys[j], d), cc = RZ(As[i + 1], Ys[j + 1], d), e = RZ(As[i], Ys[j + 1], d); SURF.tile.push(a, b, cc, a, cc, e); }
    for (const a of [-AE, AE]) for (let j = 0; j < NY; j++) { const p1 = RZ(a, Ys[j]), p2 = RZ(a, Ys[j + 1]); SURF.tile.push(p1, p2, up(p2, -.32), p1, up(p2, -.32), up(p1, -.32)); }   // 끝 단면 두께
    for (let i = 0; i <= NA; i++) { for (let j = 0; j < NY; j++) add('tileRib', RZ(As[i], Ys[j], .1), RZ(As[i], Ys[j + 1], .1), 0.06);   // 수키와 골 (단면 따라)
      for (const y of [y0, y1]) add('makse', RZ(As[i], y, .1), RZ(As[i], y, -.15), 0.09); }
    for (let i = 0; i < NA; i++) { box('ridge', RZ(As[i], yp, .3), RZ(As[i + 1], yp, .3), 0.45, 0.55);                          // 뿔 용마루
      for (const y of [y0, y1]) box('ridge', RZ(As[i], y, -.15), RZ(As[i + 1], y, -.15), 0.16, 0.45); }                       // 처마 끝
    for (const a of [-AE, AE]) box('mangwa', RZ(a, yp, .6), RZ(a, yp, 1.3), 0.55, 0.55);
    // 받침: 베란다면 데크 둘레 기둥으로 띄우고, 아니면 맨 위층 위 다락을 세로 살로 닫음
    if (o.deck) { for (const a of A) for (const b of [-D / 2, D / 2]) { const y = sg * b, q = pt(a, b, ZT + 0.75); add('col', q, [q[0], q[1], zb + prof(y) + 0.9 * Math.pow(Math.abs(a) / AE, 4) - 0.35], 0.16); } }
    else for (const a of [-W / 2, W / 2]) for (let b = -D / 2; b <= D / 2 + 1e-6; b += 0.45) { const y = sg * b, q = pt(a, b, ZT + 0.6); add('sal', q, [q[0], q[1], zb + prof(y) + 0.9 * Math.pow(Math.abs(a) / AE, 4) - 0.35], 0.04); }
    return {R, B, SURF, Q: [], stoneStrips: [], area: (W + 2 * OVE) * (y1 - y0), top: zb + HP + 1.3 + 0.9};
  }
  // 맨 위: 우진각 기와지붕 + 용마루 (긴 쪽을 따라 용마루, 폭이 깊이보다 좁으면 90° 돌림)
  const WW = Math.max(W, D), DD = Math.min(W, D), q = W >= D ? pt : (a, b, z) => pt(-b, a, z);
  const zb = ZT + 1.3, rh = DD / 2 * (o.RP || 0.62), half = WW / 2 - DD / 2, top = [q(-half, 0, zb + rh), q(half, 0, zb + rh)];
  const C4 = [q(-WW / 2 - 0.3, -DD / 2 - 0.3, zb), q(WW / 2 + 0.3, -DD / 2 - 0.3, zb), q(WW / 2 + 0.3, DD / 2 + 0.3, zb), q(-WW / 2 - 0.3, DD / 2 + 0.3, zb)];
  const T = (a, b, cc) => SURF.tile.push(up(a, .05), up(b, .05), up(cc, .05));
  T(C4[0], C4[1], top[1]); T(C4[0], top[1], top[0]); T(C4[2], C4[3], top[0]); T(C4[2], top[0], top[1]); T(C4[1], C4[2], top[1]); T(C4[3], C4[0], top[0]);
  for (let s = -WW / 2 + 0.3; s < WW / 2; s += 0.3) for (const sg of [-1, 1]) {                           // 수키와 골 (긴 면)
    const b0 = sg * (DD / 2 + 0.3), lim = Math.abs(s) > half ? (WW / 2 - Math.abs(s)) / (DD / 2) : 1;
    const p0 = q(s, b0, zb), p1 = q(s, b0 * (1 - lim), zb + rh * lim); add('tileRib', up(p0, .14), up(p1, .14), 0.065);
  }
  box('ridge', up(top[0], .25), up(top[1], .25), 0.45, 0.5);                                               // 용마루
  for (const e of top) box('mangwa', up(e, .5), up(e, .85), 0.5, 0.45);
  for (let j = 0; j < 4; j++) box('ridge', up(C4[j], .2), up(top[j === 0 || j === 3 ? 0 : 1], .25), 0.32, 0.34);   // 추녀마루
  return {R, B, SURF, Q: [], stoneStrips: [], area: (W + 2 * OV) * (D + 2 * OV)};

  function eave(z0, ov, rail, k, drop = 0.55) {
    for (const [si, [a0, b0, a1, b1, na, nb]] of sides.entries()) {
      if ((si === 1 && hR(k)) || (si === 3 && hL(k))) continue;
      const sH = si === 0 ? hL(k) : si === 2 ? hR(k) : false, eH = si === 0 ? hR(k) : si === 2 ? hL(k) : false;   // 맞닿은 끝은 처마를 끊음
      const L = Math.hypot(a1 - a0, b1 - b0), ta = (a1 - a0) / L, tb = (b1 - b0) / L;
      let pb = null, pt2 = null;
      for (let t = sH ? 0 : -ov; t <= (eH ? L : L + ov) + 1e-6; t += 0.4) {
        if (si === 1 && o.cutR && k === N - 1) { const bb = b0 + tb * t; if (bb > o.cutR[0] && bb < o.cutR[1]) { pb = null; continue; } }   // 2026-11-30 하늘 골목 계단이 지나는 곳은 처마를 끊음
        const tc = Math.max(0, Math.min(L, t)), e = Math.min(sH ? 99 : t + ov, eH ? 99 : L + ov - t), lf = LIFT * Math.pow(Math.max(0, 1 - e / 4), 2);
        const base = pt(a0 + ta * tc + na * 0.3, b0 + tb * tc + nb * 0.3, z0 + 0.6);
        const tip = pt(a0 + ta * t + na * (ov + 0.4 * lf / LIFT), b0 + tb * t + nb * (ov + 0.4 * lf / LIFT), z0 - drop + lf);
        add('rafter', base, tip, 0.07);
        if (pb) { SURF.tile.push(up(pb, .2), up(base, .2), up(tip, .2), up(pb, .2), up(tip, .2), up(pt2, .2));
          add('tileRib', up(pb, .28), up(pt2, .28), 0.065); add('purlin', pt2, tip, 0.07);
          if (tc > 0 && tc < L) box('ridge', up(pb, .3), up(base, .3), 0.28, 0.28); }                        // 벽에 붙는 마루
        add('makse', up(tip, .28), up(tip, .1), 0.08);
        pb = base; pt2 = tip;
      }
      // 모서리 추녀 + 추녀마루 + 망와 (끝 꼭짓점 a1,b1 쪽)
      if (eH) continue;
      const cA = a1 + (na + ta) * (ov + 0.4), cB = b1 + (nb + tb) * (ov + 0.4), cz = z0 - drop + LIFT + 0.15;
      const cb = pt(a1 + na * 0.3 + ta * 0.3, b1 + nb * 0.3 + tb * 0.3, z0 + 0.6), ct = pt(cA, cB, cz);
      add('hip', cb, ct, 0.14); box('ridge', up(cb, .45), up(ct, .4), 0.3, 0.32);
      { const pa = -(nb + tb) * 0.16, pbb = (na + ta) * 0.16; box('mangwa', pt(cA - pa, cB - pbb, cz + 0.68), pt(cA + pa, cB + pbb, cz + 0.68), 0.09, 0.42); }   // 망와: 추녀 끝에 바깥을 보고 선 얇은 기와판
      if (rail) { let pr = null; for (let t = 0; t <= L + 1e-6; t += L / 6) { const r = pt(a0 + ta * t + na * (ov - 0.6), b0 + tb * t + nb * (ov - 0.6), z0 + 1.6); add('rail', up(r, -0.9), r, 0.035); if (pr) add('rail', pr, r, 0.035); pr = r; } }
    }
  }
}

// ================= 휘어 솟는 한 지붕 (2026-11-28 사용자 레퍼런스: 긴 낮은 처마가 한쪽에서 뿔처럼 휘어 솟는 단면)
//   동쪽(+u, 인사동길) 2층 한옥 높이로 낮게 깔린 기와지붕이 서쪽으로 가며 오목하게 휘어 올라 대지 밖 하늘로 뿔처럼 뻗음.
//   지붕 아래 층은 지붕 높이만큼 쌓이고 (동 2층 → 서 6층), 층 위 빈 곳은 세로 살(루버)로 지붕까지 닫음.
//   o = {c, u, W, D, FH, OV, H0 낮은 처마 높이, PK 뿔 끝 높이, EXT 뿔이 서쪽 벽 밖으로 뻗는 길이, X0 오르기 시작하는 곳(동쪽에서 비율)}
export function swoop(o) {
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, W, D, FH, OV} = o, v = [-u[1], u[0]];
  const H0 = o.H0 || 7.6, PK = o.PK || 30, EXT = o.EXT ?? 7, X0 = o.X0 ?? 0.42, P = o.POW || 2.4, RH = o.RH || 2.7;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const sW = -W / 2 - EXT, sE = W / 2 + OV, L0 = W * (1 - X0), tEnd = 1 + EXT / L0;
  const A = PK - H0, Kc = A / Math.pow(tEnd, P);                                        // 뿔 끝에서 정확히 PK
  const t = s => Math.max(0, (W / 2 - W * X0 - s) / L0);
  const eaveZ = s => H0 + Kc * Math.pow(t(s), P) + 0.9 * Math.pow(Math.max(0, 1 - (sE - s) / 5), 2);   // 동쪽 끝 모서리 앙곡
  const hw = s => s >= -W / 2 ? D / 2 + OV : (D / 2 + OV) * (1 - 0.8 * Math.pow((-W / 2 - s) / EXT, 1.3));   // 뿔로 가며 폭이 가늘어짐
  const rh = s => (s > sE - (D / 2 + OV) ? Math.max(0.05, (sE - s) / (D / 2 + OV)) : 1) * RH * hw(s) / (D / 2 + OV);   // 동쪽 끝은 우진각처럼 내려앉음
  const FR = [-1, -0.7, -0.4, -0.15, 0, 0.15, 0.4, 0.7, 1];
  const roofZ = (s, f) => eaveZ(s) + rh(s) * Math.pow(1 - Math.abs(f), 1.5);           // 가로 단면도 오목 (한옥 물매)
  const RP = (s, f) => pt(s, f * hw(s), roofZ(s, f));
  // 지붕 면 + 수키와 골 + 막새 + 용마루
  const SS = []; for (let s = sW; s < sE; s += 0.45) SS.push(s); SS.push(sE);
  for (let i = 1; i < SS.length; i++) {
    const s0 = SS[i - 1], s1 = SS[i];
    for (let j = 1; j < FR.length; j++) { const a = RP(s0, FR[j - 1]), b = RP(s1, FR[j - 1]), cc = RP(s1, FR[j]), d = RP(s0, FR[j]); SURF.tile.push(a, b, cc, a, cc, d); }
    for (let j = 1; j < FR.length; j++) add('tileRib', up(RP(s1, FR[j - 1]), .1), up(RP(s1, FR[j]), .1), 0.06);
    for (const f of [-1, 1]) add('makse', up(RP(s1, f), .1), up(RP(s1, f), -.1), 0.08);
    box('ridge', up(RP(s0, 0), .2), up(RP(s1, 0), .2), 0.4, 0.45);
  }
  for (const f of [-1, 1]) for (let i = 1; i < SS.length; i++) add('purlin', up(RP(SS[i - 1], f), -.15), up(RP(SS[i], f), -.15), 0.09);   // 처마 도리
  // 동쪽 끝면(우진각 끝): 기와 부채
  for (let j = 1; j < FR.length; j++) { const a = RP(sE, FR[j - 1]), b = RP(sE, FR[j]), m = pt(sE + 0.3, 0, eaveZ(sE)); SURF.tile.push(a, b, m); }
  box('mangwa', up(RP(sW, 0), .4), up(RP(sW, 0), 1.2), 0.5, 0.5);                    // 뿔 끝 망와
  // 하이브리드 구조: 칸마다 휜 집성목 늑골(가로 아치) — 지붕 바로 밑
  for (let s = sW + 1.2; s <= sE - 0.6; s += 3.6) for (let j = 1; j < FR.length; j++) add('rafter', up(RP(s, FR[j - 1]), -.45), up(RP(s, FR[j]), -.45), 0.14);
  for (const f of [-0.4, 0, 0.4]) for (let i = 1; i < SS.length; i += 1) add('beam', up(RP(SS[i - 1], f), -.5), up(RP(SS[i], f), -.5), 0.1);   // 지붕 따라 휘는 도리
  // 층: k층 바닥 z, 그 층이 들어가는 동쪽 한계 S_k (지붕 처마 밑 0.8 m 여유)
  const z0 = 1.0, nb = L => Math.max(1, Math.round(L / 3.6));
  const Sk = zt => { let s = W / 2; while (s > -W / 2 && eaveZ(s) - 0.8 < zt) s -= 0.1; return s; };
  box('stone', pt(-W / 2 - 1.6, 0, 0.2), pt(W / 2 + 1.6, 0, 0.2), D + 3.2, 0.4);
  box('stone', pt(-W / 2 - 1.2, 0, 0.6), pt(W / 2 + 1.2, 0, 0.6), D + 2.4, 0.4);
  const Bc = Array.from({length: nb(D) + 1}, (_, i) => -D / 2 + D * i / nb(D));
  for (let s = -W / 2; s <= W / 2 + 1e-6; s += W / nb(W)) for (const b of Bc) {
    add('stone', pt(s, b, 0.8), pt(s, b, 1.0), 0.28);
    add('col', pt(s, b, 1.0), pt(s, b, roofZ(s, b / (D / 2 + OV)) - 0.5), 0.2);           // 기둥은 지붕 늑골까지
  }
  let NF = 0, topAt = [];
  for (let k = 0; ; k++) {
    const z = z0 + k * FH, zt = z + FH, S = Sk(zt);
    if (S <= -W / 2 + 3) break;
    NF = k + 1; topAt.push([S, zt]);
    if (k > 0) box('slab', pt(-W / 2, 0, z), pt(S, 0, z), D, 0.25);
    const walls = [[-W / 2, -D / 2, S, -D / 2], [S, D / 2, -W / 2, D / 2], [-W / 2, D / 2, -W / 2, -D / 2]];
    if (S >= W / 2 - 0.05) walls.push([W / 2, -D / 2, W / 2, D / 2]); else walls.push([S, -D / 2, S, D / 2]);
    for (const [a0, b0, a1, b1] of walls) {
      box('changbang', pt(a0, b0, zt - 0.45), pt(a1, b1, zt - 0.45), 0.2, 0.26);
      box('jangyeo', pt(a0, b0, zt - 0.05), pt(a1, b1, zt - 0.05), 0.12, 0.18);
      const n = nb(Math.hypot(a1 - a0, b1 - b0));
      for (let j = 0; j < n; j++) {
        const f = (j + 0.5) / n, m = [a0 + (a1 - a0) * f, b0 + (b1 - b0) * f], hl = [(a1 - a0) / (2 * n) * 0.92, (b1 - b0) / (2 * n) * 0.92];
        const P0 = z2 => pt(m[0] - hl[0], m[1] - hl[1], z2), P1 = z2 => pt(m[0] + hl[0], m[1] + hl[1], z2);
        box('inbang', P0(z + 0.15), P1(z + 0.15), 0.16, 0.22);
        box('meoreum', P0(z + 0.45), P1(z + 0.45), 0.1, 0.4);
        box('hanji', P0((z + 0.7 + zt - 0.6) / 2), P1((z + 0.7 + zt - 0.6) / 2), 0.05, zt - 0.6 - z - 0.7);
        for (let q = 1; q < 4; q++) { const g = q / 4; add('sal', pt(m[0] + hl[0] * (2 * g - 1), m[1] + hl[1] * (2 * g - 1), z + 0.7), pt(m[0] + hl[0] * (2 * g - 1), m[1] + hl[1] * (2 * g - 1), zt - 0.6), 0.025); }
      }
    }
  }
  // 층 위 빈 곳: 긴 두 면과 서쪽 면에 세로 살로 지붕 밑까지 (휘는 지붕선을 따라 길이가 달라지는 루버)
  const occ = s => { let z = z0; for (const [S, zt] of topAt) if (s <= S + 1e-6) z = zt; return z; };
  for (let s = -W / 2; s <= W / 2; s += 0.6) for (const sg of [-1, 1]) {
    const zt = occ(s), zr = roofZ(s, sg * D / 2 / (D / 2 + OV)) - 0.4;
    if (zr - zt > 0.6) add('sal', pt(s, sg * D / 2, zt + 0.1), pt(s, sg * D / 2, zr), 0.05);
  }
  for (let b = -D / 2; b <= D / 2 + 1e-6; b += 0.6) { const zt = occ(-W / 2), zr = roofZ(-W / 2, b / (D / 2 + OV)) - 0.4; if (zr - zt > 0.6) add('sal', pt(-W / 2, b, zt + 0.1), pt(-W / 2, b, zr), 0.05); }
  return {R, B, SURF, Q: [], stoneStrips: [], area: (W + 2 * OV) * (D + 2 * OV), top: PK + 0.4, floors: NF, westEave: eaveZ(-W / 2)};
}

// ================= 겹지붕 한옥 채 (2026-11-28 사용자 이미지: 깊게 휜 팔작지붕이 앞뒤·위아래로 겹친 한옥)
//   한 채 = 기단 + 기둥·창호 N층 + 팔작지붕 하나 (앙곡: 모서리로 갈수록 처마가 들림, 안허리곡: 모서리로 갈수록 처마가 밖으로 나옴, 오목한 물매, 합각)
//   o = {c, u, oa, ob 대지 중심에서 u·v 방향 이동, W, D, N, FH, OV, z0 바닥 높이, RG 합각이 시작하는 높이 비율}
export function pavilion(o) {
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, W, D, N, FH} = o, v = [-u[1], u[0]], OV = o.OV || 2.7, oa = o.oa || 0, ob = o.ob || 0, z0 = o.z0 ?? 1.0;
  const pt = (a, b, z) => [c[0] + u[0] * (a + oa) + v[0] * (b + ob), c[1] + u[1] * (a + oa) + v[1] * (b + ob), z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const nb = L => Math.max(1, Math.round(L / 3.6)), ZT = z0 + N * FH;
  if (!o.roofOnly) {   // 2026-11-29: roofOnly면 몸채 없이 팔작지붕만 (단마다 지붕 조각용)
  // ---- 기단 + 몸채
  if (o.base !== false) box('stone', pt(-W / 2 - 1.4, 0, z0 / 2), pt(W / 2 + 1.4, 0, z0 / 2), D + 2.8, z0);
  const A = Array.from({length: nb(W) + 1}, (_, i) => -W / 2 + W * i / nb(W)), Bc = Array.from({length: nb(D) + 1}, (_, i) => -D / 2 + D * i / nb(D));
  for (const a of A) for (const b of Bc) { add('stone', pt(a, b, z0 - 0.05), pt(a, b, z0 + 0.25), 0.3); add('col', pt(a, b, z0 + 0.25), pt(a, b, ZT + 0.5), 0.19); }
  if (o.stilts) {   // 2026-11-29 한옥 공부: 누마루 — 높은 돌기둥(장주초) 위에 마루, 계자난간
    for (const a of A) for (const b of Bc) box('stone', pt(a - 0.22, b, z0 / 2), pt(a + 0.22, b, z0 / 2), 0.44, z0);
    box('slab', pt(-W / 2 - 0.5, 0, z0 + 0.1), pt(W / 2 + 0.5, 0, z0 + 0.1), D + 1.0, 0.22);
    for (let b = -D / 2 - 0.4; b < D / 2 + 0.5; b += 0.3) box('boaji', pt(-W / 2 - 0.5, b, z0 + 0.23), pt(W / 2 + 0.5, b, z0 + 0.23), 0.26, 0.04);
  }
  if (o.railing) for (const [a0, b0, a1, b1] of [[-W / 2 - 0.4, -D / 2 - 0.4, W / 2 + 0.4, -D / 2 - 0.4], [W / 2 + 0.4, -D / 2 - 0.4, W / 2 + 0.4, D / 2 + 0.4], [W / 2 + 0.4, D / 2 + 0.4, -W / 2 - 0.4, D / 2 + 0.4], [-W / 2 - 0.4, D / 2 + 0.4, -W / 2 - 0.4, -D / 2 - 0.4]]) {
    const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(2, Math.round(L / 1.2)), zr = z0 + 0.25;
    for (let j = 0; j <= n; j++) { const f = j / n, q = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, zr); add('rail', q, up(q, 0.85), 0.06); }
    for (const h of [0.15, 0.5, 0.85]) box('rail', pt(a0, b0, zr + h), pt(a1, b1, zr + h), h === 0.85 ? 0.14 : 0.07, h === 0.85 ? 0.1 : 0.06);
    for (let j = 0; j < n * 3; j++) { const f = (j + 0.5) / (n * 3), q = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, zr + 0.15); add('sal', q, up(q, 0.35), 0.025); }
  }
  const sides = [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [W / 2, D / 2, -W / 2, D / 2], [-W / 2, D / 2, -W / 2, -D / 2]];
  for (let k = 0; k < N; k++) {
    const z = z0 + k * FH, zt = z + FH;
    if (k > 0) box('slab', pt(-W / 2, 0, z), pt(W / 2, 0, z), D, 0.25);
    for (const [si, [a0, b0, a1, b1]] of sides.entries()) {
      const opn = o.open || o.openSide === si;   // 2026-11-30: 계단탑 남쪽 문
      box('changbang', pt(a0, b0, zt - 0.45), pt(a1, b1, zt - 0.45), 0.22, 0.3);
      box('jangyeo', pt(a0, b0, zt), pt(a1, b1, zt), 0.14, 0.22);
      const n = nb(Math.hypot(a1 - a0, b1 - b0));
      for (let j = 0; j < n; j++) {
        const f = (j + 0.5) / n, m = [a0 + (a1 - a0) * f, b0 + (b1 - b0) * f], hl = [(a1 - a0) / (2 * n) * 0.9, (b1 - b0) / (2 * n) * 0.9];
        const P0 = z2 => pt(m[0] - hl[0], m[1] - hl[1], z2), P1 = z2 => pt(m[0] + hl[0], m[1] + hl[1], z2);
        box('inbang', P0(z + 0.15), P1(z + 0.15), 0.16, 0.22);
        if (!opn) box('hanji', P0((z + 0.4 + zt - 0.7) / 2), P1((z + 0.4 + zt - 0.7) / 2), 0.05, zt - 0.7 - z - 0.4);   // open: 누마루·대문처럼 열린 칸
        if (!opn) for (let q = 1; q < 6; q++) { const g = q / 6; add('sal', pt(m[0] + hl[0] * (2 * g - 1), m[1] + hl[1] * (2 * g - 1), z + 0.4), pt(m[0] + hl[0] * (2 * g - 1), m[1] + hl[1] * (2 * g - 1), zt - 0.7), 0.03); }
        if (!opn) for (let q = 1; q < 5; q++) { const zz = z + 0.4 + (zt - 1.1 - z) * q / 5; add('sal', P0(zz), P1(zz), 0.025); }
      }
    }
  }
  for (const [a0, b0, a1, b1] of sides) { const L = Math.hypot(a1 - a0, b1 - b0); for (let s = 0.4; s < L; s += 0.6) { const f = s / L, g = (s + 0.2) / L; box('soro', pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, ZT + 0.32), pt(a0 + (a1 - a0) * g, b0 + (b1 - b0) * g, ZT + 0.32), 0.3, 0.25); } }   // 포 자리 소로 줄
  }
  if (o.noRoof) return {R, B, SURF, Q: [], stoneStrips: [], area: W * D, top: z0 + N * FH};   // 2026-11-30: 위에 다른 단이 얹히는 몸채
  // ---- 팔작지붕: r = 0(처마 끝) → 1(용마루). 합각 아래(r<RG)는 네 면, 위는 긴 두 면 + 세운 합각
  const HX = W / 2 + OV, HY = D / 2 + OV, RG = o.RG || 0.5, RH = o.RH || HY * 0.78, LIFT = o.LIFT || 1.5, PULL = o.PULL || 0.9;
  const RL = HX - HY * RG * 1.05, zE = ZT + 0.75;
  const zOf = r => zE + RH * Math.pow(r, 1.55);                                        // 오목한 물매
  const bOf = r => HY * (1 - r), aEnd = r => r < RG ? HX + (RL - HX) * r / RG : RL;
  const curl = (w, r) => Math.pow(w, 2.6) * Math.pow(1 - r, 2.2);                      // 모서리·처마 끝에서만 크게
  const LP = (sg, t, r) => { const ae = aEnd(r), w = Math.abs(2 * t - 1), cv = curl(w, r);   // 긴 면 (sg = ±1 앞·뒤)
    return pt(-ae + 2 * ae * t + Math.sign(2 * t - 1) * PULL * 0.5 * cv, sg * (bOf(r) + PULL * cv), zOf(r) + LIFT * cv); };
  const EP = (se, t, r) => { const be = bOf(r), w = Math.abs(2 * t - 1), cv = curl(w, r);    // 끝 면 (se = ±1 동·서, r ≤ RG)
    return pt(se * (aEnd(r) + PULL * cv), -be + 2 * be * t + Math.sign(2 * t - 1) * PULL * 0.5 * cv, zOf(r) + LIFT * cv); };
  const NT = Math.max(24, Math.round(2 * HX / 0.35)), NE = Math.max(14, Math.round(2 * HY / 0.35)), NR = 14, NRE = Math.round(NR * RG);
  const quad = (a, b, cc, d) => SURF.tile.push(a, b, cc, a, cc, d);
  for (const sg of [-1, 1]) for (let i = 0; i < NT; i++) for (let j = 0; j < NR; j++) {
    const t0 = i / NT, t1 = (i + 1) / NT, r0 = j / NR, r1 = (j + 1) / NR; quad(LP(sg, t0, r0), LP(sg, t1, r0), LP(sg, t1, r1), LP(sg, t0, r1)); }
  for (const se of [-1, 1]) for (let i = 0; i < NE; i++) for (let j = 0; j < NRE; j++) {
    const t0 = i / NE, t1 = (i + 1) / NE, r0 = j / NR, r1 = (j + 1) / NR; quad(EP(se, t0, r0), EP(se, t1, r0), EP(se, t1, r1), EP(se, t0, r1)); }
  // 수키와 골 + 막새 + 서까래 + 평고대
  for (const sg of [-1, 1]) for (let i = 0; i <= NT; i++) { const t = i / NT;
    for (let j = 0; j < NR; j++) add('tileRib', up(LP(sg, t, j / NR), .12), up(LP(sg, t, (j + 1) / NR), .12), 0.07);
    add('makse', up(LP(sg, t, 0), .14), up(LP(sg, t, 0), -.12), 0.1);
    add('rafter', up(LP(sg, t, 0), -.25), up(LP(sg, t, Math.min(0.95, (OV + 0.6) / HY)), -.55), 0.075);
    if (i) add('purlin', up(LP(sg, (i - 1) / NT, 0), -.3), up(LP(sg, t, 0), -.3), 0.12); }
  for (const se of [-1, 1]) for (let i = 0; i <= NE; i++) { const t = i / NE;
    for (let j = 0; j < NRE; j++) add('tileRib', up(EP(se, t, j / NR), .12), up(EP(se, t, (j + 1) / NR), .12), 0.07);
    add('makse', up(EP(se, t, 0), .14), up(EP(se, t, 0), -.12), 0.1);
    add('rafter', up(EP(se, t, 0), -.25), up(EP(se, t, Math.min(RG * 0.95, (OV + 0.6) / HY)), -.55), 0.075);
    if (i) add('purlin', up(EP(se, (i - 1) / NE, 0), -.3), up(EP(se, t, 0), -.3), 0.12); }
  // 용마루 (양 끝이 살짝 들림) + 합각·박공 + 추녀마루·내림마루 + 망와 + 추녀
  const zr = zOf(1), lz = f => 0.5 * Math.pow(Math.abs(2 * f - 1), 4);
  for (let i = 0; i < 16; i++) { const f0 = i / 16, f1 = (i + 1) / 16;
    box('ridge', pt(-RL - 0.4 + (2 * RL + 0.8) * f0, 0, zr + 0.35 + lz(f0)), pt(-RL - 0.4 + (2 * RL + 0.8) * f1, 0, zr + 0.35 + lz(f1)), 0.55, 0.7); }
  for (const se of [-1, 1]) {
    const te = se > 0 ? 1 : 0;
    box('mangwa', pt(se * (RL + 0.55), -0.32, zr + 1.15), pt(se * (RL + 0.55), 0.32, zr + 1.15), 0.12, 0.7);   // 용마루 끝 망와 (얇은 판)
    const g0 = pt(se * RL, -bOf(RG), zOf(RG)), g1 = pt(se * RL, bOf(RG), zOf(RG)), gt = pt(se * RL, 0, zr);
    SURF.tile.push(g0, g1, gt);
    box('pungpan', g0, gt, 0.14, 0.55); box('pungpan', g1, gt, 0.14, 0.55);              // 박공널
    for (let j = 1; j < 8; j++) { const f = j / 8, p = [g0[0] + (g1[0] - g0[0]) * f, g0[1] + (g1[1] - g0[1]) * f, g0[2]];
      add('pungpan', up(p, 0.1), up(p, (zr - g0[2]) * (1 - Math.abs(2 * f - 1)) - 0.3), 0.06); }
    for (const sg of [-1, 1]) {
      let p = null; for (let j = 0; j <= NR; j++) { const q = up(LP(sg, te, j / NR), .3); if (p) box('ridge', p, q, j <= NRE ? 0.36 : 0.3, 0.42); p = q; }   // 추녀마루 → 내림마루
      const cn = LP(sg, te, 0), sx = Math.sign(2 * te - 1), ox = (u[0] * -sg + v[0] * sx) * 0.15, oy = (u[1] * -sg + v[1] * sx) * 0.15;
      box('mangwa', [cn[0] - ox, cn[1] - oy, cn[2] + 0.55], [cn[0] + ox, cn[1] + oy, cn[2] + 0.55], 0.1, 0.5);   // 추녀 끝 망와 (얇은 판)
      add('hip', up(cn, -.3), up(LP(sg, te, 0.3), -.6), 0.2);                             // 추녀
    }
  }
  return {R, B, SURF, Q: [], stoneStrips: [], area: (W + 2 * OV) * (D + 2 * OV), top: zr + 1.6};
}

// ================= 기와 리본 지붕 (2026-11-28 사용자 사진 → GPT(Codex)가 평면 JSON, 여기서 모델링)
//   지붕 띠 중심선 점(a, b, z 안쪽 처마 높이, w 폭)을 부드럽게 이어 연못 마당을 감싸는 하나의 기와 띠.
//   띠 단면은 마당 쪽(안)이 낮고 바깥이 높은 오목 경사 → 마당에서 기와 윗면이 보임. 아래는 집성목 기둥·석재 벽·유리/벽 방.
//   o = {c, u, plan: {pond, terrace, roof[], closed, rooms[], walls[], entry}}
export function ribbon(o) {
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, plan} = o, v = [-u[1], u[0]], G0 = 0.3;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  // ---- 땅: 석재 테라스 타원 → 자갈띠 → 연못 (a 방향 0.5 m 띠로 근사)
  const ell = (e, z, h, t, grow = 0) => { const ra = e.ra + grow, rb = e.rb + grow * e.rb / e.ra;
    for (let a = -ra; a < ra; a += 0.5) { const m = a + 0.25, hb = rb * Math.sqrt(Math.max(0, 1 - (m / ra) ** 2)); if (hb > 0.05) box(t, pt(e.ca + m, plan.pond.cb - hb, z), pt(e.ca + m, plan.pond.cb + hb, z), 0.5, h); } };
  ell(plan.terrace, G0 / 2, G0, 'slab');
  ell(plan.pond, G0 + 0.02, 0.06, 'pebble', 1.2);
  ell(plan.pond, G0 + 0.06, 0.06, 'water');
  if (plan.entry) box('slab', pt(plan.entry.a + 4, plan.entry.b, G0 / 2), pt(plan.terrace.ca + plan.terrace.ra - 1, plan.entry.b, G0 / 2), 3.6, G0);   // 인사동길에서 들어오는 돌길
  // ---- 지붕 중심선: 닫힌 Catmull-Rom, 약 0.35 m 간격
  const P = plan.roof, n = P.length, closed = plan.closed !== false;
  const get = i => P[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  const cr = (p0, p1, p2, p3, t, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
  const S = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const q = [get(i - 1), get(i), get(i + 1), get(i + 2)], L = Math.hypot(q[2].a - q[1].a, q[2].b - q[1].b), m = Math.max(2, Math.ceil(L / 0.35));
    for (let j = 0; j < m; j++) { const t = j / m; S.push({a: cr(...q, t, 'a'), b: cr(...q, t, 'b'), z: cr(...q, t, 'z'), w: cr(...q, t, 'w')}); }
  }
  if (closed) S.push({...S[0]}); else S.push({...get(n - 1)});
  // 법선: 연못 중심 쪽이 안(f = -1)
  for (let i = 0; i < S.length; i++) {
    const p = S[Math.max(0, i - 1)], q = S[Math.min(S.length - 1, i + 1)], ta = q.a - p.a, tb = q.b - p.b, l = Math.hypot(ta, tb) || 1;
    let na = -tb / l, nb = ta / l; if (na * (plan.pond.ca - S[i].a) + nb * (plan.pond.cb - S[i].b) > 0) { na = -na; nb = -nb; }   // n = 바깥
    S[i].na = na; S[i].nb = nb;
  }
  const RISE = 0.24;
  const RP = (s, f, d = 0) => pt(s.a + s.na * f * s.w / 2, s.b + s.nb * f * s.w / 2, s.z + RISE * s.w * Math.pow((f + 1) / 2, 1.5) + d);
  const FS = [-1, -0.6, -0.2, 0.2, 0.6, 1];
  for (let i = 1; i < S.length; i++) for (let j = 1; j < FS.length; j++) {
    for (const d of [0, -0.38]) { const a = RP(S[i - 1], FS[j - 1], d), b = RP(S[i], FS[j - 1], d), cc = RP(S[i], FS[j], d), e = RP(S[i - 1], FS[j], d); SURF.tile.push(a, b, cc, a, cc, e); }   // 기와 면 + 지붕 두께 밑면
  }
  for (let i = 0; i < S.length; i++) {
    for (let j = 1; j < FS.length; j++) add('tileRib', RP(S[i], FS[j - 1], .12), RP(S[i], FS[j], .12), 0.07);   // 수키와 골 (경사 따라)
    add('makse', RP(S[i], -1, .12), RP(S[i], -1, -.15), 0.09);
    if (i) for (const f of [-1, 1]) box('ridge', RP(S[i - 1], f, -.15), RP(S[i], f, -.15), 0.22, 0.5);          // 얇고 검은 띠 끝 (철판 홈통 겸)
  }
  // ---- 집성목 기둥: 띠를 따라 약 3.6 m마다 안·밖, 지붕이 3.2 m보다 낮으면 없음 (그곳은 아치처럼 땅으로 내려앉는 구간)
  let acc = 0;
  for (let i = 1; i < S.length; i++) {
    acc += Math.hypot(S[i].a - S[i - 1].a, S[i].b - S[i - 1].b); if (acc < 3.6) continue; acc = 0;
    if (S[i].z < 3.2) continue;
    for (const f of [-0.75, 0.75]) { const top = RP(S[i], f, -0.45), base = [top[0], top[1], G0]; add('stone', base, up(base, 0.25), 0.3); add('col', up(base, 0.25), top, 0.18); }
    add('beam', RP(S[i], -0.75, -0.45), RP(S[i], 0.75, -0.45), 0.16);                                            // 가로 보
  }
  // 낮게 내려앉는 곳은 지붕 끝을 석재 받침까지 내려 땅에 닿게
  for (const s of S) if (s.z < 3.2) for (const f of [-1, 1]) { const p = RP(s, f, -0.4); add('stone', [p[0], p[1], G0], p, 0.2); }
  // ---- 석재 벽
  for (const w of plan.walls || []) box('stone', pt(w.a0, w.b0, G0 + w.h / 2), pt(w.a1, w.b1, G0 + w.h / 2), 0.6, w.h);
  // ---- 방: 유리(한지처럼 빛남) 또는 벽, 바닥판 + 천장판 + 창살
  for (const r of plan.rooms || []) {
    const H = r.floors * 3.3, sides = [[r.a0, r.b0, r.a1, r.b0], [r.a1, r.b0, r.a1, r.b1], [r.a1, r.b1, r.a0, r.b1], [r.a0, r.b1, r.a0, r.b0]];
    box('slab', pt(r.a0, (r.b0 + r.b1) / 2, G0 + 0.1), pt(r.a1, (r.b0 + r.b1) / 2, G0 + 0.1), r.b1 - r.b0, 0.2);
    box('slab', pt(r.a0, (r.b0 + r.b1) / 2, G0 + H), pt(r.a1, (r.b0 + r.b1) / 2, G0 + H), r.b1 - r.b0, 0.25);
    for (let k = 1; k < r.floors; k++) box('slab', pt(r.a0, (r.b0 + r.b1) / 2, G0 + k * 3.3), pt(r.a1, (r.b0 + r.b1) / 2, G0 + k * 3.3), r.b1 - r.b0, 0.25);
    for (const [a0, b0, a1, b1] of sides) {
      box(r.type === 'wall' ? 'wall' : 'hanji', pt(a0, b0, G0 + H / 2), pt(a1, b1, G0 + H / 2), 0.08, H - 0.3);
      const L = Math.hypot(a1 - a0, b1 - b0), m = Math.max(1, Math.round(L / 1.2));
      for (let j = 0; j <= m; j++) { const f = j / m, p = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, G0 + 0.2); add(j % 3 ? 'sal' : 'col', p, up(p, H - 0.2), j % 3 ? 0.04 : 0.12); }
      box('changbang', pt(a0, b0, G0 + H - 0.1), pt(a1, b1, G0 + H - 0.1), 0.18, 0.25);
    }
  }
  const area = (() => { let s = 0; for (let i = 1; i < S.length; i++) s += Math.hypot(S[i].a - S[i - 1].a, S[i].b - S[i - 1].b) * (S[i].w + S[i - 1].w) / 2; return s; })();
  return {R, B, SURF, Q: [], stoneStrips: [], area, top: Math.max(...S.map(s => s.z + RISE * s.w)), low: Math.min(...S.map(s => s.z))};
}

// ================= 접힌 금속 지붕 + 낮춘 정원 마당 (2026-11-28 사용자 사진 → GPT(Codex) 평면 JSON → 여기서 모델링)
//   wings: 처마 네 모서리 + 용마루 점 → 면마다 가까운 용마루 점으로 접어 올린 금속판 지붕 (한옥 우진각을 꺾은 면)
//   band: 얇게 휘어 도는 띠 지붕 / court·terraces: 땅을 파 내려간 정원과 계단식 단 / rooms·walls·stairs
//   반환 pit = 땅에 뚫을 구멍(세계 좌표 다각형) — index에서 땅 면에 구멍을 냄
export function folded(o) {
  const R = {}, B = {}, SURF = {metal: [], earth: [], grass: [], paving: [], glass: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, plan} = o, v = [-u[1], u[0]];
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const lerp = (p, q, t) => p.map((x, i) => x + (q[i] - x) * t);
  const tri = (k, a, b, cc) => SURF[k].push(a, b, cc);
  const fan = (k, poly, z) => { for (let i = 1; i < poly.length - 1; i++) tri(k, pt(...poly[0], z), pt(...poly[i], z), pt(...poly[i + 1], z)); };
  const inPoly = (poly, a, b) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ai, bi] = poly[i], [aj, bj] = poly[j]; if ((bi > b) !== (bj > b) && a < (aj - ai) * (b - bi) / (bj - bi) + ai) r = !r; } return r; };
  // ---- 땅 파기: 마당 + 단들의 볼록 껍질
  const cz = plan.court.z, allP = [...plan.court.poly, ...(plan.terraces || []).flatMap(t => t.poly)];
  const hull = (() => { const P = [...allP].sort((p, q) => p[0] - q[0] || p[1] - q[1]), cr = (o2, a, b) => (a[0] - o2[0]) * (b[1] - o2[1]) - (a[1] - o2[1]) * (b[0] - o2[0]);
    const lo = [], hi = []; for (const p of P) { while (lo.length > 1 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
    for (const p of [...P].reverse()) { while (hi.length > 1 && cr(hi.at(-2), hi.at(-1), p) <= 0) hi.pop(); hi.push(p); } return [...lo.slice(0, -1), ...hi.slice(0, -1)]; })();
  const inPit = (a, b) => inPoly(hull, a, b);
  fan('grass', hull, cz);                                                                  // 파낸 바닥 = 정원 (잔디)
  for (let i = 0; i < hull.length; i++) { const p = hull[i], q = hull[(i + 1) % hull.length];   // 파낸 둘레 옹벽
    tri('earth', pt(...p, 0), pt(...q, 0), pt(...q, cz)); tri('earth', pt(...p, 0), pt(...q, cz), pt(...p, cz)); }
  for (const t of plan.terraces || []) {                                                   // 계단식 단: 윗면 + 옆면
    fan('paving', t.poly, t.z);
    for (let i = 0; i < t.poly.length; i++) { const p = t.poly[i], q = t.poly[(i + 1) % t.poly.length]; tri('earth', pt(...p, t.z), pt(...q, t.z), pt(...q, cz)); tri('earth', pt(...p, t.z), pt(...q, cz), pt(...p, cz)); }
  }
  // 디딤돌 (정원 안)
  for (let a = -14; a < 12; a += 2.2) { const b = 0.6 + Math.sin(a * 0.6) * 1.2; if (inPoly(plan.court.poly, a, b)) box('slab', pt(a - .35, b, cz + .05), pt(a + .35, b, cz + .05), 0.7, 0.1); }
  const gz = (a, b) => inPit(a, b) ? (() => { for (const t of plan.terraces || []) if (inPoly(t.poly, a, b)) return t.z; return cz; })() : 0;
  // ---- 접힌 지붕 날개
  const wingTris = [];
  (plan.wings || []).forEach((w, wi) => {
    const E = w.eave, Rd = w.ridge, faces = [];
    const near = p => Rd.reduce((bi, r, i) => Math.hypot(r[0] - p[0], r[1] - p[1]) < Math.hypot(Rd[bi][0] - p[0], Rd[bi][1] - p[1]) ? i : bi, 0);
    for (let i = 0; i < 4; i++) {
      const p = E[i], q = E[(i + 1) % 4], ip = near(p), iq = near(q);
      if (ip === iq) faces.push([p, q, Rd[ip]]); else faces.push([p, q, Rd[iq], Rd[ip]]);
    }
    const T = []; for (const f of faces) { T.push([f[0], f[1], f[2]]); if (f.length === 4) T.push([f[0], f[2], f[3]]); }
    wingTris[wi] = T;
    for (const [p, q, r] of T) for (const d of [0, -0.35]) tri('metal', pt(p[0], p[1], p[2] + d), pt(q[0], q[1], q[2] + d), pt(r[0], r[1], r[2] + d));   // 금속판 + 지붕 두께 밑면
    for (const f of faces) {                                                               // 이음매(돌출 이음) — 처마에서 용마루 쪽으로
      const [p, q] = f, top0 = f.length === 4 ? f[3] : f[2], top1 = f[2], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(2, Math.round(L / 0.7));
      for (let k = 1; k < n; k++) { const t = k / n, e = lerp(p, q, t), r = lerp(top0, top1, t); add('steel', pt(e[0], e[1], e[2] + .06), pt(r[0], r[1], r[2] + .06), 0.035); }
      box('steel', pt(p[0], p[1], p[2] - .2), pt(q[0], q[1], q[2] - .2), 0.18, 0.55);    // 처마 끝 (두꺼운 검은 띠)
      box('steel', pt(p[0], p[1], p[2] + .05), pt(top0[0], top0[1], top0[2] + .05), 0.2, 0.15);   // 추녀선
    }
    if (Rd.length === 2) box('steel', pt(Rd[0][0], Rd[0][1], Rd[0][2] + .08), pt(Rd[1][0], Rd[1][1], Rd[1][2] + .08), 0.25, 0.18);   // 용마루
    for (let i = 0; i < 4; i++) {                                                           // 집성목 기둥: 처마 둘레 약 4 m마다
      const p = E[i], q = E[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 4));
      for (let k = 0; k < n; k++) { const e = lerp(p, q, k / n), a = e[0] - (e[0] - (E[0][0] + E[2][0]) / 2) * 0.12, b = e[1] - (e[1] - (E[0][1] + E[2][1]) / 2) * 0.12, z0 = gz(a, b); add('col', pt(a, b, z0), pt(a, b, e[2] + 0.3), 0.17); }
    }
  });
  const zOnWing = (wi, a, b) => { for (const [p, q, r] of wingTris[wi] || []) { const d = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]); if (!d) continue;
      const l1 = ((q[1] - r[1]) * (a - r[0]) + (r[0] - q[0]) * (b - r[1])) / d, l2 = ((r[1] - p[1]) * (a - r[0]) + (p[0] - r[0]) * (b - r[1])) / d, l3 = 1 - l1 - l2;
      if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * p[2] + l2 * q[2] + l3 * r[2]; } return null; };
  for (const s of plan.skylights || []) {                                                  // 세모 천창
    const P3 = s.tri.map(([a, b]) => pt(a, b, (zOnWing(s.wing, a, b) ?? 8) + 0.12)); tri('glass', ...P3);
    for (let i = 0; i < 3; i++) box('steel', P3[i], P3[(i + 1) % 3], 0.2, 0.3);
  }
  // ---- 얇은 띠 지붕 (Catmull-Rom, 바깥쪽이 조금 높게 기움)
  const BD = plan.band || [];
  if (BD.length > 1) {
    const get = i => BD[Math.max(0, Math.min(BD.length - 1, i))], crm = (p0, p1, p2, p3, t, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3);
    const S = []; for (let i = 0; i < BD.length - 1; i++) { const q = [get(i - 1), get(i), get(i + 1), get(i + 2)], m = Math.max(2, Math.ceil(Math.hypot(q[2].a - q[1].a, q[2].b - q[1].b) / 0.5));
      for (let j = 0; j < m; j++) S.push(Object.fromEntries(['a', 'b', 'z', 'w'].map(k => [k, crm(...q, j / m, k)]))); }
    S.push({...BD.at(-1)});
    const ccx = plan.court.poly.reduce((s, p) => s + p[0], 0) / plan.court.poly.length, ccy = plan.court.poly.reduce((s, p) => s + p[1], 0) / plan.court.poly.length;
    S.forEach((s, i) => { const p = S[Math.max(0, i - 1)], q = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(q.a - p.a, q.b - p.b) || 1; let na = -(q.b - p.b) / l, nb = (q.a - p.a) / l;
      if (na * (ccx - s.a) + nb * (ccy - s.b) > 0) { na = -na; nb = -nb; } s.na = na; s.nb = nb; });
    const BP = (s, f, d = 0) => pt(s.a + s.na * f * s.w / 2, s.b + s.nb * f * s.w / 2, s.z + 0.12 * s.w * (f + 1) / 2 + d);
    let acc = 0;
    for (let i = 1; i < S.length; i++) {
      for (const d of [0, -0.3]) { const a = BP(S[i - 1], -1, d), b = BP(S[i], -1, d), cc = BP(S[i], 1, d), e = BP(S[i - 1], 1, d); tri('metal', a, b, cc); tri('metal', a, cc, e); }
      for (const f of [-1, 1]) box('steel', BP(S[i - 1], f, -.15), BP(S[i], f, -.15), 0.18, 0.5);
      add('steel', BP(S[i], -1, .05), BP(S[i], 1, .05), 0.03);
      acc += Math.hypot(S[i].a - S[i - 1].a, S[i].b - S[i - 1].b);
      if (acc > 3.6) { acc = 0; const p = BP(S[i], 0.6, -0.3), q = [p[0], p[1], 0]; add('col', q, p, 0.15); }
    }
  }
  // ---- 방 (층마다 바닥·천장판, 유리/벽, 창살)
  for (const r of plan.rooms || []) {
    const H = r.floors * 3.3, z0 = r.z0, mb = (r.b0 + r.b1) / 2, sides = [[r.a0, r.b0, r.a1, r.b0], [r.a1, r.b0, r.a1, r.b1], [r.a1, r.b1, r.a0, r.b1], [r.a0, r.b1, r.a0, r.b0]];
    for (let k = 0; k <= r.floors; k++) box('slab', pt(r.a0, mb, z0 + k * 3.3), pt(r.a1, mb, z0 + k * 3.3), r.b1 - r.b0, 0.25);
    if (z0 < 0) box('stone', pt(r.a0, mb, z0 / 2), pt(r.a1, mb, z0 / 2), r.b1 - r.b0 - 0.4, -z0 - 0.1);   // 땅속 부분은 흙막이 덩어리로
    for (const [a0, b0, a1, b1] of sides) {
      box(r.type === 'wall' ? 'wall' : 'hanji', pt(a0, b0, z0 + H / 2), pt(a1, b1, z0 + H / 2), 0.08, H - 0.3);
      const L = Math.hypot(a1 - a0, b1 - b0), m = Math.max(1, Math.round(L / 1.2));
      for (let j = 0; j <= m; j++) { const f = j / m, p = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, z0 + 0.2); add(j % 3 ? 'sal' : 'col', p, up(p, H - 0.2), j % 3 ? 0.04 : 0.12); }
    }
  }
  for (const w of plan.walls || []) box('stone', pt(w.a0, w.b0, w.z0 + w.h / 2), pt(w.a1, w.b1, w.z0 + w.h / 2), 0.4, w.h);
  for (const s of plan.stairs || []) {                                                     // 계단: 0.18 m 단
    const n = Math.max(2, Math.round(Math.abs(s.z0 - s.z1) / 0.18));
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, z = s.z0 + (s.z1 - s.z0) * (k + 1) / n;
      box('paving', pt(s.a0 + (s.a1 - s.a0) * t0, s.b0 + (s.b1 - s.b0) * t0, z + 0.09), pt(s.a0 + (s.a1 - s.a0) * t1, s.b0 + (s.b1 - s.b0) * t1, z + 0.09), s.w, 0.18); }
  }
  if (plan.entry) box('slab', pt(plan.entry.a + 3, plan.entry.b, 0.1), pt(plan.entry.a - 5, plan.entry.b, 0.1), 3, 0.2);
  const tops = (plan.wings || []).flatMap(w => w.ridge.map(r => r[2]));
  let area = 0; for (const w of plan.wings || []) { const E = w.eave; let s = 0; for (let i = 0; i < 4; i++) s += (E[i][0] * E[(i + 1) % 4][1] - E[(i + 1) % 4][0] * E[i][1]) / 2; area += Math.abs(s); }
  return {R, B, SURF, Q: [], stoneStrips: [], area: Math.abs(area), top: Math.max(...tops), pit: hull.map(([a, b]) => pt(a, b, 0).slice(0, 2)), courtZ: cz};
}

// ================= 맞배 두 채 + 휘어 오르는 땅-지붕 (2026-11-28 사용자 흰 모형 사진 → GPT(Codex) 평면 JSON → 여기서 모델링)
//   houses: 축선 p0→p1, 폭, 처마·용마루 높이의 맞배집 (기와 + 수키와 골 + 용마루, 흰 벽·박공)
//   surface: 낮은 끝선(땅)에서 높은 끝선(집 처마)까지 t^power로 오목하게 휘어 오르는 걷는 지붕, 두께 0.45 m
//   holes: 둥근 구멍 (+ 나무), rooms: under 방은 휜 면 아래 한지빛 유리 상자
export function ramp(o) {
  const R = {}, B = {}, SURF = {tile: [], plaster: [], glass: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, plan} = o, v = [-u[1], u[0]];
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const tri = (k, a, b, cc) => SURF[k].push(a, b, cc), quad = (k, a, b, cc, d) => { tri(k, a, b, cc); tri(k, a, cc, d); };
  // ---- 맞배집
  for (const h of plan.houses || []) {
    const [a0, b0] = h.p0, [a1, b1] = h.p1, L = Math.hypot(a1 - a0, b1 - b0), ta = (a1 - a0) / L, tb = (b1 - b0) / L, na = -tb, nb = ta, hw = h.width / 2, OV = 0.7;
    const P = (s, f, z) => pt(a0 + ta * s + na * f, b0 + tb * s + nb * f, z);          // s 축 따라, f 옆으로
    for (const f of [-hw, hw]) quad('plaster', P(0, f, 0), P(L, f, 0), P(L, f, h.eave), P(0, f, h.eave));      // 긴 벽
    for (const s of [0, L]) { quad('plaster', P(s, -hw, 0), P(s, hw, 0), P(s, hw, h.eave), P(s, -hw, h.eave)); tri('plaster', P(s, -hw, h.eave), P(s, hw, h.eave), P(s, 0, h.ridge)); }   // 박공벽
    const slope = (h.ridge - h.eave) / hw;
    for (const sg of [-1, 1]) {
      const e0 = P(-OV, sg * (hw + OV), h.eave - slope * OV), e1 = P(L + OV, sg * (hw + OV), h.eave - slope * OV), r0 = P(-OV, 0, h.ridge), r1 = P(L + OV, 0, h.ridge);
      for (const d of [0.1, -0.25]) quad('tile', up(e0, d), up(e1, d), up(r1, d), up(r0, d));
      for (let s = -OV; s <= L + OV; s += 0.3) add('tileRib', up(P(s, sg * (hw + OV), h.eave - slope * OV), .2), up(P(s, 0, h.ridge), .2), 0.06);
      box('ridge', up(e0, -.05), up(e1, -.05), 0.2, 0.3);
    }
    box('ridge', P(-OV - .2, 0, h.ridge + .35), P(L + OV + .2, 0, h.ridge + .35), 0.5, 0.6);   // 용마루
    for (let s = 1.8; s < L - 1; s += 3.6) for (const f of [-hw - 0.03, hw + 0.03]) box('hanji', P(s - 1.1, f, 1.7), P(s + 1.1, f, 1.7), 0.06, 2.0);   // 칸마다 한지 창
  }
  // ---- 휘어 오르는 땅-지붕
  const S = plan.surface, n = S.low.length, p = S.power || 2, NT = 60, holes = plan.holes || [];
  const SP = (i, t, d = 0) => { const lo = S.low[i], hi = S.high[i], z = lo[2] + (hi[2] - lo[2]) * Math.pow(t, p); return [lo[0] + (hi[0] - lo[0]) * t, lo[1] + (hi[1] - lo[1]) * t, z + d]; };
  const NI = 8, SPf = (x, t, d = 0) => { const k = Math.min(n - 2, Math.floor(x * (n - 1))), f = x * (n - 1) - k, A = SP(k, t, d), Bq = SP(k + 1, t, d); return A.map((q, j) => q + (Bq[j] - q) * f); };
  const inHole = ([a, b]) => holes.some(hh => Math.hypot(a - hh.ca, b - hh.cb) < hh.r);
  const W = (x, t, d = 0) => pt(...SPf(x, t, d));
  const NX = (n - 1) * NI;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NT; j++) {
    const x0 = i / NX, x1 = (i + 1) / NX, t0 = j / NT, t1 = (j + 1) / NT, mid = SPf((x0 + x1) / 2, (t0 + t1) / 2);
    if (inHole(mid)) continue;
    for (const d of [0, -0.45]) quad('plaster', W(x0, t0, d), W(x1, t0, d), W(x1, t1, d), W(x0, t1, d));
  }
  for (const x of [0, 1]) for (let j = 0; j < NT; j++) quad('plaster', W(x, j / NT), W(x, (j + 1) / NT), W(x, (j + 1) / NT, -0.45), W(x, j / NT, -0.45));   // 옆 단면 (두께)
  for (let j = 0; j < NT; j += 4) { let pv = null; for (let i = 0; i <= NX; i++) { const q = W(i / NX, j / NT, 0.03); if (pv && !inHole(SPf((i - .5) / NX, j / NT))) add('stick', pv, q, 0.02); pv = q; } }   // 걷는 면 줄눈
  // 구멍: 테두리 + 아래 땅까지 둥근 벽, 나무
  const zAt = (a, b) => { let best = null, bd = 1e9; for (let i = 0; i <= NX; i += 1) for (let j = 0; j <= NT; j += 2) { const q = SPf(i / NX, j / NT), d = Math.hypot(q[0] - a, q[1] - b); if (d < bd) { bd = d; best = q[2]; } } return best; };
  for (const hh of holes) {
    const zt = zAt(hh.ca, hh.cb);
    for (let k = 0; k < 36; k++) { const g0 = k / 36 * Math.PI * 2, g1 = (k + 1) / 36 * Math.PI * 2, a0 = hh.ca + hh.r * Math.cos(g0), b0 = hh.cb + hh.r * Math.sin(g0), a1 = hh.ca + hh.r * Math.cos(g1), b1 = hh.cb + hh.r * Math.sin(g1);
      quad('plaster', pt(a0, b0, zAt(a0, b0)), pt(a1, b1, zAt(a1, b1)), pt(a1, b1, zAt(a1, b1) - 0.45), pt(a0, b0, zAt(a0, b0) - 0.45)); }
    if (hh.tree) {
      add('sarae', pt(hh.ca, hh.cb, 0), pt(hh.ca + .3, hh.cb, zt + 3), 0.32);
      let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 220; k++) { const g = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 3.6, z = zt + 2 + rnd() * 6.5 * (1 - rr / 5), p0 = pt(hh.ca + rr * Math.cos(g), hh.cb + rr * Math.sin(g), z);
        add('leaf', p0, [p0[0] + (rnd() - .5) * 1.4, p0[1] + (rnd() - .5) * 1.4, p0[2] + (rnd() - .3) * 1.2], 0.35 + rnd() * 0.25); }
      for (let k = 0; k < 6; k++) { const g = k / 6 * Math.PI * 2; add('sarae', pt(hh.ca, hh.cb, zt + 1.5), pt(hh.ca + 2.2 * Math.cos(g), hh.cb + 2.2 * Math.sin(g), zt + 4.5), 0.1); }
    }
  }
  // 휜 면 받침: 아래에 집성목 기둥 (휜 면이 2.6 m보다 높은 곳만, 약 4.8 m 격자)
  for (let i = 0; i <= NX; i += NI / 2) for (let j = 0; j <= NT; j += 6) { const q = SPf(i / NX, j / NT); if (q[2] > 2.6 && !inHole(q) && !holes.some(hh => Math.hypot(q[0] - hh.ca, q[1] - hh.cb) < hh.r + .6)) add('col', pt(q[0], q[1], 0), pt(q[0], q[1], q[2] - 0.45), 0.16); }
  // ---- 방: 휜 면 아래 (under) 는 한지빛 유리 상자
  for (const r of plan.rooms || []) if (r.in === 'under') {
    const H = r.floors * 3.3, mb = (r.b0 + r.b1) / 2, sides = [[r.a0, r.b0, r.a1, r.b0], [r.a1, r.b0, r.a1, r.b1], [r.a1, r.b1, r.a0, r.b1], [r.a0, r.b1, r.a0, r.b0]];
    box('slab', pt(r.a0, mb, r.z0 + H), pt(r.a1, mb, r.z0 + H), r.b1 - r.b0, 0.2);
    for (const [a0, b0, a1, b1] of sides) { box('hanji', pt(a0, b0, r.z0 + H / 2), pt(a1, b1, r.z0 + H / 2), 0.06, H - 0.2);
      const L = Math.hypot(a1 - a0, b1 - b0), m = Math.max(1, Math.round(L / 1.2)); for (let j = 0; j <= m; j++) { const f = j / m, q = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, r.z0); add('sal', q, up(q, H), 0.04); } }
  }
  if (plan.entry) box('slab', pt(plan.entry.a + 4, plan.entry.b, 0.05), pt(plan.entry.a, plan.entry.b, 0.05), 4, 0.1);
  const tops = (plan.houses || []).map(h => h.ridge);
  const ring = [...S.low, ...[...S.high].reverse()]; let sa = 0; for (let i = 0; i < ring.length; i++) { const q = ring[i], r2 = ring[(i + 1) % ring.length]; sa += (q[0] * r2[1] - r2[0] * q[1]) / 2; }
  const area = Math.abs(sa) + (plan.houses || []).reduce((s, h) => s + Math.hypot(h.p1[0] - h.p0[0], h.p1[1] - h.p0[1]) * h.width, 0);
  return {R, B, SURF, Q: [], stoneStrips: [], area, top: Math.max(...tops, ...S.high.map(q => q[2]))};
}

// ================= 높이장 등고선 지붕 (2026-11-28 사용자: "지붕이 따로 논다 → 1번 높이장", 레퍼런스: 등고선처럼 층층이 흐르는 언덕 건축)
//   지붕 높이 = 대지 전체의 매끄러운 함수 하나 H(a,b) = Σ 언덕 가우스 − Σ 마당 (GPT 조절점)
//   층수 n = floor(H/FH) → 층마다 지붕 판, 판 바깥 끝(아래 등고선 쪽)은 한옥 처마처럼 들리고 기와띠, 안쪽은 걷는 테라스
//   벽 = 등고선 H = k·FH + 0.28·FH (처마 안쪽으로 물러난 한지 창호 띠). 마당(H < FH)에는 나무.
export function contour(o) {
  const R = {}, B = {}, SURF = {tile: [], plaster: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, plan, site} = o, v = [-u[1], u[0]], FH = o.FH || 3.3, MARGIN = 2, G = 0.35, LIFT = 0.75;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const inPoly = (poly, a, b) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ai, bi] = poly[i], [aj, bj] = poly[j]; if ((bi > b) !== (bj > b) && a < (aj - ai) * (b - bi) / (bj - bi) + ai) r = !r; } return r; };
  const edgeDist = (a, b) => { let m = 1e9; for (let i = 0; i < site.length; i++) { const [x1, y1] = site[i], [x2, y2] = site[(i + 1) % site.length], dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((a - x1) * dx + (b - y1) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(a - x1 - t * dx, b - y1 - t * dy)); } return m; };
  const H = (a, b) => {
    if (!inPoly(site, a, b)) return 0;
    const ed = edgeDist(a, b); if (ed < MARGIN) return 0;
    let h = 0; for (const p of plan.bumps) h += p.h * Math.exp(-((Math.hypot(a - p.a, b - p.b) / p.r) ** 2));
    for (const p of plan.voids || []) h -= p.h * Math.exp(-((Math.hypot(a - p.a, b - p.b) / p.r) ** 4));
    return Math.max(0, h);
  };
  // 격자 (대지 틀 a·b)
  const A0 = Math.min(...site.map(p => p[0])), A1 = Math.max(...site.map(p => p[0])), B0 = Math.min(...site.map(p => p[1])), B1 = Math.max(...site.map(p => p[1]));
  const NA = Math.ceil((A1 - A0) / G), NB = Math.ceil((B1 - B0) / G), V = [];
  for (let i = 0; i <= NA; i++) { V[i] = []; for (let j = 0; j <= NB; j++) V[i][j] = H(A0 + i * G, B0 + j * G); }
  const lift = (h, k) => { const f = Math.max(0, Math.min(1, (h - k * FH) / FH)); return LIFT * Math.pow(Math.max(0, 1 - f / 0.32), 2); };
  // 지붕 판: 격자 삼각형을 H 구간 [lo, hi)로 잘라 (H는 삼각형 안에서 선형) 등고선을 따라 매끄러운 가장자리
  let area = 0, top = 0;
  const clip = (poly, L, keepAbove) => { const out = []; for (let m = 0; m < poly.length; m++) { const P1 = poly[m], P2 = poly[(m + 1) % poly.length], in1 = keepAbove ? P1[2] >= L : P1[2] < L, in2 = keepAbove ? P2[2] >= L : P2[2] < L;
      if (in1) out.push(P1); if (in1 !== in2) { const t = (L - P1[2]) / (P2[2] - P1[2]); out.push([P1[0] + (P2[0] - P1[0]) * t, P1[1] + (P2[1] - P1[1]) * t, L]); } } return out; };
  const hmax = Math.max(...V.flat()), KM = Math.floor(hmax / FH);
  for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([ii, jj]) => [A0 + ii * G, B0 + jj * G, V[ii][jj]]);
    const hm = Math.max(q[0][2], q[1][2], q[2][2], q[3][2]); if (hm < FH) continue;
    const hn = Math.min(q[0][2], q[1][2], q[2][2], q[3][2]);
    for (const T of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) for (let k = Math.max(1, Math.floor(hn / FH)); k <= Math.min(KM, Math.floor(hm / FH)); k++)
      for (const [lo, hi, kind] of [[k * FH, k * FH + 0.3 * FH, 'tile'], [k * FH + 0.3 * FH, k === KM ? 1e9 : (k + 1) * FH, 'plaster']]) {
        let poly = clip(clip(T, lo, true), hi, false); if (poly.length < 3) continue;
        const Z = (p, d) => { const z = k * FH + lift(p[2], k) + d; top = Math.max(top, z); return pt(p[0], p[1], z); };
        for (let m = 1; m < poly.length - 1; m++) { for (const d of [0, -0.3]) SURF[kind].push(Z(poly[0], d), Z(poly[m], d), Z(poly[m + 1], d));
          area += Math.abs((poly[m][0] - poly[0][0]) * (poly[m + 1][1] - poly[0][1]) - (poly[m + 1][0] - poly[0][0]) * (poly[m][1] - poly[0][1])) / 2 * (k === Math.max(1, Math.floor(hn / FH)) ? 1 : 0); }
      }
  }
  const cells = 0;
  // 마칭 스퀘어: 높이 L 등고선 선분들
  const iso = L => { const segs = [], X = (i, j, i2, j2) => { const h1 = V[i][j], h2 = V[i2][j2], t = (L - h1) / (h2 - h1); return [A0 + (i + (i2 - i) * t) * G, B0 + (j + (j2 - j) * t) * G]; };
    for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
      const e = [];
      if ((V[i][j] >= L) !== (V[i + 1][j] >= L)) e.push(X(i, j, i + 1, j));
      if ((V[i + 1][j] >= L) !== (V[i + 1][j + 1] >= L)) e.push(X(i + 1, j, i + 1, j + 1));
      if ((V[i + 1][j + 1] >= L) !== (V[i][j + 1] >= L)) e.push(X(i + 1, j + 1, i, j + 1));
      if ((V[i][j + 1] >= L) !== (V[i][j] >= L)) e.push(X(i, j + 1, i, j));
      if (e.length >= 2) segs.push([e[0], e[1]]); if (e.length === 4) segs.push([e[2], e[3]]);
    } return segs; };
  const maxK = Math.floor(Math.max(...V.flat()) / FH);
  for (let k = 1; k <= maxK; k++) {
    for (const [p, q] of iso(k * FH + 0.02)) box('ridge', pt(...p, k * FH + LIFT - 0.05), pt(...q, k * FH + LIFT - 0.05), 0.16, 0.4);   // 들린 처마 끝 (검은 띠)
    let n = 0;
    for (const [p, q] of iso(k * FH + 0.28 * FH)) {                                         // 그 층 바깥벽: 한지 창호 띠
      const z0 = (k - 1) * FH + 0.05, z1 = k * FH - 0.2;
      box('hanji', pt(...p, (z0 + z1) / 2), pt(...q, (z0 + z1) / 2), 0.06, z1 - z0);
      if (n++ % 4 === 0) add('sal', pt(...p, z0), pt(...p, z1), 0.035);
      if (n % 12 === 0) add('col', pt(...p, z0 - 0.05), pt(...p, k * FH + 0.1), 0.15);    // 집성목 기둥
    }
  }
  // 마당: 나무 한 그루씩 + 둘레 디딤
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const vd of plan.voids || []) {
    add('sarae', pt(vd.a, vd.b, 0), pt(vd.a + .2, vd.b, 4.5), 0.25);
    for (let k = 0; k < 120; k++) { const g = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * vd.r * 0.75, z = 3.5 + rnd() * 4 * (1 - rr / (vd.r + 1)), p0 = pt(vd.a + rr * Math.cos(g), vd.b + rr * Math.sin(g), z);
      add('leaf', p0, [p0[0] + (rnd() - .5) * 1.1, p0[1] + (rnd() - .5) * 1.1, p0[2] + (rnd() - .3)], 0.3 + rnd() * 0.2); }
  }
  if (plan.entry) box('slab', pt(plan.entry.a + 4, plan.entry.b, 0.05), pt(plan.entry.a - 1, plan.entry.b, 0.05), 4, 0.1);
  return {R, B, SURF, Q: [], stoneStrips: [], area, top, floors: maxK, H};
}

// ================= 한 장으로 이어진 비틀리는 지붕 (2026-11-28 밤 사용자: "새로 만든 지붕이 따로 논다 → 자연스럽게 연결")
//   덩어리마다 따로 얹던 비대칭 뿔 지붕을 한 장으로: 길이 방향(a)으로 밑높이 zb(a)가 덩어리 높이를 따라 매끄럽게 오르고,
//   뿔 위치 p(a)가 북(+1) → 남(−1) → 북으로 넘어가며 지붕이 비틀림. 베란다는 그 밑 툇마루, 둘레 기둥이 받침.
//   o = {c, u, D, blocks: [{a0, a1, ZT, deck, s(+1/−1/0)}] (동→서), HP 뿔 높이}
export function spine(o) {
  // 2026-11-28 밤 사용자: "단마다 나누고 베란다 남겨" → 지붕을 단(덩어리)마다 조각으로, 조각은 그 단 높이에 앉고 뿔 흐름 S(a)만 이어짐.
  //   지붕 덩어리는 전체를 덮고, 베란다 덩어리는 서쪽 절반(높은 단 쪽)만 덮어 동쪽 절반은 하늘로 열린 베란다.
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, D} = o, v = [-u[1], u[0]], HP = o.HP || 4.2, OVE = 1.2;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const GB = o.form === 'gable';
  const BL = o.blocks.map(b => ({...b, am: (b.a0 + b.a1) / 2, zb: b.ZT + (b.deck ? 3.65 : 1.6) - (GB ? 0.6 : 0)}));
  const sm = t => t * t * (3 - 2 * t);
  const interp = (pts, a) => { const P = [...pts].sort((x, y) => x[0] - y[0]); if (a <= P[0][0]) return P[0][1]; if (a >= P.at(-1)[0]) return P.at(-1)[1];
    for (let i = 1; i < P.length; i++) if (a <= P[i][0]) { const t = (a - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * sm(t); } };
  const S = a => interp(BL.filter(b => b.s).map(b => [b.am, b.s]), a);
  let y0 = -(D / 2 + 3), y1 = D / 2 + 5; const YP = D / 2 * 0.55;
  const fN = (y, p) => y <= p ? HP * Math.pow((y - y0) / (p - y0), 2.2) : -0.6 + (HP + 0.6) * Math.pow(1 - (y - p) / (y1 - p), 3);
  const fS = (y, p) => y >= p ? HP * Math.pow((y1 - y) / (y1 - p), 2.2) : -0.6 + (HP + 0.6) * Math.pow(1 - (p - y) / (p - y0), 3);
  const prof = (a, y) => { const s = S(a), p = s * YP, w = (s + 1) / 2; return w * fN(y, p) + (1 - w) * fS(y, p); };
  let PK = a => S(a) * YP;
  // 조각: [동쪽 끝, 서쪽 끝, 밑높이]. 지붕 단은 전체(+처마 1.2 m), 베란다 단은 서쪽 절반
  const pieces = BL.map((b, i) => {
    const aE = b.deck ? b.a0 + (b.a1 - b.a0) * (GB ? 0.7 : 0.5) : b.a1 + (i === 0 ? OVE : 0.6), aW = b.a0 - (i === BL.length - 1 ? OVE : 0.6);
    const last = i === BL.length - 1, first = i === 0;   // GPT 업데이트 이미지: 동쪽 길가는 낮고 넓게, 서쪽 꼭대기가 주인공
    return {aE, aW, zb: b.zb, b, RH: GB ? (first ? 2.8 : last ? 4.2 : 3.0 + 0.3 * i) : undefined, HORN: GB ? (first ? 1.5 : last ? 2.8 : 1.8 + 0.25 * i) : undefined, HB: GB ? (b.deck ? D / 2 - 1.0 : D / 2 + (first ? 3.0 : last ? 2.6 : 2.2)) : undefined, RHd: 0};   // 정자는 베란다 안쪽 폭 (아래층 처마와 안 겹치게)
  });
  if (GB) { const L = pieces.at(-1), w = L.aE - L.aW;   // 꼭대기 중층: 아래 지붕 위로 작은 맞배 한 겹 더
    pieces.push({aE: L.aE - w * 0.22, aW: L.aW + w * 0.22, zb: L.zb + 3.0, b: {...L.b, deck: false, upper: true}, RH: 3.0, HORN: 2.4, HB: D / 2 - 1.2}); }
  let Zp = (pc, a, y) => pc.zb + prof(a, y) + 0.7 * Math.pow(Math.abs(a - (pc.aE + pc.aW) / 2) / ((pc.aE - pc.aW) / 2), 4);   // 조각 양 끝 앙곡
  // 2026-11-28 밤 Seedream 이미지 B를 따라: 맞배 정자 지붕 — 용마루가 길이 방향으로 깊게 처지고 양 끝이 뿔처럼 솟음, 가로 단면은 오목한 물매
  if (GB) {
    const HB = D / 2 + 2.4, RH = o.RH || 3.6, HORN = o.HORN || 2.4; y0 = -HB; y1 = HB; PK = () => 0;
    Zp = (pc, a, y) => { const hb = pc.HB || HB, t = Math.abs(a - (pc.aE + pc.aW) / 2) / ((pc.aE - pc.aW) / 2), eave = pc.zb + 1.0 * Math.pow(t, 3), ridge = pc.zb + (pc.RH || RH) - 0.5 + (pc.HORN || HORN) * Math.min(1, (pc.aE - pc.aW) / 14) * Math.pow(t, 2.6);   // 짧은 조각은 뿔도 낮게 (국자 모양 방지)
      return eave + (ridge - eave) * Math.pow(Math.max(0, 1 - Math.abs(y) / hb), 1.6); };
  }
  const Z = (a, y) => { let m = Infinity; for (const pc of pieces) if (a >= pc.aW - 1e-6 && a <= pc.aE + 1e-6) m = Math.min(m, Zp(pc, a, y)); return m; };
  let top = 0;
  for (const pc of pieces) {
    const DRAW = o.roofs !== false;   // false: 지붕은 index에서 pavilion(roofOnly) 팔작으로, 여기선 받침만
    const RP = (a, y, d = 0) => pt(a, y, Zp(pc, a, y) + d), py0 = GB ? -(pc.HB || -y0) : y0, py1 = GB ? (pc.HB || y1) : y1;
    const NA = Math.max(4, Math.ceil((pc.aE - pc.aW) / 0.4)), NY = 36, As = Array.from({length: NA + 1}, (_, i) => pc.aW + (pc.aE - pc.aW) * i / NA), Ys = Array.from({length: NY + 1}, (_, j) => py0 + (py1 - py0) * j / NY);
    if (DRAW) {
    for (let i = 0; i < NA; i++) for (let j = 0; j < NY; j++) for (const d of [0, -0.32]) {
      const a = RP(As[i], Ys[j], d), b = RP(As[i + 1], Ys[j], d), cc = RP(As[i + 1], Ys[j + 1], d), e = RP(As[i], Ys[j + 1], d); SURF.tile.push(a, b, cc, a, cc, e); }
    for (const a of [pc.aW, pc.aE]) for (let j = 0; j < NY; j++) { const p1 = RP(a, Ys[j]), p2 = RP(a, Ys[j + 1]); SURF.tile.push(p1, p2, up(p2, -.32), p1, up(p2, -.32), up(p1, -.32)); }
    for (let i = 0; i <= NA; i++) { for (let j = 0; j < NY; j++) add('tileRib', RP(As[i], Ys[j], .1), RP(As[i], Ys[j + 1], .1), 0.06);
      for (const y of [py0, py1]) add('makse', RP(As[i], y, .1), RP(As[i], y, -.15), 0.09); }
    for (let i = 0; i < NA; i++) { box('ridge', RP(As[i], PK(As[i]), .3), RP(As[i + 1], PK(As[i + 1]), .3), 0.45, 0.55);
      for (const y of [py0, py1]) box('ridge', RP(As[i], y, -.15), RP(As[i + 1], y, -.15), 0.16, 0.45); }
    for (const a of [pc.aW, pc.aE]) { box('mangwa', RP(a, PK(a), .6), RP(a, PK(a), 1.3), 0.55, 0.55); top = Math.max(top, Zp(pc, a, PK(a)) + 1.3); }
    if (GB) for (const a of [pc.aW, pc.aE]) {                                                   // 박공: 박공널 + 대들보·동자주·솟을합장 (열린 나무 틀)
      const yb = pc.b.deck ? pc.HB - 1.2 : D / 2, ai = a + (a === pc.aW ? 0.6 : -0.6), ze = Zp(pc, ai, yb), zr = Zp(pc, ai, 0);
      for (const y of [-1, 1]) box('pungpan', RP(ai, y * ((pc.HB || D / 2 + 2.4) - 0.1), -0.1), RP(ai, 0, -0.1), 0.12, 0.5);
      box('beam', pt(ai, -yb, ze - 0.4), pt(ai, yb, ze - 0.4), 0.3, 0.4);
      add('post', pt(ai, 0, ze - 0.2), pt(ai, 0, zr - 0.4), 0.14);
      for (const y of [-1, 1]) { add('brace', pt(ai, y * yb * 0.8, ze - 0.2), pt(ai, 0, zr - 0.5), 0.1); add('post', pt(ai, y * yb / 2, ze - 0.2), pt(ai, y * yb / 2, Zp(pc, ai, y * yb / 2) - 0.4), 0.1); }
      box('mangwa', RP(a, 0, 0.9), [RP(a, 0, 0.9)[0] + (a === pc.aW ? -0.6 : 0.6) * u[0], RP(a, 0, 0.9)[1] + (a === pc.aW ? -0.6 : 0.6) * u[1], Zp(pc, a, 0) + 2.0], 0.5, 0.5);   // 치미처럼 바깥으로 말린 뿔 끝
    }
    } else for (const a of [pc.aW, pc.aE]) top = Math.max(top, Zp(pc, a, 0));
    const ZTOP = (a, y) => DRAW ? Zp(pc, a, y) : pc.zb + 0.55;   // 팔작(roofOnly)일 땐 기둥·살은 처마 밑까지
    // 받침: 베란다 조각은 데크 위 기둥 (조각 동쪽 끝 줄 + 긴 두 면), 지붕 단은 다락 양 끝 세로 살
    const b = pc.b;
    if (b.deck) { const aEnd = pc.aE - (GB ? 0.6 : 0), yy = GB ? pc.HB - 1.2 : D / 2, n = Math.max(1, Math.round((aEnd - b.a0) / 3.6));
      for (let k = 0; k <= n; k++) { const a = b.a0 + (aEnd - b.a0) * k / n; for (const y of [-yy, yy]) { const q = pt(a, y, b.ZT + 0.75); add('col', q, [q[0], q[1], ZTOP(a, y) - 0.35], 0.17); } }
      for (let y = -yy + 3.6; y < yy - 1; y += 3.6) { const q = pt(aEnd, y, b.ZT + 0.75); add('col', q, [q[0], q[1], ZTOP(aEnd, y) - 0.35], 0.17); }
      for (let i = 0; i < n; i++) { const a0 = b.a0 + (aEnd - b.a0) * i / n, a1 = b.a0 + (aEnd - b.a0) * (i + 1) / n; for (const y of [-yy, yy]) { box('changbang', pt(a0, y, b.ZT + 3.0), pt(a1, y, b.ZT + 3.0), 0.2, 0.28);
        add('brace', pt(a0, y, b.ZT + 2.1), pt(a0 + 0.9, y, b.ZT + 2.95), 0.07); add('brace', pt(a1, y, b.ZT + 2.1), pt(a1 - 0.9, y, b.ZT + 2.95), 0.07); } }   // 기둥 머리 창방 + 까치발 가새
      for (let k = 0; k < 3; k++) { const a = aEnd + 0.8 + (b.a1 - aEnd - 1.2) * (k + 0.5) / 3; for (const y of [-D / 2 + 0.7, D / 2 - 0.7]) { const q = pt(a, y, b.ZT + 0.8); add('stone', q, up(q, 0.45), 0.28); add('leaf', up(q, 0.5), up(q, 1.1), 0.4); } }   // 베란다 화분
    } else if (b.upper) { const hw = D / 2 - 2.6, za = pieces.at(-2).zb + 1.0;   // 중층 누각: 기둥 + 한지 띠
      for (const [a0, a1] of [[pc.aW + 0.8, pc.aE - 0.8]]) for (const y of [-hw, hw]) { box('hanji', pt(a0, y, (za + pc.zb) / 2 + 0.3), pt(a1, y, (za + pc.zb) / 2 + 0.3), 0.06, pc.zb - za - 0.6);
        for (let k = 0; k <= 4; k++) { const q = pt(a0 + (a1 - a0) * k / 4, y, za); add('col', q, [q[0], q[1], ZTOP(a0 + (a1 - a0) * k / 4, y) - 0.3], 0.16); } }
      for (const a of [pc.aW + 0.8, pc.aE - 0.8]) box('hanji', pt(a, -hw, (za + pc.zb) / 2 + 0.3), pt(a, hw, (za + pc.zb) / 2 + 0.3), 0.06, pc.zb - za - 0.6);
    } else for (const a of [b.a1, b.a0]) for (let y = -D / 2; y <= D / 2 + 1e-6; y += 0.45) { const q = pt(a, y, b.ZT + 0.6); add('sal', q, [q[0], q[1], ZTOP(a, y) - 0.35], 0.04); }
  }
  return {R, B, SURF, Q: [], stoneStrips: [], area: 0, top, Z, pieces};
}


// ================= 돌아 오르는 마당 타워 (2026-11-29 사용자: "쌈지길처럼 돌아 올라가는 타워")
//   가운데 긴 마당을 경사로(약 3%)가 LAPS바퀴 돌아 오르고, 바깥 띠(3.6 m)는 경사로 높이를 따라 칸마다 한 뼘씩 오르는 가게.
//   칸마다 바깥에 기와 눈썹처마 → 입면에 나선 띠. 마지막 바퀴는 옥상 길, 끝(인사동길 쪽 대문 위)에 팔작 문루. 네 모서리는 RC 코어(계단·승강기).
export function ssamzi(o) {
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u} = o, v = [-u[1], u[0]], FH = o.FH || 3.3, LAPS = o.laps ?? 2, RA = o.RA || 22.8, RB = o.RB || 4.3, IN = 1.1, SH = 3.6, OUT = IN + SH;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  // 경사로 중심선: 동쪽 가운데에서 출발해 북 → 서 → 남 → 동으로 (반시계)
  const SEG = [[RA, 0, 0, 1, RB], [RA, RB, -1, 0, 2 * RA], [-RA, RB, 0, -1, 2 * RB], [-RA, -RB, 1, 0, 2 * RA], [RA, -RB, 0, 1, RB]];   // 시작 a,b · 방향 · 길이
  const P = SEG.reduce((s, q) => s + q[4], 0), S0 = []; SEG.reduce((s, q, i) => (S0[i] = s) + q[4], 0);
  const Q = (k, t, off, z) => { const [a, b, da, db] = SEG[k]; return pt(a + da * t + db * off, b + db * t - da * off, z); };   // 바깥 법선 = (db, −da)
  const zs = s => s / P * FH;
  const ZTOP = (LAPS + 1) * FH;
  // 경사로 판 + 안쪽 난간 (옥상 바퀴까지)
  for (let l = 0; l <= LAPS; l++) SEG.forEach(([, , , , L], k) => {
    const n = Math.ceil(L / 0.9);
    for (let i = 0; i < n; i++) {
      const t0 = L * i / n, t1 = L * (i + 1) / n, z0 = zs(l * P + S0[k] + t0), z1 = zs(l * P + S0[k] + t1);
      box('slab', Q(k, t0, 0, z0 - 0.13), Q(k, t1, 0, z1 - 0.13), 2.2, 0.25);
      box('rail', Q(k, t0, -IN + 0.05, z0 + 1.0), Q(k, t1, -IN + 0.05, z1 + 1.0), 0.08, 0.08);
      if (i % 2 === 0) add('rail', Q(k, t0, -IN + 0.05, z0), Q(k, t0, -IN + 0.05, z0 + 1.0), 0.04);
    }
  });
  for (const [sa, sb] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const k = sa > 0 ? (sb > 0 ? 1 : 4) : (sb > 0 ? 2 : 3);
    for (let l = 0; l <= LAPS; l++) { const z = zs(l * P + S0[k]); box('slab', pt(sa * RA - 1.1, sb * RB, z - 0.13), pt(sa * RA + 1.1, sb * RB, z - 0.13), 2.2, 0.25); }   // 경사로 모서리 판
    const H = LAPS * FH + 1.6, ac = sa * (RA + 2.9), bc = sb * (RB + 2.9);                                                                // RC 코어
    box('wall', pt(ac - 1.8, bc, H / 2), pt(ac + 1.8, bc, H / 2), 3.6, H);
    box('ridge', pt(ac - 2.1, bc, H + 0.1), pt(ac + 2.1, bc, H + 0.1), 4.2, 0.2);
  }
  // 안쪽 기둥 (경사로를 받침, 마당 쪽 집성목 기둥)
  SEG.forEach(([, , , , L], k) => { for (let t = k === 0 ? 0 : 1.8; t < L - 0.5; t += 3.6) add('col', Q(k, t, -IN + 0.25, 0), Q(k, t, -IN + 0.25, ZTOP - 0.2), 0.14); });
  // 가게 칸
  let units = 0;
  for (let l = 0; l <= LAPS; l++) SEG.forEach(([, , , , L], k) => {
    const n = Math.max(1, Math.round(L / 3.6));
    for (let i = 0; i < n; i++) {
      const t0 = L * i / n, t1 = L * (i + 1) / n, zf = zs(l * P + S0[k] + (t0 + t1) / 2), M = IN + SH / 2;
      box('slab', Q(k, t0, M, zf - 0.15), Q(k, t1, M, zf - 0.15), SH, 0.3);                                      // 바닥 = 아랫바퀴 칸의 지붕
      if (l === LAPS) {                                                                                           // 옥상 길: 바깥 난간만
        box('rail', Q(k, t0, OUT - 0.1, zf + 1.0), Q(k, t1, OUT - 0.1, zf + 1.0), 0.1, 0.08);
        for (let t = t0; t < t1; t += 1.2) add('rail', Q(k, t, OUT - 0.1, zf), Q(k, t, OUT - 0.1, zf + 1.0), 0.05);
        continue;
      }
      if (l === 0 && zf > 0.05) box('stone', Q(k, t0, M, zf / 2), Q(k, t1, M, zf / 2), SH, zf);                // 첫 바퀴 아래 기단
      add('col', Q(k, t0, OUT, zf), Q(k, t0, OUT, zf + FH), 0.14);
      if (l === 0 && k === 0 && i === 0) continue;                                                                // 인사동길 대문 (열린 칸)
      units++;
      box('wall', Q(k, t0, OUT, zf + 0.45), Q(k, t1, OUT, zf + 0.45), 0.16, 0.9);                                 // 머름 회벽
      box('hanji', Q(k, t0, OUT, zf + 1.8), Q(k, t1, OUT, zf + 1.8), 0.08, 1.8);                                  // 바깥 창호
      box('inbang', Q(k, t0, OUT, zf + 2.85), Q(k, t1, OUT, zf + 2.85), 0.2, 0.3);
      for (let t = t0 + 0.6; t < t1 - 0.1; t += 0.6) add('sal', Q(k, t, OUT + 0.06, zf + 0.9), Q(k, t, OUT + 0.06, zf + 2.7), 0.025);
      box('hanji', Q(k, t0, IN, zf + 1.4), Q(k, t1, IN, zf + 1.4), 0.06, 2.4);                                    // 경사로 쪽 가게 문
      for (let t = t0 + 0.45; t < t1 - 0.1; t += 0.45) add('sal', Q(k, t, IN - 0.05, zf + 0.2), Q(k, t, IN - 0.05, zf + 2.6), 0.02);
      const e0 = Q(k, t0 - 0.05, OUT, zf + 3.1), e1 = Q(k, t1 + 0.05, OUT, zf + 3.1), f1 = Q(k, t1 + 0.05, OUT + 1.1, zf + 2.72), f0 = Q(k, t0 - 0.05, OUT + 1.1, zf + 2.72);
      SURF.tile.push(e0, e1, f1, e0, f1, f0);                                                                     // 눈썹처마 (칸마다 한 뼘씩 올라 나선 띠)
      box('ridge', f0, f1, 0.16, 0.2);
      for (let t = t0 + 0.15; t < t1; t += 0.3) add('tileRib', Q(k, t, OUT, zf + 3.15), Q(k, t, OUT + 1.1, zf + 2.77), 0.05);
    }
  });
  // 마당: 박석 + 나무 두 그루
  box('paving', pt(-RA + IN, 0, 0.42), pt(RA - IN, 0, 0.42), 2 * (RB - IN), 0.06);   // 대지 반투명 면 위로
  let sd = 13; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const ta of [-9, 7]) { add('sarae', pt(ta, 0, 0), pt(ta + .2, 0, 5), 0.22);
    for (let k = 0; k < 110; k++) { const g = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 2.6, z = 4 + rnd() * 3.5, p0 = pt(ta + rr * Math.cos(g), rr * Math.sin(g) * 0.8, z);
      add('leaf', p0, [p0[0] + (rnd() - .5) * 1.1, p0[1] + (rnd() - .5) * 1.1, p0[2] + (rnd() - .3)], 0.3 + rnd() * 0.2); } }
  // 문루: 옥상 길 끝 (동쪽 가운데, 대문 위) 팔작 정자
  const ma = RA + OUT / 2 - IN / 2, MW = OUT + IN - 0.4, MD = 8.0, zr = ZTOP;
  box('slab', pt(ma - MW / 2, 0, zr - 0.15), pt(ma + MW / 2, 0, zr - 0.15), MD, 0.3);
  for (const a of [ma - MW / 2 + 0.2, ma + MW / 2 - 0.2]) for (const b of [-MD / 2 + 0.2, 0, MD / 2 - 0.2]) add('col', pt(a, b, 0), pt(a, b, zr + 3.0), 0.17);
  for (const b of [-MD / 2 + 0.2, MD / 2 - 0.2]) box('rail', pt(ma - MW / 2, b, zr + 0.9), pt(ma + MW / 2, b, zr + 0.9), 0.1, 0.08);
  const ov = 1.6, Rf = pavilion({c, u: v, oa: 0, ob: -ma, W: MD, D: MW, N: 0, FH: 3, z0: zr + 3.0 - 0.15, OV: ov, roofOnly: true, LIFT: 0.9, PULL: 0.6, RH: MW / 2 * 0.5, RG: 0.55});
  for (const kk of ['R', 'B']) for (const [t, l] of Object.entries(Rf[kk])) ((kk === 'R' ? R : B)[t] ||= []).push(...l);
  SURF.tile.push(...Rf.SURF.tile);
  const W0 = 2 * (RA + OUT), D0 = 2 * (RB + OUT);
  return {R, B, SURF, Q: [], stoneStrips: [], area: W0 * D0 - (2 * (RA - IN)) * (2 * (RB - IN)), top: Rf.top, units, W0, D0, ZTOP};
}

// ================= 점·선으로 그리는 유선형 집 (2026-11-29 사용자: "웹에서 점 찍기, 건물 폭·높이도 정하고, 선이 갈라질 수도 있게")
//   nodes: [x, y, H(처마 높이), w(벽 사이 폭)] (월드 좌표), edges: [[i, j], ...] — 갈래 가능한 그래프
//   선마다 매끄러운 곡선(이웃 점으로 접선 정함)을 따라 폭·높이가 부드럽게 바뀌는 띠 집: 층마다 기와 눈썹처마 띠, 위는 휜 기와지붕
export function paths(o) {
  const R = {}, B = {}, SURF = {tile: []}, FH = o.FH || 3.3;
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const N = o.nodes, E = o.edges.filter(([i, j]) => N[i] && N[j] && i !== j), nb = N.map(() => []);
  for (const [i, j] of E) { nb[i].push(j); nb[j].push(i); }
  const unit = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
  const tanAt = (i, j) => {                       // i에서 j 쪽으로 가는 접선: 이웃이 둘이면 매끄럽게 이어 줌
    if (nb[i].length === 2) { const k = nb[i][0] === j ? nb[i][1] : nb[i][0]; return unit(N[j][0] - N[k][0], N[j][1] - N[k][1]); }
    return unit(N[j][0] - N[i][0], N[j][1] - N[i][1]);
  };
  const sm = t => t * t * (3 - 2 * t);
  let top = 0, area = 0, nSeg = 0; const lines = [];
  for (const [i, j] of E) {
    const [x0, y0, h0, w0] = N[i], [x1, y1, h1, w1] = N[j], L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.5) continue;
    const m0 = tanAt(i, j), m1i = tanAt(j, i), m1 = [-m1i[0], -m1i[1]];
    const n = Math.max(2, Math.ceil(L / 0.6)), q = [];
    for (let s = 0; s <= n; s++) {
      const t = s / n, a = 2 * t ** 3 - 3 * t ** 2 + 1, b = t ** 3 - 2 * t ** 2 + t, c = -2 * t ** 3 + 3 * t ** 2, d = t ** 3 - t ** 2;
      const x = a * x0 + b * m0[0] * L + c * x1 + d * m1[0] * L, y = a * y0 + b * m0[1] * L + c * y1 + d * m1[1] * L;
      q.push({x, y, H: h0 + (h1 - h0) * sm(t), w: w0 + (w1 - w0) * sm(t)});
    }
    q.forEach((p, k) => { const A = q[Math.max(0, k - 1)], Bq = q[Math.min(n, k + 1)], [tx, ty] = unit(Bq.x - A.x, Bq.y - A.y); p.nx = -ty; p.ny = tx; });
    lines.push(q.map(p => [p.x, p.y]));
    const at = (p, off, z) => [p.x + p.nx * off, p.y + p.ny * off, z];
    for (let k = 0; k < n; k++) {
      const p = q[k], r = q[k + 1], H = (p.H + r.H) / 2, w = (p.w + r.w) / 2, hw = w / 2, OV = 1.3, RISE = w * 0.3;
      area += Math.hypot(r.x - p.x, r.y - p.y) * (w + 2 * OV);
      box('stone', at(p, 0, 0.22), at(r, 0, 0.22), w + 0.8, 0.45);                                   // 기단
      for (const sd of [-1, 1]) {
        const ph = p.w / 2 * sd, rh = r.w / 2 * sd;
        for (let f = 0, zf = 0.45; zf < H - 1.2; f++, zf = f * FH) {
          const zt = Math.min((f + 1) * FH, H);
          box('wall', at(p, ph, zf + 0.35), at(r, rh, zf + 0.35), 0.16, 0.7);                         // 머름 회벽
          box('hanji', at(p, ph, (zf + 0.7 + zt - 0.25) / 2), at(r, rh, (zf + 0.7 + zt - 0.25) / 2), 0.08, Math.max(0.3, zt - 0.95 - zf));
          add('sal', at(p, ph * 1.01, zf + 0.7), at(p, ph * 1.01, zt - 0.25), 0.025);
          if ((f + 1) * FH < H - 1.0) {                                                                // 층 사이 눈썹처마
            const e0 = at(p, ph, (f + 1) * FH + 0.05), e1 = at(r, rh, (f + 1) * FH + 0.05), g1 = at(r, rh + sd * 1.0, (f + 1) * FH - 0.3), g0 = at(p, ph + sd * 1.0, (f + 1) * FH - 0.3);
            SURF.tile.push(e0, e1, g1, e0, g1, g0); box('ridge', g0, g1, 0.14, 0.18);
          }
        }
        if (k % 6 === 0) add('col', at(p, ph, 0.45), at(p, ph, p.H), 0.15);                           // 집성목 기둥 (약 3.6 m)
        // 지붕: 처마(바깥, 살짝 들림) → 용마루, 오목하게 휨
        const prof = (pp, u) => { const ww = pp.w / 2 + OV, x = ww * (1 - u), z = pp.H + 0.35 * (1 - u) ** 3 + pp.w * 0.3 * Math.pow(u, 1.5); return at(pp, sd * x, z); };
        for (let s = 0; s < 4; s++) { const u0 = s / 4, u1 = (s + 1) / 4, A0 = prof(p, u0), A1 = prof(r, u0), B1 = prof(r, u1), B0 = prof(p, u1); SURF.tile.push(A0, A1, B1, A0, B1, B0); }
        add('tileRib', prof(p, 0), prof(p, 0.5), 0.06); add('tileRib', prof(p, 0.5), prof(p, 1), 0.06);
        box('ridge', prof(p, 0), prof(r, 0), 0.2, 0.25);                                                 // 처마 끝
      }
      box('ridge', at(p, 0, p.H + p.w * 0.3 + 0.3), at(r, 0, r.H + r.w * 0.3 + 0.3), 0.5, 0.55);          // 용마루
      top = Math.max(top, H + RISE + 0.6); nSeg++;
    }
    for (const [p, end] of [[q[0], i], [q[n], j]]) if (nb[end].length === 1) {                        // 끝 마구리: 창호 벽
      box('hanji', at(p, -p.w / 2, p.H / 2 + 0.2), at(p, p.w / 2, p.H / 2 + 0.2), 0.08, p.H - 0.4);
      for (let f = 0.6; f < p.w - 0.3; f += 0.6) add('sal', at(p, -p.w / 2 + f, 0.5), at(p, -p.w / 2 + f, p.H - 0.2), 0.025);
    }
  }
  return {R, B, SURF, Q: [], stoneStrips: [], area, top, lines, nSeg};
}

// ================= 비튼 탑 (2026-11-30 사용자: "Let's Play Grasshopper Together EX 106 Twist + Surface split 을 한옥으로")
//   GH: Polygon → Move Z → Loft → Twist → Iso Curve → Surface Split → Offset Surface
//   여기: 둥근 다각형 단면을 3.3 m 층마다 올리며 비틀고(Twist), 아래 몇 층은 면을 세로로 갈라(Surface Split) 띄운(Offset) 나무 띠,
//         위층은 한지 창호 + 비틀린 살 격자, 층 사이 기와 눈썹처마, 꼭대기는 추녀가 들린 모임 기와지붕
export function twist(o) {
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u} = o, v = [-u[1], u[0]], n = o.sides || 3, RAD = o.R || 11, ASP = o.asp || 0.62, FH = 3.3, NF = o.floors || 8, NS = o.split ?? 3;
  const TW = (o.twist ?? 150) * Math.PI / 180, Z0 = 0.45, HT = Z0 + NF * FH, M = 48;
  const s = t => 0.75 + 0.3 * Math.sin(Math.PI * t) - 0.25 * t ** 3;                     // 아래 좁고 가운데 부풀고 위로 가늘어짐
  const rp = k => { const w = 2 * Math.PI / n, f = ((2 * Math.PI * k / M) % w) - w / 2; return 0.6 * Math.cos(Math.PI / n) / Math.cos(f) + 0.4 * 0.93; };   // 둥근 다각형
  const RP = Array.from({length: M}, (_, k) => rp(k)), rMin = Math.min(...RP), rMax = Math.max(...RP);
  const P = (k, z, d = 0) => {                                                            // 단면 k번 점, 높이 z, 바깥으로 d m
    k = ((k % M) + M) % M; const t = Math.min(1, Math.max(0, z / HT)), th = TW * t, ph = 2 * Math.PI * k / M, r = RAD * RP[k] * s(t) + d;
    const a = r * Math.cos(ph), b = r * Math.sin(ph) * ASP, a2 = a * Math.cos(th) - b * Math.sin(th), b2 = a * Math.sin(th) + b * Math.cos(th);
    return [c[0] + u[0] * a2 + v[0] * b2, c[1] + u[1] * a2 + v[1] * b2, z];
  };
  const SUB = 3, corners = Array.from({length: n}, (_, i) => i * M / n);
  for (let k = 0; k < M; k++) box('stone', P(k, 0.22, 0.6), P(k + 1, 0.22, 0.6), 1.4, 0.45);   // 기단
  for (let f = 0; f < NF; f++) {
    const zf = Z0 + f * FH, zt = zf + FH, lower = f < NS;
    for (let k = 0; k < M; k++) {
      box('slab', P(k, zf), P(k + 1, zf), 0.35, 0.3);                                     // 층 바닥 테두리
      for (let j = 0; j < SUB; j++) {
        const za = zf + j * FH / SUB, zb = za + FH / SUB, zm = (za + zb) / 2;
        box(lower && j === 0 ? 'wall' : 'hanji', P(k, zm), P(k + 1, zm), 0.08, FH / SUB);     // 벽: 아래층 머름 회벽, 나머지 한지
        if (lower) { if (k % 2 === 0) box('inbang', P(k, za, 0.6), P(k, zb, 0.6), 0.14, 0.9); }   // 갈라 띄운 나무 띠
        else add('sal', P(k, za, 0.05), P(k, zb, 0.05), 0.03);                            // 비틀린 살
      }
      if (!lower) box('rail', P(k, zf + FH / 2, 0.05), P(k + 1, zf + FH / 2, 0.05), 0.05, 0.06);
      if (f < NF - 1) {                                                                   // 층 사이 기와 눈썹처마
        const d = lower ? 1.4 : 1.0, e0 = P(k, zt), e1 = P(k + 1, zt), g1 = P(k + 1, zt - 0.35, d), g0 = P(k, zt - 0.35, d);
        SURF.tile.push(e0, e1, g1, e0, g1, g0); box('ridge', g0, g1, 0.14, 0.18);
      }
    }
    for (const k of corners) for (let j = 0; j < SUB; j++) add('col', P(k, zf + j * FH / SUB, -0.3), P(k, zf + (j + 1) * FH / SUB, -0.3), 0.22);   // 모서리 집성목 기둥
  }
  // 모임 기와지붕: 처마는 바깥 1.6 m, 모서리(추녀)는 들리고, 가운데로 오목하게 솟음
  const RISE = 0.45 * RAD * s(1), cen = [c[0], c[1]], NR = 5;
  const ring = (k, q) => { const e = P(k, HT, 1.6), cw = (RP[((k % M) + M) % M] - rMin) / (rMax - rMin), lift = 0.8 * cw * cw;
    return [cen[0] + (e[0] - cen[0]) * (1 - q), cen[1] + (e[1] - cen[1]) * (1 - q), HT + lift * (1 - q) ** 2 + RISE * Math.pow(q, 1.6)]; };
  for (let k = 0; k < M; k++) for (let i = 0; i < NR; i++) {
    const q0 = i / NR, q1 = (i + 1) / NR, A0 = ring(k, q0), A1 = ring(k + 1, q0), B1 = ring(k + 1, q1), B0 = ring(k, q1);
    SURF.tile.push(A0, A1, B1, A0, B1, B0);
  }
  for (let k = 0; k < M; k++) box('ridge', ring(k, 0), ring(k + 1, 0), 0.2, 0.25);           // 처마 끝
  for (const k of corners) for (let i = 0; i < NR; i++) box('ridge', ring(k, i / NR), ring(k, (i + 1) / NR), 0.3, 0.3);   // 추녀마루
  add('ridge', [cen[0], cen[1], HT + RISE], [cen[0], cen[1], HT + RISE + 1.2], 0.25);       // 절병통
  let area = 0; for (let k = 0; k < M; k++) { const p = P(k, HT * 0.5), q = P(k + 1, HT * 0.5); area += (p[0] * q[1] - q[0] * p[1]) / 2; }   // 가장 부푼 층 기준
  return {R, B, SURF, Q: [], stoneStrips: [], area: Math.abs(area), top: HT + RISE + 1.2, floors: NF, split: NS, twistDeg: o.twist ?? 150};
}

// ================= 긴 채 + 3단 누각 (2026-11-30 사용자 그림: 왼쪽 2층 긴 채 팔작지붕, 오른쪽 겹처마로 3단 올라가는 누각, 높은 돌 기단, 바깥 계단, 층마다 난간)
export function nugak(o) {
  const R = {}, B = {}, SURF = {tile: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const merge = G => { for (const [t, l] of Object.entries(G.R)) (R[t] ||= []).push(...l); for (const [t, l] of Object.entries(G.B)) (B[t] ||= []).push(...l); SURF.tile.push(...G.SURF.tile); return G; };
  const {c, u} = o, v = [-u[1], u[0]], ZB = 1.6, FH = 3.6;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const up = (p, d) => [p[0], p[1], p[2] + d];
  const rail = (a0, b0, a1, b1, z) => {                                                 // 계자난간 한 줄
    const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(2, Math.round(L / 1.2));
    for (let j = 0; j <= n; j++) { const f = j / n, q = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, z); add('rail', q, up(q, 0.9), 0.06); }
    box('rail', pt(a0, b0, z + 0.9), pt(a1, b1, z + 0.9), 0.14, 0.1); box('rail', pt(a0, b0, z + 0.15), pt(a1, b1, z + 0.15), 0.08, 0.08);
    for (let j = 0; j < n * 4; j++) { const f = (j + 0.5) / (n * 4), q = pt(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, z + 0.2); add('sal', q, up(q, 0.55), 0.022); }
  };
  const ring = (ac, W, D, z, m = 0.6) => { const a0 = ac - W / 2 - m, a1 = ac + W / 2 + m, b0 = -D / 2 - m, b1 = D / 2 + m; rail(a0, b0, a1, b0, z); rail(a1, b0, a1, b1, z); rail(a1, b1, a0, b1, z); rail(a0, b1, a0, b0, z); };
  const deck = (ac, W, D, z, m) => { box('slab', pt(ac - W / 2 - m, 0, z - 0.15), pt(ac + W / 2 + m, 0, z - 0.15), D + 2 * m, 0.3);
    for (let b = -D / 2 - m + 0.15; b < D / 2 + m; b += 0.3) box('boaji', pt(ac - W / 2 - m, b, z + 0.02), pt(ac + W / 2 + m, b, z + 0.02), 0.26, 0.04); };
  // 높은 장대석 기단 (가운데 앞쪽으로 오르는 돌계단)
  const A0 = -27, A1 = 17, DB = 16;
  for (let i = 0; i < 4; i++) box('stone', pt(A0 + i * 0.25, 0, i * ZB / 4 + ZB / 8), pt(A1 - i * 0.25, 0, i * ZB / 4 + ZB / 8), DB - i * 0.5, ZB / 4);
  for (let i = 0; i < 8; i++) box('stone', pt(-4, -DB / 2 - 2.6 + i * 0.33, (i + 0.5) * ZB / 8), pt(0, -DB / 2 - 2.6 + i * 0.33, (i + 0.5) * ZB / 8), 0.33, ZB / 8 + 0.02);
  // 왼쪽 긴 채: 2층, 앞에 2층 툇마루 난간
  const WA = -15, WW = 21, WD = 10;
  merge(pavilion({c, u, oa: WA, W: WW, D: WD, N: 2, FH, z0: ZB, base: false, OV: 2.4, LIFT: 1.2}));
  deck(WA, WW, WD, ZB + FH, 1.0); ring(WA, WW, WD, ZB + FH, 0.9);
  // 공포: 기둥머리·기둥 사이마다 3단으로 바깥에 내민 첨차·살미 (2026-11-30 GPT 렌더에서 읽음: 처마 밑 공포가 촘촘함)
  const gongpo = (ac, W, D, z) => {
    const sides = [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [W / 2, D / 2, -W / 2, D / 2], [-W / 2, D / 2, -W / 2, -D / 2]];
    for (const [a0, b0, a1, b1] of sides) {
      const L = Math.hypot(a1 - a0, b1 - b0), da = (a1 - a0) / L, db = (b1 - b0) / L, na = db, nbb = -da, n = Math.max(2, Math.round(L / 1.8));
      box('changbang', pt(ac + a0, b0, z - 0.25), pt(ac + a1, b1, z - 0.25), 0.3, 0.3);                       // 창방
      box('pyeongbang', pt(ac + a0 + na * 0.05, b0 + nbb * 0.05, z), pt(ac + a1 + na * 0.05, b1 + nbb * 0.05, z), 0.32, 0.18);   // 평방
      for (let j = 0; j <= n; j++) {
        const f = j / n, a = ac + a0 + (a1 - a0) * f, b = b0 + (b1 - b0) * f;
        for (let k = 0; k < 3; k++) {
          const zk = z + 0.2 + k * 0.2, out = 0.35 + k * 0.4, half = 0.35 + k * 0.12;
          box('cap', pt(a - na * 0.2, b - nbb * 0.2, zk), pt(a + na * out, b + nbb * out, zk), 0.16, 0.18);   // 살미 (바깥으로)
          box('soro', pt(a + na * out * 0.85 - da * half, b + nbb * out * 0.85 - db * half, zk + 0.1), pt(a + na * out * 0.85 + da * half, b + nbb * out * 0.85 + db * half, zk + 0.1), 0.16, 0.14);   // 첨차
        }
      }
    }
  };
  gongpo(WA, WW, WD, ZB + 2 * FH);
  // 오른쪽 누각 (렌더 따라 다시): 1·2층 몸채 + 2층 툇마루 → 1단 차양 지붕 → 지붕 위 난간 툇마루 2단 → 2단 차양 → 짧은 3단 + 꼭대기 팔작
  const TA = 8, T1W = 14, T1D = 12, Z1 = ZB + 2 * FH;
  merge(pavilion({c, u, oa: TA, W: T1W, D: T1D, N: 2, FH, z0: ZB, base: false, noRoof: true}));
  deck(TA, T1W, T1D, ZB + FH, 1.2); ring(TA, T1W, T1D, ZB + FH, 1.1);                                         // 누각 2층 툇마루
  gongpo(TA, T1W, T1D, Z1);
  merge(pavilion({c, u, oa: TA, W: T1W, D: T1D, N: 0, FH, z0: Z1, roofOnly: true, OV: 2.8, RH: 1.5, RG: 0.6, LIFT: 1.6}));   // 1단 차양
  const T2W = 10.5, T2D = 9, Z2 = Z1 + 1.6;
  deck(TA, T2W, T2D, Z2, 1.2); ring(TA, T2W, T2D, Z2, 1.1);                                                    // 지붕 위 난간 툇마루
  merge(pavilion({c, u, oa: TA, W: T2W, D: T2D, N: 1, FH: 3.4, z0: Z2, base: false, noRoof: true}));
  gongpo(TA, T2W, T2D, Z2 + 3.4);
  merge(pavilion({c, u, oa: TA, W: T2W, D: T2D, N: 0, FH, z0: Z2 + 3.4, roofOnly: true, OV: 2.5, RH: 1.3, RG: 0.6, LIFT: 1.5}));   // 2단 차양
  const T3W = 8, T3D = 7, Z3 = Z2 + 3.4 + 1.4;
  const top = merge(pavilion({c, u, oa: TA, W: T3W, D: T3D, N: 1, FH: 2.8, z0: Z3, base: false, OV: 2.8, LIFT: 1.7}));                     // 3단 팔작
  gongpo(TA, T3W, T3D, Z3 + 2.8);
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) add('col', pt(TA + sa * T2W / 2, sb * T2D / 2, Z1 - 0.2), pt(TA + sa * T2W / 2, sb * T2D / 2, Z2), 0.2);   // 위층 기둥이 아래로 이어짐
  // 바깥 나무 계단: 마당에서 누각 2층 툇마루로 (중간 참)
  const stair = (a0, a1, z0, z1, b) => { const n = Math.round((z1 - z0) / 0.18);
    box('slab', pt(a0, b, z0 + 0.1), pt(a1, b, z1 - 0.1), 1.6, 0.25);
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; box('boaji', pt(a0 + (a1 - a0) * f - 0.13, b, z0 + (z1 - z0) * f + 0.12), pt(a0 + (a1 - a0) * f + 0.13, b, z0 + (z1 - z0) * f + 0.12), 1.6, 0.06); }
    for (const sb of [-0.85, 0.85]) { box('rail', pt(a0, b + sb, z0 + 1.0), pt(a1, b + sb, z1 + 1.0), 0.1, 0.1);
      for (let i = 0; i <= 4; i++) { const f = i / 4, q = pt(a0 + (a1 - a0) * f, b + sb, z0 + (z1 - z0) * f); add('rail', q, up(q, 1.0), 0.05); } } };
  const SB = -T1D / 2 - 2.4, ZM = ZB + FH / 2;
  stair(-3.2, -0.2, ZB, ZM, SB); box('slab', pt(-0.2, SB, ZM - 0.15), pt(1.6, SB, ZM - 0.15), 1.8, 0.3); stair(1.6, 4.6, ZM, ZB + FH, SB);
  for (const a of [-0.1, 1.5]) add('col', pt(a, SB, ZB), pt(a, SB, ZM), 0.15);
  let area = (WW + 4.8) * (WD + 4.8) + (T1W + 4.4) * (T1D + 4.4);
  return {R, B, SURF, Q: [], stoneStrips: [], area, top: top.top, T: {ZB, Z1, Z3}};
}

// ================= 라이노 EX106 한옥옷 (2026-11-30 사용자: "라이노 만든거 한옥으로 렌더링 하고 만들어줘" → "웹페이지 반영해줘")
//   그래스호퍼 '한옥옷' 부품의 Web 출력(ex106_hanok.json)을 그대로 대지에 놓음. 라이노 좌표(m)를 s 배로 줄이고,
//   꼬리 리본(라이노 -y 쪽)이 인사동길(+u) 쪽으로 내려오게 돌림. 기단 바닥(z = -1.2)을 땅에 맞춤.
export function ex106(o, D) {
  const {c, u} = o, v = [-u[1], u[0]], s = o.s || 0.35, A0 = o.a0 ?? -18;
  const T = (x, y, z) => { const a = A0 - y * s, b = x * s; return [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, (z + 1.2) * s]; };
  const R = {}, SURF = {tile: []};
  let top = 0;
  for (const [k, list] of Object.entries(D.R)) R[k] = list.map(([x1, y1, z1, x2, y2, z2, r]) => { const p = T(x1, y1, z1), q = T(x2, y2, z2); top = Math.max(top, p[2], q[2]); return [p, q, Math.max(0.02, r * s)]; });
  for (const [k, f] of Object.entries(D.S)) { const out = SURF[k] = []; for (let i = 0; i + 2 < f.length; i += 3) out.push(T(f[i], f[i + 1], f[i + 2])); }
  const Rb = (11 + 4.5) * s;                                   // 맨 아래 기단 팔각형 외접 반지름
  return {R, B: {}, SURF, Q: [], stoneStrips: [], area: 2 * Math.SQRT2 * Rb * Rb, top, s};
}

// ================= 유선형 한 채 (2026-11-30 사용자: "그냥 유선형 최대한 깔끔하게 너가 해바, 최대한 하나의 건물로")
//   지붕 하나가 집 전체를 덮는 긴 배 모양 한 채. 인사동길(+u, 동쪽) 끝은 낮고(1층) 서쪽으로 갈수록 처마가 매끄럽게 올라 3층.
//   평면: 살짝 S로 휜 중심선, 가운데는 폭 W, 양 끝은 둥글게 모여 뾰족한 코 → 처마 끝이 들려(앙곡) 추녀처럼 끝남.
//   단면: 한옥 지붕처럼 처마 쪽은 완만하고 용마루 쪽은 가파른 오목 곡선. 부재는 기둥·창방·층 인방·살·서까래·기왓골·용마루만.
export function flow(o) {
  const R = {}, B = {}, SURF = {tile: [], hanji: [], stone: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const {c, u} = o, v = [-u[1], u[0]];
  const A1 = 26, A0 = -27, W = 10, OV = 2.0, FH = 3.3, ZB = 0.6, LIFT = 1.4;
  const H_E = 4.0, H_W = 10.6;                                       // 처마 높이: 동쪽 끝 / 서쪽 끝
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const sm = x => x * x * (3 - 2 * x);
  // τ ∈ [-1, 1]: -1 = 서쪽 코, +1 = 동쪽(인사동길) 코
  const aOf = t => A0 + (t + 1) / 2 * (A1 - A0);
  const bOf = a => 0.6 + 1.6 * Math.sin(Math.PI * (a - A0) / (A1 - A0) * 1.6);   // 살짝 S
  const f = t => Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 8));                    // 끝으로 가며 둥글게 모임
  const fw = t => Math.abs(t) >= 0.93 ? 0 : Math.sqrt(1 - (Math.abs(t) / 0.93) ** 8);   // 벽은 조금 안쪽에서 닫힘 → 코끝 처마가 1.8 m 내밈
  const He = t => H_E + (H_W - H_E) * sm((1 - t) / 2);
  const frame = t => { const a = aOf(t), e = 0.01, b = bOf(a), db = (bOf(a + e) - bOf(a - e)) / (2 * e), L = Math.hypot(1, db); return {a, b, na: -db / L, nb: 1 / L}; };
  const P = (t, s, z) => { const F = frame(t); return pt(F.a + F.na * s, F.b + F.nb * s, z); };   // s = 중심선에서 옆으로 (m)
  // 지붕 면: s 방향 오목 단면, 끝으로 갈수록 처마가 들림
  const NT = 220, NS = 12;
  const roofZ = (t, k) => { const X = (W / 2 + OV) * f(t), Hr = 0.48 * X; const q = Math.abs(k) / NS; return He(t) + LIFT * Math.abs(t) ** 6 * q + Hr * (1 - q) ** 1.45 + 0.15; };
  const RP = (i, k) => { const t = -1 + 2 * i / NT; return P(t, k / NS * (W / 2 + OV) * f(t), roofZ(t, k)); };
  let top = 0;
  for (let i = 0; i < NT; i++) for (let k = -NS; k < NS; k++) { const a = RP(i, k), b = RP(i + 1, k), cc = RP(i + 1, k + 1), d = RP(i, k + 1); SURF.tile.push(a, b, cc, a, cc, d); top = Math.max(top, a[2]); }
  // 기왓골 (0.5 m 마다 처마→용마루), 처마 끝 막새, 용마루
  const len = A1 - A0, nRib = Math.round(len / 0.5);
  for (let r = 1; r < nRib; r++) { const i = r / nRib * NT; for (let k = -NS; k < NS; k++) { const p = RP(i, k), q = RP(i, k + 1); add('tileRib', [p[0], p[1], p[2] + 0.07], [q[0], q[1], q[2] + 0.07], 0.07); } }
  for (let i = 0; i < NT; i++) for (const k of [-NS, NS]) add('mangwa', RP(i, k), RP(i + 1, k), 0.16);
  for (let i = 2; i < NT - 2; i++) { const p = RP(i, 0), q = RP(i + 1, 0); add('ridge', [p[0], p[1], p[2] + 0.2], [q[0], q[1], q[2] + 0.2], 0.32); }
  // 벽선: 기둥 3 m, 창방, 층 인방, 한지, 살, 서까래
  const NW = 160, wallP = (j, side, z) => { const t = -1 + 2 * j / NW; return P(t, side * (W / 2) * fw(t), z); };
  for (const side of [-1, 1]) {
    for (let j = 0; j < NW; j++) {
      const t0 = -1 + 2 * j / NW, t1 = -1 + 2 * (j + 1) / NW; if (!fw(t0) && !fw(t1)) continue;
      const z0 = ZB, h0 = He(t0) - 0.25, h1 = He(t1) - 0.25;
      const a = wallP(j, side, z0), b = wallP(j + 1, side, z0), cc = wallP(j + 1, side, h1), d = wallP(j, side, h0);
      SURF.hanji.push(a, b, cc, a, cc, d);
      add('changbang', d, cc, 0.16);
      for (let z = ZB + FH; z < Math.min(h0, h1) - 0.8; z += FH) add('inbang', wallP(j, side, z), wallP(j + 1, side, z), 0.11);
    }
    let acc = 0, accS = 0, prev = wallP(0, side, 0);
    for (let j = 1; j <= NW; j++) {
      const t = -1 + 2 * j / NW, p = wallP(j, side, 0), dl = Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; acc += dl; accS += dl;
      if (!fw(t)) continue;
      if (acc >= 3.0) { acc = 0; add('col', wallP(j, side, ZB), wallP(j, side, He(t) - 0.1), 0.17); }
      else if (accS >= 0.75) { accS = 0; add('sal', wallP(j, side, ZB + 0.3), wallP(j, side, He(t) - 0.35), 0.03); }
    }
  }
  for (let r = 1; r < nRib; r += 1) {                                // 서까래: 벽 위에서 처마 끝 밑으로
    const i = r / nRib * NT, t = -1 + 2 * i / NT; if (!fw(t)) continue;
    for (const side of [-1, 1]) { const e = RP(i, side * NS); add('rafter', P(t, side * (W / 2) * fw(t) * 0.8, He(t) + 0.1), [e[0], e[1], e[2] - 0.22], 0.08); }
  }
  // 장대석 기단 (벽선 + 0.9 m, 높이 0.6)
  const stoneP = (j, side, z) => { const t = -1 + 2 * j / NW; return P(t, side * ((W / 2) * fw(t) + (fw(t) ? 0.9 : 0)), z); };
  for (let j = 0; j < NW; j++) {
    const t0 = -1 + 2 * j / NW, t1 = -1 + 2 * (j + 1) / NW; if (!fw(t0) && !fw(t1)) continue;
    const l0 = stoneP(j, -1, ZB), l1 = stoneP(j + 1, -1, ZB), r0 = stoneP(j, 1, ZB), r1 = stoneP(j + 1, 1, ZB);
    SURF.stone.push(l0, l1, r1, l0, r1, r0);
    for (const side of [-1, 1]) { const p = stoneP(j, side, 0), q = stoneP(j + 1, side, 0), q2 = stoneP(j + 1, side, ZB), p2 = stoneP(j, side, ZB); SURF.stone.push(p, q, q2, p, q2, p2); }
  }
  // 동쪽(인사동길) 코 앞 디딤돌
  const tE = 0.93, F = frame(tE); for (let k = 0; k < 3; k++) B.slab = (B.slab || []).concat([[pt(F.a + 1.2 + k * 0.5, F.b - 2, ZB - k * 0.2), pt(F.a + 1.2 + k * 0.5, F.b + 2, ZB - k * 0.2), 0.5, 0.2]]);
  let area = 0; for (let j = 0; j < NW; j++) { const t = -1 + 2 * (j + 0.5) / NW; area += W * fw(t) * (len / NW); }
  return {R, B, SURF, Q: [], stoneStrips: [], area, top};
}

// ================= 하늘 골목 계단 (2026-11-30 사용자: "임팩트가 강한 공간을 만들어서 거길 설명하는 걸")
//   계단 한옥의 낮은 데크에서 다음 높은 데크로 오르는 넓은 나무 계단을 남쪽(인사동길 쪽)에 한 줄로 → 데크·계단이 이어져
//   인사동길에서 서쪽 꼭대기 '하늘 대청'(벽 없는 5층 마루, 팔작지붕 밑)까지 바깥으로 오르는 세로 골목이 됨.
//   o = {c, u, steps: [{aTop, aDir(-1|+1 계단이 내려가는 쪽), zLow, zHigh}], b0, b1 계단 폭 구간}
export function skyStair(o) {
  const R = {}, B = {};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u} = o, v = [-u[1], u[0]], pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const RISE = 0.18, TREAD = 0.3;
  for (const st of o.steps) {
    const H = st.zHigh - st.zLow, n = Math.ceil(H / RISE), r = H / n, run = n * TREAD, a0 = st.aTop + st.aDir * run;   // a0 = 계단 발치
    const A = j => st.aTop + st.aDir * (run - j * TREAD);                         // j번째 디딤판 앞끝
    for (let j = 1; j <= n; j++) {
      const z = st.zLow + j * r, am = A(j) - st.aDir * TREAD / 2;
      box('boaji', pt(am, o.b0, z - 0.04), pt(am, o.b1, z - 0.04), TREAD + 0.02, 0.07);   // 디딤판
      box('inbang', pt(A(j) - st.aDir * 0.01, o.b0, z - r / 2), pt(A(j) - st.aDir * 0.01, o.b1, z - r / 2), 0.03, r);   // 챌판
    }
    for (const b of [o.b0 - 0.08, o.b1 + 0.08]) {
      box('beam', pt(a0, b, st.zLow + 0.05), pt(st.aTop, b, st.zHigh - 0.15), 0.14, 0.38);            // 옆판(측판)
      const k = Math.max(2, Math.round(run / 1.2));
      for (let j = 0; j <= k; j++) { const f = j / k, a = a0 + (st.aTop - a0) * f, z = st.zLow + H * f; add('rail', pt(a, b, z), pt(a, b, z + 1.0), 0.05); }
      box('rail', pt(a0, b, st.zLow + 1.0), pt(st.aTop, b, st.zHigh + 1.0), 0.12, 0.09);              // 돌란대
      box('rail', pt(a0, b, st.zLow + 0.5), pt(st.aTop, b, st.zHigh + 0.5), 0.06, 0.05);
    }
  }
  return {R, B, SURF: {tile: []}, Q: [], stoneStrips: [], area: 0};
}

// ================= 하늘 골목 레퍼런스 반영 (2026-11-30 사용자 레퍼런스: 목구조 사이 통유리 + 흰 긴 카운터·스툴, 기와지붕 속 테라스의 유리 채광 상자, 처마 끝 물이 떨어지는 수공간)
//   o = {c, u, D, hall: {a0, a1, z}, wells: [{a, z}], pools: [{a, z, zTip}], bStair: [b0, b1]}
export function skyExtras(o) {
  const R = {}, B = {};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, D} = o, v = [-u[1], u[0]], pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  // 하늘 대청: 바깥(서·남·북)을 보는 흰 긴 카운터 + 스툴 (동쪽은 4층 데크에서 들어오는 입구라 비움)
  if (o.hall) {
    const {a0, a1, z} = o.hall, e = 0.75, top = z + 1.05, hb = D / 2 - e, cx = (a0 + a1) / 2;
    const runs = [[[a0 + e, -hb], [a0 + e, hb]], [[a0 + e, hb], [a1 - 1.6, hb]], [[a0 + e, -hb], [a1 - 1.6, -hb]]];
    for (const [[pa, pb], [qa, qb]] of runs) {
      box('counter', pt(pa, pb, top), pt(qa, qb, top), 0.6, 0.06);
      const L = Math.hypot(qa - pa, qb - pb), n = Math.floor(L / 0.75), ia = (qb - pb) / L, ib = -(qa - pa) / L;
      const sg = Math.hypot(pa + ia - cx, pb + ib) < Math.hypot(pa - ia - cx, pb - ib) ? 1 : -1;   // 스툴은 대청 안쪽
      for (let j = 1; j < n; j++) { const f = j / n, sa = pa + (qa - pa) * f + sg * ia * 0.6, sb = pb + (qb - pb) * f + sg * ib * 0.6;
        add('counter', pt(sa, sb, z + 0.15), pt(sa, sb, z + 0.68), 0.025); add('counter', pt(sa, sb, z + 0.68), pt(sa, sb, z + 0.74), 0.19); }
      for (const f of [0.02, 0.5, 0.98]) { const la = pa + (qa - pa) * f, lb = pb + (qb - pb) * f; add('counter', pt(la, lb, z + 0.15), pt(la, lb, top), 0.03); }
    }
  }
  // 데크 유리 채광 상자 (북쪽으로 비켜 계단·못과 안 겹침): 아래 가게로 빛, 흰 테두리
  for (const w of o.wells || []) {
    const b = 2.2, h = 1.1, A0 = w.a - 1.8, A1 = w.a + 1.8, B0 = b - 1.2, B1 = b + 1.2;
    box('glass', pt(A0, b, w.z + h / 2), pt(A1, b, w.z + h / 2), 2.4, h);
    for (const [pa, pb, qa, qb] of [[A0, B0, A1, B0], [A1, B0, A1, B1], [A1, B1, A0, B1], [A0, B1, A0, B0]]) box('counter', pt(pa, pb, w.z + h), pt(qa, qb, w.z + h), 0.08, 0.06);
  }
  // 처마 물받이 못: 높은 단 처마 끝 바로 아래 낮은 데크에 긴 얕은 못 + 자갈 띠, 처마 끝에서 물줄기 (계단 자리는 비움)
  for (const p of o.pools || []) {
    const b0 = o.bStair[1] + 0.4, b1 = D / 2 - 0.5;
    box('water', pt(p.a, b0, p.z + 0.06), pt(p.a, b1, p.z + 0.06), 0.9, 0.08);
    for (const s of [-0.55, 0.55]) box('pebble', pt(p.a + s, b0, p.z + 0.05), pt(p.a + s, b1, p.z + 0.05), 0.2, 0.08);
    for (let b = b0 + 0.15; b < b1; b += 0.32) add('fall', pt(p.a, b, p.zTip), pt(p.a, b, p.z + 0.1), 0.018);
  }
  return {R, B, SURF: {tile: []}, Q: [], stoneStrips: [], area: 0};
}

// ================= 중정 채 (2026-11-30 사용자: 동쪽 2층 데크 빨간 표시 "여기 중정으로 해서 실내 넣어주면 될듯, 베란다 없애주고" + "사이트 외곽 라인 맞추고")
//   동쪽 두 단(데크)을 없애고, 바깥 선이 대지 경계를 따라 비스듬한 ㅁ자 2층 채 하나로. 가운데는 흰 자갈 중정(소나무·얕은 못·디딤돌),
//   중정 쪽은 두 층 모두 나무 기둥 사이 통유리 + 1층 안쪽 흰 카운터(레퍼런스), 바깥은 1층 통유리 · 2층 한지.
//   지붕은 ㅁ자 한 장: 용마루가 채 가운데를 돌고 바깥·중정 양쪽으로 오목하게 내려가며 네 모서리 처마가 들림.
//   o = {c, u, outer: [[a,b] x4 반시계], inner: [[a,b] x4 같은 순서], FH, N}
export function courtHouse(o) {
  const R = {}, B = {}, SURF = {tile: [], stone: []};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u, outer, inner} = o, v = [-u[1], u[0]], FH = o.FH || 3.0, N = o.N || 2, Z0 = 1.0, ZW = Z0 + N * FH;
  const pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const off = (poly, d) => poly.map((p, i) => {                       // 반시계 볼록 사각형을 바깥(+d)으로 미터 오프셋
    const pr = poly[(i + 3) % 4], nx = poly[(i + 1) % 4];
    const n1 = [p[1] - pr[1], pr[0] - p[0]], n2 = [nx[1] - p[1], p[0] - nx[0]];
    const l1 = Math.hypot(...n1), l2 = Math.hypot(...n2), u1 = [n1[0] / l1, n1[1] / l1], u2 = [n2[0] / l2, n2[1] / l2];
    const m = [u1[0] + u2[0], u1[1] + u2[1]], k = d / (1 + u1[0] * u2[0] + u1[1] * u2[1]);
    return [p[0] + m[0] * k, p[1] + m[1] * k]; });
  const offE = (poly, ds) => poly.map((p, i) => {                  // 변 i (꼭짓점 i → i+1)마다 다른 거리로 밀고 이웃 두 선의 교점
    const j = (i + 3) % 4, pr = poly[j], nx = poly[(i + 1) % 4];
    const nrm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
    const n1 = nrm(pr, p), n2 = nrm(p, nx), d1 = ds[j], d2 = ds[i];
    const A1 = [pr[0] + n1[0] * d1, pr[1] + n1[1] * d1], t1 = [p[0] - pr[0], p[1] - pr[1]], A2 = [p[0] + n2[0] * d2, p[1] + n2[1] * d2], t2 = [nx[0] - p[0], nx[1] - p[1]];
    const den = t1[0] * t2[1] - t1[1] * t2[0], k = ((A2[0] - A1[0]) * t2[1] - (A2[1] - A1[1]) * t2[0]) / den;
    return [A1[0] + t1[0] * k, A1[1] + t1[1] * k]; });
  const ridge = outer.map((p, i) => lerp(p, inner[i], 0.5)), wallW = o.wallW ?? -1;   // wallW = 옆 건물 벽에 붙는 바깥 변 번호
  const liftV = [0, 1, 2, 3].map(i => wallW < 0 || (i !== wallW && i !== (wallW + 1) % 4));   // 벽에 붙는 변의 두 꼭짓점은 처마를 들지 않음
  // 2026-11-30 사용자 "이런 겹치는 곳 수정": 서쪽 바깥 처마(1.9 m)와 들린 모서리가 옆 3층 단의 층 처마를 파고들었음 → 그 변은 처마 0·들림 없음, 용마루를 낮춰 3층 단 처마 밑으로
  const eO = offE(outer, [0, 1, 2, 3].map(i => i === wallW ? 0 : 1.9)), eI = off(inner, -1.1), zR = ZW + (wallW < 0 ? 2.5 : 2.2), zEO = ZW - 0.35, zEI = ZW - 0.15, LIFT = 0.8;
  // ---- 지붕: 바깥 면(용마루 → 바깥 처마) + 중정 면(용마루 → 중정 처마)
  for (const [eav, zE, outerSide] of [[eO, zEO, true], [eI, zEI, false]]) for (let i = 0; i < 4; i++) {
    const r0 = ridge[i], r1 = ridge[(i + 1) % 4], e0 = eav[i], e1 = eav[(i + 1) % 4];
    const L = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), NS = Math.max(8, Math.round(L / 0.5)), NT = 10;
    const l0 = !outerSide || liftV[i], l1 = !outerSide || liftV[(i + 1) % 4];
    const P = (s, t) => { const q = lerp(lerp(e0, e1, s), lerp(r0, r1, s), t), cn = Math.max(0, 1 - Math.min(l0 ? s : 9, l1 ? 1 - s : 9) * L / 3.5);
      return pt(q[0], q[1], zE + (zR - zE) * Math.pow(t, 1.45) + LIFT * cn * cn * (1 - t) * (1 - t)); };
    for (let j = 0; j < NS; j++) for (let k = 0; k < NT; k++) {
      const a = P(j / NS, k / NT), b = P((j + 1) / NS, k / NT), cc = P((j + 1) / NS, (k + 1) / NT), d = P(j / NS, (k + 1) / NT);
      SURF.tile.push(a, b, cc, a, cc, d);
    }
    for (let j = 1; j < NS; j++) { let p = null; for (let k = 0; k <= NT; k++) { const q = P(j / NS, k / NT); q[2] += 0.08; if (p) add('tileRib', p, q, 0.06); p = q; } }   // 기왓골
    if (outerSide && i === wallW) continue;   // 벽에 붙는 변: 처마 끝 부재 없음 (지붕이 옆 단 벽에 닿음)
    for (let j = 0; j < NS; j++) { const p = P(j / NS, 0), q = P((j + 1) / NS, 0); add('mangwa', p, q, 0.1); add('makse', [p[0], p[1], p[2] + 0.12], [p[0], p[1], p[2] - 0.05], 0.07); add('purlin', [p[0], p[1], p[2] - 0.25], [q[0], q[1], q[2] - 0.25], 0.08); }
    let hp = null; for (let k = 0; k <= NT; k++) { const q = P(0, k / NT); q[2] += 0.18; if (hp) box('ridge', hp, q, 0.3, 0.3); hp = q; }   // 추녀마루
    if (outerSide && liftV[i]) { const hc = P(0, 0), dx = e0[0] - r0[0], dy = e0[1] - r0[1], l = Math.hypot(dx, dy), pa = -dy / l * 0.17, pb = dx / l * 0.17;
      box('mangwa', pt(e0[0] - pa, e0[1] - pb, hc[2] + 0.55), pt(e0[0] + pa, e0[1] + pb, hc[2] + 0.55), 0.1, 0.48); }   // 망와 (얇은 판)
  }
  for (let i = 0; i < 4; i++) box('ridge', pt(...ridge[i], zR + 0.25), pt(...ridge[(i + 1) % 4], zR + 0.25), 0.5, 0.55);   // 용마루
  // ---- 2층 바닥 (2026-12-01 사용자 "여기 붕 떠 있음": 중정 채엔 2층 바닥이 없어 2층 가구·사람이 떠 있었음) — 바깥·안쪽 사각형 사이 고리, 윗면 + 두께 0.25
  SURF.slab ||= [];
  for (let k = 1; k < N; k++) { const zf = Z0 + k * FH;
    for (let i = 0; i < 4; i++) { const o0 = outer[i], o1 = outer[(i + 1) % 4], i0 = inner[i], i1 = inner[(i + 1) % 4];
      for (const z of [zf, zf - 0.25]) SURF.slab.push(pt(...o0, z), pt(...o1, z), pt(...i1, z), pt(...o0, z), pt(...i1, z), pt(...i0, z));
      for (const [p, q] of [[i0, i1]]) SURF.slab.push(pt(...p, zf), pt(...q, zf), pt(...q, zf - 0.25), pt(...p, zf), pt(...q, zf - 0.25), pt(...p, zf - 0.25)); } }   // 중정 쪽 바닥 끝면
  // ---- 벽: 바깥(1층 유리, 2층 한지) · 중정 쪽(두 층 통유리), 기둥·창방·층 띠
  const wall = (poly, kind) => { for (let i = 0; i < 4; i++) {
    const p = poly[i], q = poly[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / (kind === 'in' ? 3.0 : 3.6)));
    for (let j = 0; j < n; j++) {
      const A = lerp(p, q, j / n), Bq = lerp(p, q, (j + 1) / n);
      add('col', pt(...A, Z0), pt(...A, ZW + 0.2), kind === 'in' ? 0.15 : 0.18);
      for (let k = 0; k < N; k++) { const z = Z0 + k * FH, zt = z + FH, glass = kind === 'in' || k === 0;
        const P0 = lerp(A, Bq, 0.04), P1 = lerp(A, Bq, 0.96);
        box(glass ? 'glass' : 'hanji', pt(...P0, (z + 0.25 + zt - 0.5) / 2), pt(...P1, (z + 0.25 + zt - 0.5) / 2), 0.04, zt - 0.5 - z - 0.25);
        if (!glass) for (let s = 1; s < 6; s++) { const g = lerp(P0, P1, s / 6); add('sal', pt(...g, z + 0.3), pt(...g, zt - 0.5), 0.025); }
        box('inbang', pt(...A, z + 0.12), pt(...Bq, z + 0.12), 0.14, 0.2); }
      box('changbang', pt(...A, ZW - 0.3), pt(...Bq, ZW - 0.3), 0.2, 0.26);
    } } };
  wall(outer, 'out'); wall(inner, 'in');
  // ---- 기단 (바깥선 + 0.8 m, 높이 1.0): 윗면 + 옆면, 중정은 0.3 m 낮춘 흰 자갈 마당
  const bs = off(outer, 0.8), T = (p, z) => pt(p[0], p[1], z);
  for (let i = 0; i < 4; i++) { const p = bs[i], q = bs[(i + 1) % 4], ip = inner[i], iq = inner[(i + 1) % 4];
    SURF.stone.push(T(p, Z0), T(q, Z0), T(iq, Z0), T(p, Z0), T(iq, Z0), T(ip, Z0));
    SURF.stone.push(T(p, 0), T(q, 0), T(q, Z0), T(p, 0), T(q, Z0), T(p, Z0));
    SURF.stone.push(T(ip, Z0 - 0.3), T(iq, Z0 - 0.3), T(iq, Z0), T(ip, Z0 - 0.3), T(iq, Z0), T(ip, Z0)); }
  const ca = inner.reduce((s, p) => s + p[0], 0) / 4, cb = inner.reduce((s, p) => s + p[1], 0) / 4;
  const ia0 = Math.min(...inner.map(p => p[0])), ia1 = Math.max(...inner.map(p => p[0])), ib0 = Math.min(...inner.map(p => p[1])), ib1 = Math.max(...inner.map(p => p[1]));
  box('makse', pt(ia0, cb, Z0 - 0.33), pt(ia1, cb, Z0 - 0.33), ib1 - ib0, 0.06);                          // 흰 자갈
  box('water', pt(ca + 1.0, cb + 1.0, Z0 - 0.27), pt(ia1 - 0.8, cb + 1.0, Z0 - 0.27), 2.4, 0.06);         // 얕은 못
  for (let a = ia0 + 0.8; a < ca + 0.6; a += 0.9) box('slab', pt(a, cb - 1.6, Z0 - 0.26), pt(a + 0.6, cb - 1.6, Z0 - 0.26), 1.2, 0.1);   // 디딤돌
  { const ta = ca - 2.2, tb = cb + 1.4; add('sarae', pt(ta, tb, Z0 - 0.3), pt(ta + 0.4, tb + 0.2, Z0 + 3.2), 0.22); add('sarae', pt(ta + 0.4, tb + 0.2, Z0 + 3.2), pt(ta + 1.6, tb + 0.6, Z0 + 4.4), 0.14);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 70; k++) { const g = rnd() * 6.283, rr = Math.sqrt(rnd()) * 2.2, p0 = pt(ta + 0.9 + rr * Math.cos(g), tb + 0.4 + rr * Math.sin(g) * 0.8, Z0 + 3.4 + rnd() * 1.6);
      add('leaf', p0, [p0[0] + (rnd() - .5) * .9, p0[1] + (rnd() - .5) * .9, p0[2] + rnd() * .3], 0.28 + rnd() * .15); } }
  // ---- 1층 중정 유리 안쪽 흰 카운터 + 스툴 (레퍼런스): 유리에서 0.75 m 안
  const inO = off(inner, 0.75);
  for (let i = 0; i < 4; i++) { const p = inO[i], q = inO[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    box('counter', pt(...p, Z0 + 1.05), pt(...q, Z0 + 1.05), 0.55, 0.06);
    const nrm = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L];   // 반시계 다각형의 바깥쪽 = 스툴 쪽
    for (let j = 1; j < Math.floor(L / 0.75); j++) { const s = lerp(p, q, j * 0.75 / L), sp = [s[0] + nrm[0] * 0.55, s[1] + nrm[1] * 0.55];
      add('counter', pt(...sp, Z0), pt(...sp, Z0 + 0.68), 0.025); add('counter', pt(...sp, Z0 + 0.68), pt(...sp, Z0 + 0.74), 0.19); } }
  // ---- GPT 실내 아이디어 반영 (2026-11-30): 카운터 위 한지 펜던트 등 3 m마다 + 2층 중정 쪽 회랑 나무 난간(유리 0.5 m 안)
  const inL = off(inner, 0.6), inR = off(inner, 0.5);
  for (let i = 0; i < 4; i++) { const p = inL[i], q = inL[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let j = 1; j < Math.round(L / 3); j++) { const s = lerp(p, q, j / Math.round(L / 3)); add('counter', pt(...s, Z0 + FH - 0.3), pt(...s, Z0 + 2.55), 0.008); add('hanji', pt(...s, Z0 + 2.55), pt(...s, Z0 + 2.1), 0.22); }
    const r0 = inR[i], r1 = inR[(i + 1) % 4], zf = Z0 + FH;
    for (const h of [0.15, 1.0]) box('rail', pt(...r0, zf + h), pt(...r1, zf + h), h === 1.0 ? 0.1 : 0.06, h === 1.0 ? 0.08 : 0.05);
    for (let j = 0; j <= Math.round(L / 0.15); j++) { const s = lerp(r0, r1, j / Math.round(L / 0.15)); add('sal', pt(...s, zf + 0.15), pt(...s, zf + 1.0), 0.015); } }
  const area = P => Math.abs(P.reduce((s, p, i) => s + p[0] * P[(i + 1) % 4][1] - P[(i + 1) % 4][0] * p[1], 0)) / 2;
  return {R, B, SURF, Q: [], stoneStrips: [], area: area(eO) - area(eI), top: zR + 0.55, courtArea: area(inner), ringArea: area(outer) - area(inner)};
}

// ================= 계단실·승강기 (2026-11-30 사용자 "도면집 다 업데이트해줘, 너무 어정쩡한데" → 평면에 동선이 없던 것 보완)
//   꺾인 계단(한 층 = 두 비행 + 참), 디딤판·옆판·난간, 필요하면 RC 계단실 벽과 승강기 샤프트. TOWER 틀 (a 동, b 북) m.
//   o = {c, u, stairs: [{a0, b0, w, run, levels: [z...], walls, top}], lifts: [{a0, b0, s, z0, z1}]}
export function cores(o) {
  const R = {}, B = {};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u} = o, v = [-u[1], u[0]], pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  for (const s of o.stairs || []) {
    const half = s.w / 2, L = 1.2, T = 0.28;
    for (let i = 0; i + 1 < s.levels.length; i++) {
      const z0 = s.levels[i], z1 = s.levels[i + 1], zm = (z0 + z1) / 2, n = Math.max(2, Math.round((zm - z0) / 0.17)), r = (zm - z0) / n, run = n * T;
      for (const [k, za, dir, ac] of [[0, z0, 1, s.a0 + half / 2], [1, zm, -1, s.a0 + half * 1.5]]) {
        const bs = dir > 0 ? s.b0 : s.b0 + run;
        for (let j = 1; j <= n; j++) { const bj = bs + dir * (j - 0.5) * T; box('boaji', pt(ac - half / 2 + 0.05, bj, za + j * r - 0.03), pt(ac + half / 2 - 0.05, bj, za + j * r - 0.03), T, 0.06); }
        box('beam', pt(ac, bs, za), pt(ac, bs + dir * run, za + n * r), 0.08, 0.3);                     // 가운데 옆판
        for (const e of [-1, 1]) { const ae = ac + e * (half / 2 - 0.05); add('rail', pt(ae, bs, za + 0.9), pt(ae, bs + dir * run, za + n * r + 0.9), 0.025); }
      }
      box('slab', pt(s.a0, s.b0 + run + L / 2, zm - 0.1), pt(s.a0 + s.w, s.b0 + run + L / 2, zm - 0.1), L, 0.2);   // 참
    }
    if (s.walls) {                                                                                         // RC 계단실 벽 (남쪽은 출입으로 열림)
      const zt = s.top ?? s.levels.at(-1) + 2.4, bmax = s.b0 + s.run + 1.4, zb = s.levels[0];
      for (const [p, q] of [[[s.a0 - 0.1, s.b0 - 0.2], [s.a0 - 0.1, bmax]], [[s.a0 - 0.1, bmax], [s.a0 + s.w + 0.1, bmax]], [[s.a0 + s.w + 0.1, bmax], [s.a0 + s.w + 0.1, s.b0 - 0.2]]])
        box('stone', pt(p[0], p[1], (zb + zt) / 2), pt(q[0], q[1], (zb + zt) / 2), 0.2, zt - zb);
      if (s.top) box('slab', pt(s.a0 - 0.2, (s.b0 + bmax) / 2 - 0.1, zt + 0.1), pt(s.a0 + s.w + 0.2, (s.b0 + bmax) / 2 - 0.1, zt + 0.1), bmax - s.b0 + 0.4, 0.2);   // 계단실 지붕 (데크 위로 나오는 경우)
    }
  }
  for (const l of o.lifts || []) {                                                                       // 승강기 샤프트 2 m 각
    for (const [p, q] of [[[l.a0, l.b0], [l.a0 + l.s, l.b0]], [[l.a0 + l.s, l.b0], [l.a0 + l.s, l.b0 + l.s]], [[l.a0 + l.s, l.b0 + l.s], [l.a0, l.b0 + l.s]], [[l.a0, l.b0 + l.s], [l.a0, l.b0]]])
      box('stone', pt(p[0], p[1], (l.z0 + l.z1) / 2), pt(q[0], q[1], (l.z0 + l.z1) / 2), 0.2, l.z1 - l.z0);
  }
  return {R, B, SURF: {tile: []}, Q: [], stoneStrips: [], area: 0};
}

// ================= 실내·코어 방 (2026-11-30 밤 사용자 "코어나 방 개념 싹 다 고쳐" → 다시 짬)
//   컨셉 "사라지는 전통 가게를 한 층씩 쌓음": 1층 길가 가게 · 2층 만드는 층(공방) · 3층 보는 층(화랑) · 4층 쉬는 층(찻집) · 5층 하늘 대청.
//   코어 2개 (직통계단 2, 약 25 m 떨어짐): 서쪽 주 코어 W (5층 단 북쪽 a −25.2~−18, b 2.4~7.2: 계단·승강기·화장실, 1→5층),
//   동쪽 코어 E (3층 단 북동 a −1.8~3.6, b 2.4~7.2: 계단·화장실, 1→3층 + 3층 데크, 동쪽 벽 문으로 중정 채 1·2층과 이어짐).
//   서쪽 세 단: 3층 단 a −7.2~3.6 · 4층 단 −18~−7.2 · 5층 단 −25.2~−18, b −7.2~7.2, 1층 남쪽 회랑 b < −5.0 (가게 앞).
export const CORE_W = {a0: -25.2, a1: -18.0, b0: 2.4, b1: 7.2}, CORE_E = {a0: -1.8, a1: 3.6, b0: 2.4, b1: 7.2}, CORE_C = {a0: 22.0, a1: 27.0, b0: 6.2, b1: 10.4};
// 외벽 문 (동선 검토 circulation_check.py): 1층 가게 진열창 출입문 1.8 m · 코어 E → 중정 채 (1·2층) · 4층 → 3층 데크 · 5층 → 4층 데크
export const OPENINGS = [
  {a0: -20.6, a1: -19.0, b0: -5.3, b1: -4.7, z0: 1, z1: 3.6}, {a0: -13.6, a1: -11.8, b0: -5.3, b1: -4.7, z0: 1, z1: 3.6}, {a0: -3.0, a1: -1.0, b0: -5.3, b1: -4.7, z0: 1, z1: 3.6},
  // 2026-12-01 사용자 "코어 왜 막혀 있어": 코어 W·E 1층 공용 홀로 바로 들어가는 회랑 쪽 문 (유리 칸 가운데 a −23.4 · 1.8 을 덮음)
  {a0: -24.4, a1: -22.4, b0: -5.3, b1: -4.7, z0: 1, z1: 3.6}, {a0: 1.0, a1: 2.6, b0: -5.3, b1: -4.7, z0: 1, z1: 3.6},
  {a0: 3.2, a1: 4.0, b0: 3.2, b1: 4.6, z0: 1, z1: 6.6},
  {a0: -7.5, a1: -6.9, b0: -2.2, b1: -0.4, z0: 10, z1: 12.6}, {a0: -18.3, a1: -17.7, b0: -2.2, b1: -0.4, z0: 13, z1: 15.6}];
export function interiors(o) {
  const R = {}, B = {};
  const add = (t, a, b, r) => (R[t] ||= []).push([a, b, r]);
  const box = (t, a, b, w, h) => (B[t] ||= []).push([a, b, w, h]);
  const {c, u} = o, v = [-u[1], u[0]], pt = (a, b, z) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, z];
  const blk = (t, a0, b0, a1, b1, z, h) => box(t, pt(a0, (b0 + b1) / 2, z + h / 2), pt(a1, (b0 + b1) / 2, z + h / 2), b1 - b0, h);
  const wall = (t, p, q, z, h, th = 0.2) => box(t, pt(p[0], p[1], z + h / 2), pt(q[0], q[1], z + h / 2), th, h);
  const wallGaps = (t, p, q, gaps, z, h, th) => {   // p→q 직선 벽에 [시작, 끝] (p 에서 거리) 문 구멍
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), at = d => [p[0] + (q[0] - p[0]) * d / L, p[1] + (q[1] - p[1]) * d / L];
    let s = 0;
    for (const [g0, g1] of [...gaps].sort((x, y) => x[0] - y[0])) { if (g0 > s + 0.05) wall(t, at(s), at(g0), z, h, th); s = g1; }
    if (L > s + 0.05) wall(t, at(s), q, z, h, th);
  };
  const table = (a, b, z, la, lb, h, t = 'slab') => { blk(t, a - la / 2, b - lb / 2, a + la / 2, b + lb / 2, z + h - 0.05, 0.05);
    for (const [ea, eb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(t, pt(a + ea * (la / 2 - 0.06), b + eb * (lb / 2 - 0.06), z), pt(a + ea * (la / 2 - 0.06), b + eb * (lb / 2 - 0.06), z + h - 0.05), 0.03); };
  const lamp = (a, b, z) => { add('counter', pt(a, b, z + 2.7), pt(a, b, z + 2.35), 0.008); add('hanji', pt(a, b, z + 2.35), pt(a, b, z + 1.95), 0.22); };
  const person = (a, b, z, sit = false) => { const h = sit ? 0.75 : 1.2, z0 = z + (sit ? 0.45 : 0);
    add('figure', pt(a, b, z0), pt(a, b, z0 + h), 0.17); add('figure', pt(a, b, z0 + h + 0.08), pt(a, b, z0 + h + 0.3), 0.1); };
  const shelfA = (a0, a1, b, z, h = 2.0) => {   // a 방향 책장·진열장
    blk('meoreum', a0, b - 0.02, a1, b + 0.02, z, h);
    for (let k = 0; k <= 4; k++) blk('slab', a0, b - 0.18, a1, b + 0.18, z + k * h / 4.4, 0.03);
    for (let k = 0; k < 4; k++) for (let x = a0 + 0.1; x < a1 - 0.1; x += 0.09)
      blk(['boaji', 'cushion', 'ink', 'makse'][(((k + Math.round(x * 7)) % 4) + 4) % 4], x, b - 0.12, x + 0.06, b + 0.1, z + k * h / 4.4 + 0.03, 0.28 + Math.abs((x * 13) % 0.1));
  };
  const plinth = (a, b, z) => { blk('counter', a - 0.3, b - 0.3, a + 0.3, b + 0.3, z, 0.95); add('makse', pt(a, b, z + 0.95), pt(a, b, z + 1.3), 0.13); };
  const scrollB = (a, b, z, wa = 0.8, s = -1) => {   // b 벽 앞 족자 (s = 벽에서 나오는 쪽 부호)
    blk('ink', a - wa / 2 - 0.04, Math.min(b + s * 0.13, b + s * 0.11), a + wa / 2 + 0.04, Math.max(b + s * 0.13, b + s * 0.11), z + 0.85, 1.45);
    blk('wall', a - wa / 2, Math.min(b + s * 0.15, b + s * 0.13), a + wa / 2, Math.max(b + s * 0.15, b + s * 0.13), z + 0.95, 1.25); };
  const cushion = (a, b, z) => blk('cushion', a - 0.25, b - 0.25, a + 0.25, b + 0.25, z, 0.08);
  const till = (a0, a1, b, z) => { blk('counter', a0, b - 0.3, a1, b + 0.3, z, 0.95); blk('slab', a0 - 0.02, b - 0.33, a1 + 0.02, b + 0.33, z + 0.95, 0.05); };   // 계산대
  const Z = k => 1 + 3 * (k - 1), CH = 2.75;   // 층 바닥, 벽 높이 (보 밑)
  const W_ = CORE_W, E_ = CORE_E;
  // ---- 코어 W (1→5층): RC 둘레 + 계단 | 승강기 홀 | 화장실 둘
  for (let k = 1; k <= 5; k++) {
    const z = Z(k), h = k < 5 ? CH : 2.6;
    wallGaps('stone', [W_.a0, W_.b0], [W_.a1, W_.b0], [[0.6, 3.0], [4.0, 5.4]], z, h, 0.2);      // 남쪽: 계단 입구 · 승강기 홀 입구
    wall('stone', [W_.a0, W_.b0], [W_.a0, W_.b1], z, h); wall('stone', [W_.a0, W_.b1], [W_.a1, W_.b1], z, h); wall('stone', [W_.a1, W_.b0], [W_.a1, W_.b1], z, h);
    wall('stone', [-21.9, W_.b0], [-21.9, W_.b1], z, h, 0.15);                                     // 계단 | 홀
    wallGaps('wall', [-19.6, W_.b0], [-19.6, W_.b1], [[0.2, 1.1], [2.6, 3.5]], z, h, 0.12);         // 홀 | 화장실 (문 둘)
    wall('wall', [-19.6, 4.8], [-18.0, 4.8], z, h, 0.1);                                            // 화장실 남·여
    for (const b of [3.6, 6.0]) { blk('counter', -18.7, b - 0.25, -18.2, b + 0.25, z, 0.42); blk('makse', -19.4, b - 0.7, -18.9, b - 0.3, z, 0.85); }   // 변기·세면대
    if (k < 5) lamp(-20.7, 3.6, z);
  }
  // ---- 코어 E (1→3층 + 3층 데크 위 계단탑): RC 둘레 + 화장실 | 계단, 동쪽 벽 문 (중정 채 1·2층)
  for (const [z, h, roof] of [[Z(1), CH, 0], [Z(2), CH, 0], [Z(3), CH, 0]]) {   // 데크 위 계단탑은 한옥 정자 (index.html)
    wallGaps('stone', [E_.a0, E_.b0], [E_.a1, E_.b0], roof ? [[2.4, 5.2]] : [[0.3, 1.5], [2.4, 5.2]], z, h, 0.2);
    wall('stone', [E_.a0, E_.b0], [E_.a0, E_.b1], z, h); wall('stone', [E_.a0, E_.b1], [E_.a1, E_.b1], z, h);
    wallGaps('stone', [E_.a1, E_.b0], [E_.a1, E_.b1], z < 7 ? [[0.8, 2.2]] : [], z, h, 0.2);
    if (!roof) {
      wall('stone', [0.2, E_.b0], [0.2, E_.b1], z, h, 0.15); wall('wall', [-1.8, 4.8], [0.2, 4.8], z, h, 0.1);
      for (const b of [3.6, 6.0]) { blk('counter', -1.6, b - 0.25, -1.1, b + 0.25, z, 0.42); blk('makse', -0.6, b - 0.2, -0.1, b + 0.2, z, 0.85); }
    }
  }
  // ---- 가게 사이 벽 (1·2층: 단 경계 a −18, −7.2)
  for (const k of [1, 2]) { const z = Z(k), bS = k === 1 ? -5.0 : -7.2, gp = k === 2 ? [[8.0, 9.4]] : [];   // 2층은 공용 홀 줄(b 0.6~2.4)에서 공방으로 문
    wallGaps('wall', [-18.0, bS], [-18.0, W_.b0], gp, z, CH, 0.12); wallGaps('wall', [-7.2, bS], [-7.2, 7.2], gp, z, CH, 0.12); }
  // ---- 코어 공용 홀 (2026-12-01 "코어 왜 막혀 있어": 코어가 가게 안으로만 열려 있었음) — 코어 앞 b 0.6~2.4 홀을 벽으로 가르고 가게엔 옆문
  //   1층: 홀 → 회랑까지 복도(코어 W 는 서쪽 끝 a −25.2~−23.6, 코어 E 는 동쪽 끝 a 2.0~3.6), 2층: 홀 줄이 공방 셋을 잇고 공방마다 문
  for (const k of [1, 2]) { const z = Z(k);
    wallGaps('wall', [W_.a0, 0.6], [W_.a1, 0.6], k === 1 ? [[0, 1.6], [4.2, 5.4]] : [[3.0, 4.2]], z, CH, 0.12);           // 코어 W 홀 | 표구사·표구 작업실 (문)
    wallGaps('wall', [-7.2, 0.6], [E_.a1, 0.6], k === 1 ? [[6.0, 7.2], [9.2, 10.8]] : [[2.0, 3.2], [6.0, 7.2]], z, CH, 0.12);   // 코어 E 홀 | 필방·전각 공방
    if (k === 1) { wall('wall', [-23.6, -5.0], [-23.6, 0.6], z, CH, 0.12); wall('wall', [2.0, -5.0], [2.0, 0.6], z, CH, 0.12); }   // 1층 복도 벽
  }
  if (true) { const z = Z(1); for (const [a, b] of [[-24.4, -2.0], [2.8, -1.6]]) lamp(a, b, z); }
  // ---- 코어 W 보강: 승강기 홀 안 설비 샤프트(EPS·PS 0.9 각) + 2층 이상 청소·창고 (화장실 남쪽 벽 앞)
  for (let k = 1; k <= 5; k++) { const z = Z(k), h = k < 5 ? CH : 2.6;
    wall('stone', [-21.75, 2.55], [-20.85, 2.55], z, h, 0.1); wall('stone', [-20.85, 2.55], [-20.85, 3.45], z, h, 0.1); wall('stone', [-21.75, 3.45], [-20.85, 3.45], z, h, 0.1); }
  // ---- 코어 C (중정 채 북동, 1·2층): 계단실 3 + 1층 장애인 화장실·전기·기계실 / 2층 남·여 화장실 + 창고
  { const C = CORE_C;
    for (const k of [1, 2]) { const z = Z(k);
      wallGaps('stone', [C.a0, C.b0], [C.a1, C.b0], [[0.3, 3.2], [3.4, 4.6]], z, CH, 0.2);
      wall('stone', [C.a0, C.b0], [C.a0, C.b1], z, CH); wall('stone', [C.a0, C.b1], [C.a1, C.b1], z, CH); wall('stone', [C.a1, C.b0], [C.a1, C.b1], z, CH);
      wall('stone', [25.3, C.b0], [25.3, C.b1], z, CH, 0.15); wall('wall', [25.3, 8.4], [C.a1, 8.4], z, CH, 0.1);
      if (k === 1) { blk('counter', 26.2, 6.5, 26.7, 7.0, z, 0.42); blk('makse', 25.6, 7.6, 26.1, 8.1, z, 0.85); for (const b of [8.8, 9.5]) blk('stone', 25.6, b, 26.7, b + 0.5, z, 1.8); }   // 장애인 화장실 · 전기·기계 반
      else for (const b of [7.0, 9.4]) { blk('counter', 26.2, b - 0.25, 26.7, b + 0.25, z, 0.42); blk('makse', 25.6, b - 0.2, 26.0, b + 0.2, z, 0.85); }
    } }
  // ---- 중정 채 날개 사이 벽 (1·2층): 서쪽 날개(찻집) | 남쪽(도자 공방·갤러리 회랑) | 동쪽(입구 홀·전시실) | 북쪽(한지 가게·한지 공방), 문 1.4 m
  for (const k of [1, 2]) { const z = Z(k);
    wallGaps('wall', [9.0, -7.2], [9.0, -2.2], [[1.8, 3.2]], z, CH, 0.12); wallGaps('wall', [21.0, -7.2], [21.0, -2.2], [[1.8, 3.2]], z, CH, 0.12);
    wallGaps('wall', [21.0, 4.4], [21.0, 12.4], [[0.6, 2.0]], z, CH, 0.12); wallGaps('wall', [9.0, 4.4], [9.0, 9.6], [[0.6, 2.0]], z, CH, 0.12); }
  // ---- 1층 길가 가게 (남쪽 회랑 쪽이 가게 앞, 계산대는 입구 옆)
  { const z = Z(1);
    // 표구사 (5층 단, b −5~2.4): 큰 표구 작업대 + 칸막이에 건 족자
    table(-20.8, -1.4, z, 2.6, 1.3, 0.85);
    for (const b of [-3.6, -2.2, -0.8, 0.6]) blk('ink', -18.2, b - 0.35, -18.14, b + 0.35, z + 0.85, 1.45);
    till(-20.0, -18.6, -4.1, z); person(-21.0, -2.6, z); person(-24.4, 1.5, z);
    // 고서점 (4층 단): 북쪽 벽 책장 + 책장 두 줄 + 열람 탁자
    shelfA(-17.6, -7.6, 6.9, z); shelfA(-16.8, -11.8, 3.0, z, 1.8); shelfA(-16.8, -11.8, 0.2, z, 1.8);
    table(-9.4, 1.4, z, 1.8, 0.9, 0.8); till(-9.6, -8.0, -4.1, z);
    person(-14.0, 1.6, z); person(-9.4, 2.3, z, true); person(-12.6, -2.6, z);
    // 필방·문방 (3층 단, 코어 E 남쪽)
    shelfA(-6.8, -2.2, 6.9, z, 1.8); table(-4.8, -0.4, z, 2.0, 0.9, 0.85); table(-1.0, -1.6, z, 2.2, 0.9, 0.85); table(-5.0, -2.8, z, 1.6, 0.8, 0.85);
    till(-0.4, 1.2, -4.1, z); person(-4.0, -1.4, z); person(0.4, 1.5, z);   // 필방 (코어 E 홀·복도를 뺀 자리)
    for (const [a, b] of [[12, -3.4], [16, -3.6], [19.8, 2.6], [10.2, 1.0], [14.6, 5.6]]) person(a, b, z, true);   // 중정 채 카운터
  }
  // ---- 2층 만드는 층
  { const z = Z(2);
    table(-21.6, -2.4, z, 3.0, 1.4, 0.85); for (const b of [-6.0, -4.6]) blk('hanji', -24.9, b - 0.5, -24.85, b + 0.5, z + 0.6, 1.4); person(-21.0, -3.6, z);   // 표구 작업실
    for (const b of [3.8, 0.4, -3.0]) table(-12.6, b, z, 3.6, 0.9, 0.78);
    shelfA(-17.6, -13.8, 6.9, z, 1.8); person(-12.0, 1.2, z, true); person(-13.4, -2.2, z, true);   // 붓·먹 공방
    for (const [a, b] of [[-4.6, -3.0], [-1.0, -3.0], [-4.6, 0.6]]) table(a, b, z, 2.0, 1.0, 0.85);
    shelfA(-6.8, -2.2, 6.9, z, 1.8); person(-4.0, -2.2, z); person(-0.4, -2.2, z);   // 전각·서각 공방
    blk('slab', 12.0, 7.0, 13.8, 7.9, z, 0.8); blk('water', 12.1, 7.1, 13.7, 7.8, z + 0.72, 0.06); person(12.9, 6.5, z);   // 중정 채 한지 공방: 지통
    add('boaji', pt(9.6, 8.9, z + 2.2), pt(20.4, 8.9, z + 2.2), 0.02);
    for (let a = 9.9; a < 20.2; a += 0.7) box('hanji', pt(a, 8.9, z + 1.75), pt(a + 0.55, 8.9, z + 1.75), 0.01, 0.8);
    table(17.0, 6.6, z, 2.4, 0.9, 0.85); person(17.6, 6.0, z);
  }
  // ---- 3층 보는 층: 세 단을 튼 화랑, 코어 남쪽 벽과 북쪽 벽에 족자
  { const z = Z(3);
    for (let a = -24.0; a <= 2.4; a += 2.7) plinth(a, -1.6, z);
    for (let a = -16.8; a <= -8.4; a += 2.8) plinth(a, 2.0, z);
    for (const a of [-24.4, -23.0, -21.2, -19.6]) scrollB(a, W_.b0, z, 0.8, -1);
    for (const a of [-1.2, 1.0, 2.8]) scrollB(a, E_.b0, z, 0.8, -1);
    for (let a = -17.2; a <= -8.0; a += 2.3) scrollB(a, 7.2, z, 0.9, -1);
    person(-12.6, -0.4, z); person(-3.6, 0.2, z); person(-21.0, 0.6, z); }
  // ---- 4층 쉬는 층: 찻집 (5층 단 코어 남쪽 + 4층 단), 다구 카운터
  { const z = Z(4);
    blk('counter', -17.2, 6.4, -11.0, 7.0, z, 0.9);
    for (const [a0, a1, bs] of [[-18, -7.2, [3.0, -0.4, -3.8]], [-25.2, -18, [0.6, -3.0]]]) for (let a = a0 + 1.8; a < a1 - 0.8; a += 2.4) for (const b of bs) {
      table(a, b, z, 1.1, 0.7, 0.35); cushion(a, b - 0.75, z); cushion(a, b + 0.75, z); }
    person(-15.6, -0.4 - 0.75, z, true); person(-13.2, 3.0 + 0.75, z, true); person(-10.8, -3.8 + 0.75, z, true); person(-21.6, 0.6 - 0.75, z, true); }
  // ---- 5층 하늘 대청
  { const z = Z(5);
    for (const a of [-24, -21.6, -19.2]) for (const b of [-4.5, 0]) add('hanji', pt(a, b, z + 2.6), pt(a, b, z + 2.2), 0.2);
    person(-23.0, -5.4, z, true); person(-20.4, -5.4, z, true); person(-19.4, -1.0, z); }
  // ---- 천장 한지 등 (1~4층, 코어 피함)
  for (const k of [1, 2, 3, 4]) for (const [a0, a1, N] of [[-7.2, 3.6, 3], [-18, -7.2, 4], [-25.2, -18, 5]]) if (k <= N) {
    const z = Z(k);
    for (let a = a0 + 1.8; a < a1; a += 3.6) for (const b of [-3.6, 0, 3.6]) {
      if (b > 2 && (a < -18 || a > -1.8)) continue; if (k === 1 && b < -4.5) continue; lamp(a, b, z); }
  }
  return {R, B, SURF: {tile: []}, Q: [], stoneStrips: [], area: 0};
}
