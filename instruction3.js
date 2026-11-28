# ======================================================================
# instruction3.txt — Photographic Realism Engine v6
#   - Smartphone Camera Optics (DoF, Lens Softness, Halation, CA, ISO Grain)
#   - Seamless Domain-Warped Triplanar Surface Imperfections (Zero Seams)
#   - 8 Material Archetypes (No Plastic CGI on Any Object)
#   - Natural Window/Sky Lighting + Texel-Snapped Shadows + Accurate Grounding
#   - VR-Stereo & AR-Passthrough Safe
# ======================================================================

@ability: realism_master_engine
@autorun
@pin: Realism FX
@desc: Photographic smartphone-camera realism engine: micro-surface imperfections on all materials, seamless triplanar textures, organic irregularities, natural lighting/shadows, and VR-safe camera optics post-processing.
@match: realism | realistic | wet surfaces | dry surfaces | dusty | clean surfaces | cracks | smudges | realistic glass | realistic metal | photo mode | raw cgi | الواقعية | واقعي | زجاج | معدن
@code:
(function () {
  const APP = window.APP || (window.APP = {});
  const THREE = APP.THREE;
  if (!THREE || !APP.scene || !APP.renderer) return;

  if (typeof APP._inst3RealismCleanup === 'function') {
    try { APP._inst3RealismCleanup(); } catch (_) {}
  }

  const scene = APP.scene;
  const renderer = APP.renderer;

  // ====================================================================
  // 1. REALISM CONFIG & NATURAL PHOTOGRAPHIC LIGHTING
  // ====================================================================
  const cfg = {
    enabled: true,
    calibrateProceduralColors: true,
    postProcess: true,
    wetness: 0.0,
    dust: 0.48,          // Subtle dust on stone/wood/aged metal (or all when 'dusty')
    dirt: 0.50,          // Crevice & ground-contact grime
    scratches: 0.65,     // Fine hairline micro-scratches on metals
    smudges: 0.62,       // Faint smudges on glass & gloss
    cracks: 0.70,        // Natural cracks on stone/concrete/wood
    grain: 0.032,        // Subtle ISO sensor noise (luma + faint chroma)
    dofStrength: 1.55,   // Subtle smartphone depth blur (px)
    lensSoftness: 0.48,  // Natural multi-element lens softness (px)
    halation: 0.22,      // Subtle highlight optical bleed
    chromatic: 0.42,     // Subtle corner chromatic aberration (px)
    parallaxScale: 0.018,
    causticsStrength: 0.78,
    motionBlur: true,
    forceWeatheringAll: false
  };

  const isXRDevice = /quest|oculus|pico|xr/i.test(navigator.userAgent || '');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  if ('transmissionResolutionScale' in renderer) {
    renderer.transmissionResolutionScale = isXRDevice ? 0.50 : 0.72;
  }

  // Natural indoor/daylight ambient bounce (avoid flat fill or neon tint)
  if (APP.ambientLight) {
    APP.ambientLight.intensity = 0.54;
    APP.ambientLight.color.setHex(0xcbdaf0);
    APP.ambientLight.groundColor.setHex(0x2e2822);
  }
  if (APP.dirLight) {
    APP.dirLight.intensity = 1.92;
    APP.dirLight.color.setHex(0xfff4e6);
    if (!APP.dirLight.target.parent) scene.add(APP.dirLight.target);
    if (APP.dirLight.shadow) {
      APP.dirLight.castShadow = true;
      const sRes = isXRDevice ? 1024 : 2048;
      APP.dirLight.shadow.mapSize.set(sRes, sRes);
      APP.dirLight.shadow.camera.near = 0.2;
      APP.dirLight.shadow.camera.far = 16;
      APP.dirLight.shadow.camera.left = -3.8;
      APP.dirLight.shadow.camera.right = 3.8;
      APP.dirLight.shadow.camera.top = 3.8;
      APP.dirLight.shadow.camera.bottom = -3.8;
      APP.dirLight.shadow.bias = -0.00028;
      APP.dirLight.shadow.normalBias = 0.022;
      APP.dirLight.shadow.radius = 3.4; // Softer, realistic shadow penumbra
    }
  }

  // Subtle warm room bounce & cool sky fill (natural, non-theatrical)
  const bounceLight = new THREE.DirectionalLight(0xd9c6b0, 0.26);
  bounceLight.position.set(-2.6, -1.0, -2.2);
  scene.add(bounceLight);

  const skyFillLight = new THREE.DirectionalLight(0xb9cee6, 0.34);
  skyFillLight.position.set(-1.8, 3.0, -3.2);
  scene.add(skyFillLight);

  // Soft natural floor shadow catcher
  const groundShadowCatcher = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.ShadowMaterial({ color: 0x0b0d12, opacity: 0.42, depthWrite: false })
  );
  groundShadowCatcher.name = 'NXR_GroundShadowCatcher';
  groundShadowCatcher.rotation.x = -Math.PI / 2;
  groundShadowCatcher.position.y = 0.003;
  groundShadowCatcher.receiveShadow = true;
  groundShadowCatcher.renderOrder = 1;
  scene.add(groundShadowCatcher);

  // Natural Real-World Window/Daylight Environment (replaces CGI studio neon strips)
  let studioEnvTex = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x6e7b8a);

    // Soft natural overcast sky gradient dome
    const skyGeo = new THREE.SphereGeometry(20, 32, 20);
    const skyPos = skyGeo.attributes.position;
    const skyCols = new Float32Array(skyPos.count * 3);
    const cZenith = new THREE.Color(0x9fb8d4);
    const cHorizon = new THREE.Color(0xdbe1e6);
    const cGround = new THREE.Color(0x3a332b);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < skyPos.count; i++) {
      const y = skyPos.getY(i) / 20;
      if (y >= 0) {
        tmpCol.copy(cHorizon).lerp(cZenith, Math.pow(y, 0.7));
      } else {
        tmpCol.copy(cHorizon).lerp(cGround, Math.min(1, Math.pow(-y * 2.2, 0.65)));
      }
      skyCols[i * 3] = tmpCol.r;
      skyCols[i * 3 + 1] = tmpCol.g;
      skyCols[i * 3 + 2] = tmpCol.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCols, 3));
    envScene.add(new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })
    ));

    // Diffused daylight window key (soft white-warm, not harsh studio rectangle)
    const windowKey = new THREE.Mesh(
      new THREE.CircleGeometry(5.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff5e8, side: THREE.DoubleSide })
    );
    windowKey.position.set(7.5, 8.2, 6.2);
    windowKey.lookAt(0, 0, 0);
    envScene.add(windowKey);

    // Subtle warm room wall indirect reflection
    const wallBounce = new THREE.Mesh(
      new THREE.CircleGeometry(7.0, 24),
      new THREE.MeshBasicMaterial({ color: 0x9c8e7d, side: THREE.DoubleSide })
    );
    wallBounce.position.set(-8.5, 2.2, -5.0);
    wallBounce.lookAt(0, 0, 0);
    envScene.add(wallBounce);

    studioEnvTex = pmrem.fromScene(envScene, 0.045).texture;
    pmrem.dispose();
    skyGeo.dispose();
    if (!APP.isAR) scene.environment = studioEnvTex;
    APP.studioEnvTexture = studioEnvTex;
  } catch (_) {}

  // ====================================================================
  // 2. 512x512 STOCHASTIC MICRO-IMPERFECTION ATLASES
  // ====================================================================
  function hash2i(ix, iy) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function tileValueNoise(u, v, period, seed) {
    const x = u * period, y = v * period;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const ix0 = ((x0 % period) + period) % period;
    const iy0 = ((y0 % period) + period) % period;
    const ix1 = (ix0 + 1) % period;
    const iy1 = (iy0 + 1) % period;
    const a = hash2i(ix0 + seed, iy0 + seed * 3);
    const b = hash2i(ix1 + seed, iy0 + seed * 3);
    const c = hash2i(ix0 + seed, iy1 + seed * 3);
    const d = hash2i(ix1 + seed, iy1 + seed * 3);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }

  function fbmTile(u, v, seed) {
    let val = 0, amp = 0.5, freq = 8;
    for (let o = 0; o < 4; o++) {
      val += tileValueNoise(u, v, freq, seed + o * 97) * amp;
      freq *= 2; amp *= 0.5;
    }
    return val;
  }

  function wrapStroke(ctx, x1, y1, cx, cy, x2, y2, S) {
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        if (x1 + ox < -90 || x1 + ox > S + 90 || y1 + oy < -90 || y1 + oy > S + 90) continue;
        ctx.beginPath();
        ctx.moveTo(x1 + ox, y1 + oy);
        ctx.quadraticCurveTo(cx + ox, cy + oy, x2 + ox, y2 + oy);
        ctx.stroke();
      }
    }
  }

  function buildStochasticAtlases() {
    const S = 512;

    // --- ATLAS A: R = Fine Mineral/Surface Grain, G = Hairline Scratches, B = Organic Blotch, A = Tapered Cracks ---
    const cA = document.createElement('canvas'); cA.width = cA.height = S;
    const ctxA = cA.getContext('2d');
    const imgA = ctxA.createImageData(S, S);

    const cCrk = document.createElement('canvas'); cCrk.width = cCrk.height = S;
    const ctxCrk = cCrk.getContext('2d');
    ctxCrk.fillStyle = '#000000'; ctxCrk.fillRect(0, 0, S, S);
    for (let c = 0; c < 20; c++) {
      let cx = Math.random() * S, cy = Math.random() * S;
      let ang = Math.random() * Math.PI * 2;
      const segs = 5 + Math.floor(Math.random() * 6);
      for (let s = 0; s < segs; s++) {
        ang += (Math.random() - 0.5) * 1.1;
        const len = 12 + Math.random() * 26;
        const nx = cx + Math.cos(ang) * len, ny = cy + Math.sin(ang) * len;
        const taper = 1.0 - s / segs;
        ctxCrk.strokeStyle = `rgba(255,255,255,${(0.42 + taper * 0.50).toFixed(2)})`;
        ctxCrk.lineWidth = 0.55 + taper * 0.85;
        wrapStroke(ctxCrk, cx, cy, (cx + nx) * 0.5 + (Math.random() - 0.5) * 6, (cy + ny) * 0.5 + (Math.random() - 0.5) * 6, nx, ny, S);
        cx = nx; cy = ny;
      }
    }
    const crkData = ctxCrk.getImageData(0, 0, S, S).data;

    const cScr = document.createElement('canvas'); cScr.width = cScr.height = S;
    const ctxScr = cScr.getContext('2d');
    ctxScr.fillStyle = '#000000'; ctxScr.fillRect(0, 0, S, S);
    for (let k = 0; k < 105; k++) {
      const x1 = Math.random() * S, y1 = Math.random() * S;
      const ang = (k % 3 === 0 ? 0.35 : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * 0.35;
      const len = 8 + Math.random() * 38;
      const cx = x1 + Math.cos(ang + 0.14) * len * 0.5, cy = y1 + Math.sin(ang + 0.14) * len * 0.5;
      const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len;
      ctxScr.strokeStyle = `rgba(255,255,255,${(0.18 + Math.random() * 0.52).toFixed(2)})`;
      ctxScr.lineWidth = 0.40 + Math.random() * 0.50;
      wrapStroke(ctxScr, x1, y1, cx, cy, x2, y2, S);
    }
    const scrData = ctxScr.getImageData(0, 0, S, S).data;

    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const grain = fbmTile(u, v, 11) * 0.65 + hash2i(x, y) * 0.35;
        const blotch = Math.pow(THREE.MathUtils.clamp(fbmTile(u, v, 131) * 0.62 + fbmTile(u, v, 211) * 0.38, 0, 1), 1.15);
        const i = (y * S + x) * 4;
        imgA.data[i] = Math.round(grain * 255);
        imgA.data[i + 1] = scrData[i];
        imgA.data[i + 2] = Math.round(blotch * 255);
        imgA.data[i + 3] = crkData[i];
      }
    }
    ctxA.putImageData(imgA, 0, 0);
    const detailTexA = new THREE.CanvasTexture(cA);
    detailTexA.wrapS = detailTexA.wrapT = THREE.RepeatWrapping;
    detailTexA.anisotropy = 4;
    detailTexA.needsUpdate = true;

    // --- ATLAS B (256x256): R = Smudges, G = Directional Brushed/Wood Grain, B = Micro-Pores/Cellular, A = Soft Relief ---
    const SB = 256;
    const cB = document.createElement('canvas'); cB.width = cB.height = SB;
    const ctxB = cB.getContext('2d');
    const imgB = ctxB.createImageData(SB, SB);

    const cSmg = document.createElement('canvas'); cSmg.width = cSmg.height = SB;
    const ctxSmg = cSmg.getContext('2d');
    ctxSmg.fillStyle = '#000000'; ctxSmg.fillRect(0, 0, SB, SB);
    for (let k = 0; k < 20; k++) {
      const sx = Math.random() * SB, sy = Math.random() * SB;
      const rx = 16 + Math.random() * 32, ry = 9 + Math.random() * 18;
      const rot = Math.random() * Math.PI;
      for (let ox = -SB; ox <= SB; ox += SB) {
        for (let oy = -SB; oy <= SB; oy += SB) {
          ctxSmg.save();
          ctxSmg.translate(sx + ox, sy + oy);
          ctxSmg.rotate(rot);
          const grad = ctxSmg.createRadialGradient(0, 0, 2, 0, 0, rx);
          grad.addColorStop(0, 'rgba(255,255,255,0.40)');
          grad.addColorStop(0.65, 'rgba(190,190,190,0.16)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctxSmg.fillStyle = grad;
          ctxSmg.scale(1, ry / rx);
          ctxSmg.beginPath(); ctxSmg.arc(0, 0, rx, 0, Math.PI * 2); ctxSmg.fill();
          ctxSmg.restore();
        }
      }
    }
    const smgData = ctxSmg.getImageData(0, 0, SB, SB).data;

    for (let y = 0; y < SB; y++) {
      const v = y / SB;
      for (let x = 0; x < SB; x++) {
        const u = x / SB;
        const brushed = fbmTile(u * 0.16, v * 4.8, 53) * 0.78 + fbmTile(u, v, 79) * 0.22;
        // High-frequency organic pores / leather / orange-peel micro-cells
        const pores = Math.pow(THREE.MathUtils.clamp(tileValueNoise(u, v, 32, 409) * 0.65 + tileValueNoise(u, v, 64, 521) * 0.35, 0, 1), 1.4);
        const relief = fbmTile(u, v, 271);
        const i = (y * SB + x) * 4;
        imgB.data[i] = Math.min(255, Math.round(smgData[i] * 0.85 + fbmTile(u, v, 389) * 32));
        imgB.data[i + 1] = Math.round(brushed * 255);
        imgB.data[i + 2] = Math.round(pores * 255);
        imgB.data[i + 3] = Math.round(relief * 255);
      }
    }
    ctxB.putImageData(imgB, 0, 0);
    const detailTexB = new THREE.CanvasTexture(cB);
    detailTexB.wrapS = detailTexB.wrapT = THREE.RepeatWrapping;
    detailTexB.needsUpdate = true;

    // --- SOFT CONTACT SHADOW ---
    const sCan = document.createElement('canvas'); sCan.width = sCan.height = 128;
    const sCtx = sCan.getContext('2d');
    const rg = sCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
    rg.addColorStop(0, 'rgba(6,8,12,0.58)');
    rg.addColorStop(0.42, 'rgba(6,8,12,0.26)');
    rg.addColorStop(0.76, 'rgba(6,8,12,0.06)');
    rg.addColorStop(1, 'rgba(6,8,12,0)');
    sCtx.fillStyle = rg; sCtx.fillRect(0, 0, 128, 128);
    const contactShadowTex = new THREE.CanvasTexture(sCan);
    contactShadowTex.needsUpdate = true;

    return { detailTexA, detailTexB, contactShadowTex };
  }

  const baked = buildStochasticAtlases();

  const sharedUniforms = {
    uNxrTime: { value: 0 },
    uNxrWetness: { value: cfg.wetness },
    uNxrDust: { value: cfg.dust },
    uNxrDirt: { value: cfg.dirt },
    uNxrScratches: { value: cfg.scratches },
    uNxrSmudges: { value: cfg.smudges },
    uNxrCracks: { value: cfg.cracks },
    uNxrGrain: { value: cfg.grain },
    uNxrParallax: { value: cfg.parallaxScale },
    uNxrCausticsGlobal: { value: cfg.causticsStrength },
    uNxrForceWeather: { value: 0.0 },
    uNxrTexA: { value: baked.detailTexA },
    uNxrTexB: { value: baked.detailTexB },
    uNxrLightDir: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() }
  };

  // ====================================================================
  // 3. STRICT MATERIAL CLASSIFICATION & PHYSICALLY PLAUSIBLE ALBEDOS
  // ====================================================================
  function calibrateProceduralColor(col, archetype) {
    if (!cfg.calibrateProceduralColors || !col || archetype === 'glass') return col;
    const hsl = {};
    col.getHSL(hsl);
    // Real-world photographed surfaces rarely hit neon saturation or pure 0/1 reflectance
    if (hsl.s > 0.56) hsl.s = 0.56 + (hsl.s - 0.56) * 0.24;
    if (hsl.l > 0.82) hsl.l = 0.78 + (hsl.l - 0.82) * 0.22;
    if (hsl.l < 0.06) hsl.l = 0.06 + hsl.l * 0.35;
    return new THREE.Color().setHSL(hsl.h, hsl.s, hsl.l);
  }

  function detectMaterialInfo(mat, meshName, entityName) {
    const label = `${meshName || ''} ${entityName || ''} ${mat.name || ''}`.toLowerCase();
    const hasAlphaCutout = !!(mat.alphaMap || (mat.alphaTest && mat.alphaTest > 0) || (mat.transparent && mat.map && mat.opacity >= 0.88));

    // 1. Glass / Crystal / Ice / Lens
    if (!hasAlphaCutout && (
      /\b(glass|crystal|ice|lens|window|bottle|diamond|gem|water|visor|windshield)\b/i.test(label) ||
      (mat.transmission && mat.transmission > 0.25) ||
      (mat.transparent && !mat.map && mat.opacity < 0.85 && mat.opacity > 0.08)
    )) {
      return { arch: 'glass', ferrous: false, weathered: false };
    }

    // 2. Organic Food / Fruit / Foliage / Skin / Animals (SSS + organic pores/mottling)
    if (/\b(banana|apple|orange|lemon|lime|peach|pear|grape|berry|strawberry|melon|watermelon|mango|pineapple|cherry|tomato|carrot|potato|corn|bread|cake|pizza|burger|food|fruit|meat|fish|skin|flesh|face|hand|ear|leaf|leaves|foliage|plant|flower|petal|moss|fern|wax|candle|jade|coral|jelly|mushroom|animal|cat|dog|bird|frog|peel)\b/i.test(label)) {
      return { arch: 'sss', ferrous: false, weathered: false };
    }

    // 3. Cloth / Fabric / Leather
    if (/\b(cloth|fabric|linen|silk|cotton|velvet|wool|denim|leather|carpet|curtain|shirt|cape|coat|shoe|sneaker|rope|canvas|felt)\b/i.test(label) ||
        (mat.sheen && mat.sheen > 0.35)) {
      return { arch: 'cloth', ferrous: false, weathered: false };
    }

    // 4. Metals
    if (/\b(metal|steel|iron|copper|bronze|brass|chrome|silver|gold|titanium|aluminum|alloy|armor|sword|blade|knife|axe|gun|rifle|mech|robot|chassis|pipe|gear|engine|wrench|hammer|anvil|coin|chain|helmet|shield|rust)\b/i.test(label) ||
        (mat.metalness !== undefined && mat.metalness >= 0.65 && !mat.metalnessMap)) {
      const isNobleClean = /\b(gold|silver|chrome|platinum|jewelry|ring|watch|mirror)\b/i.test(label) && !/\b(rust|old|aged|ancient)\b/i.test(label);
      const isFerrous = !isNobleClean && /\b(iron|steel|rust|old|aged|ancient|pipe|anvil|chain|scrap|wreck|armor|sword|blade|robot|mech|gear|barrel|crate|metal)\b/i.test(label);
      return { arch: 'metal', ferrous: isFerrous, weathered: isFerrous };
    }

    // 5. Wood (separated from Stone for realistic elongated grain!)
    if (/\b(wood|log|plank|bark|crate|barrel|trunk|stump|timber|oak|pine|walnut|mahogany|bamboo|stick|branch|table|chair|desk|door)\b/i.test(label)) {
      return { arch: 'wood', ferrous: false, weathered: true };
    }

    // 6. Stone / Concrete / Clay / Ruins
    if (/\b(stone|rock|boulder|cliff|brick|concrete|cement|statue|ruin|marble|granite|cobble|sandstone|pillar|wall|clay|terracotta|plaster|asphalt|ancient|old)\b/i.test(label)) {
      return { arch: 'stone', ferrous: false, weathered: true };
    }

    // 7. General / Painted / Ceramic / Mixed GLB
    const isExplicitlyWeathered = /\b(old|aged|dirty|dusty|weathered|worn|rusty|muddy|battle|damaged)\b/i.test(label);
    return { arch: 'clean_pbr', ferrous: isExplicitlyWeathered, weathered: isExplicitlyWeathered };
  }

  function inferSSSColor(mat, meshName, entityName) {
    const label = `${meshName || ''} ${entityName || ''}`.toLowerCase();
    if (/\b(leaf|leaves|foliage|plant|moss|jade|fern|grass|tree)\b/i.test(label)) return new THREE.Color(0x52c46d);
    if (/\b(banana|lemon|corn|wax|candle|amber|honey)\b/i.test(label)) return new THREE.Color(0xeab308);
    if (/\b(orange|carrot|peach)\b/i.test(label)) return new THREE.Color(0xf97316);
    if (/\b(ice|crystal|snow)\b/i.test(label)) return new THREE.Color(0x88c9e8);
    if (mat.color && !mat.vertexColors) return mat.color.clone().lerp(new THREE.Color(0xe65c40), 0.38);
    return new THREE.Color(0xe86b52);
  }

  // ====================================================================
  // 4. SEAMLESS TRIPLANAR PHOTOGRAPHIC PBR SHADER
  // ====================================================================
  function upgradeMaterialRealistic(mat, info, meshName, entityName, objSeed = 0, isGLB = false, entVelUniform = null) {
    if (!mat || mat.isShaderMaterial || mat.userData?.nxrSkip) return mat;
    const archetype = info.arch;
    if (mat.userData?.nxrRealUpgraded && mat.userData?.nxrArchetype === archetype) return mat;

    const hasOriginalPBRMaps = !!(mat.map || mat.normalMap || mat.roughnessMap || mat.metalnessMap || mat.aoMap);
    const treatAsTexturedAsset = isGLB || hasOriginalPBRMaps;

    let targetMat = mat;
    if (!mat.isMeshStandardMaterial) {
      targetMat = new THREE.MeshStandardMaterial({
        color: mat.color ? mat.color.clone() : new THREE.Color(0xbec6d0),
        map: mat.map || null,
        normalMap: mat.normalMap || null,
        bumpMap: mat.bumpMap || null,
        emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
        emissiveMap: mat.emissiveMap || null,
        emissiveIntensity: mat.emissiveIntensity !== undefined ? mat.emissiveIntensity : 1.0,
        vertexColors: !!mat.vertexColors,
        transparent: !!mat.transparent,
        opacity: mat.opacity !== undefined ? mat.opacity : 1.0,
        alphaTest: mat.alphaTest || 0,
        side: mat.side !== undefined ? mat.side : THREE.FrontSide,
        roughness: 0.56,
        metalness: 0.02
      });
    } else if (archetype === 'glass' && !(targetMat instanceof THREE.MeshPhysicalMaterial)) {
      const pm = new THREE.MeshPhysicalMaterial();
      THREE.MeshStandardMaterial.prototype.copy.call(pm, targetMat);
      pm.userData = Object.assign({}, targetMat.userData || {});
      pm.onBeforeCompile = targetMat.onBeforeCompile;
      pm.customProgramCacheKey = targetMat.customProgramCacheKey;
      targetMat = pm;
    }

    targetMat.userData = targetMat.userData || {};
    if (!treatAsTexturedAsset && targetMat.color && !targetMat.vertexColors) {
      if (!targetMat.userData.nxrBaseColor) {
        targetMat.userData.nxrBaseColor = targetMat.color.clone();
      }
      targetMat.color.copy(calibrateProceduralColor(targetMat.userData.nxrBaseColor, archetype));
    }

    targetMat.envMap = (APP.isAR ? scene.environment : (studioEnvTex || APP.roomEnvTexture || scene.environment)) || null;
    if (!targetMat.envMapIntensity || targetMat.envMapIntensity === 1) {
      targetMat.envMapIntensity = archetype === 'metal' ? 1.55 : archetype === 'glass' ? 1.85 : 0.95;
    }

    // Ensure derivatives enabled cleanly
    targetMat.extensions = Object.assign({}, targetMat.extensions, { derivatives: true });

    // Mode IDs: 0:clean_pbr, 1:metal, 2:glass, 3:sss, 4:stone, 5:wood, 6:cloth
    let modeId = 0;
    let sssStrength = 0.0;
    let sssCol = new THREE.Color(0xe86b52);

    if (archetype === 'metal') {
      modeId = 1;
      if (!treatAsTexturedAsset) {
        targetMat.metalness = Math.max(0.84, targetMat.metalness || 0.88);
        targetMat.roughness = THREE.MathUtils.clamp(targetMat.roughness || 0.30, 0.16, 0.48);
      }
    } else if (archetype === 'glass') {
      modeId = 2;
      targetMat.transparent = false;
      targetMat.opacity = 1.0;
      targetMat.transmission = Math.max(0.90, targetMat.transmission || 0.93);
      targetMat.ior = targetMat.ior || 1.51;
      targetMat.thickness = targetMat.thickness || 0.30;
      targetMat.roughness = THREE.MathUtils.clamp(targetMat.roughness || 0.08, 0.03, 0.20);
      targetMat.metalness = 0.0;
      targetMat.reflectivity = 0.95;
      targetMat.clearcoat = 0.85;
      targetMat.clearcoatRoughness = 0.05;
      if (targetMat.color) targetMat.attenuationColor = targetMat.color.clone().lerp(new THREE.Color(0xd9eff5), 0.75);
    } else if (archetype === 'sss') {
      modeId = 3;
      sssStrength = 0.85;
      sssCol = inferSSSColor(targetMat, meshName, entityName);
      if (!treatAsTexturedAsset) {
        targetMat.roughness = THREE.MathUtils.clamp(targetMat.roughness || 0.52, 0.36, 0.74);
        targetMat.metalness = 0.0;
      }
    } else if (archetype === 'stone') {
      modeId = 4;
      if (!treatAsTexturedAsset) {
        targetMat.roughness = Math.max(0.72, targetMat.roughness || 0.84);
        targetMat.metalness = 0.0;
      }
    } else if (archetype === 'wood') {
      modeId = 5;
      if (!treatAsTexturedAsset) {
        targetMat.roughness = THREE.MathUtils.clamp(targetMat.roughness || 0.68, 0.48, 0.86);
        targetMat.metalness = 0.0;
      }
    } else if (archetype === 'cloth') {
      modeId = 6;
      if (!treatAsTexturedAsset) {
        targetMat.roughness = Math.max(0.82, targetMat.roughness || 0.88);
        targetMat.metalness = 0.0;
      }
    } else {
      // clean_pbr: prevent plastic look with realistic mid-matte roughness
      if (!treatAsTexturedAsset) {
        targetMat.roughness = THREE.MathUtils.clamp(targetMat.roughness || 0.56, 0.38, 0.78);
      }
    }

    const modeUniform = { value: modeId };
    const sssUniform = { value: sssStrength };
    const sssColUniform = { value: sssCol };
    const seedUniform = { value: objSeed };
    const isGLBUniform = { value: treatAsTexturedAsset ? 1.0 : 0.0 };
    const isFerrousUniform = { value: info.ferrous ? 1.0 : 0.0 };
    const isWeatheredUniform = { value: info.weathered ? 1.0 : 0.0 };
    const localVelUniform = entVelUniform || { value: new THREE.Vector3() };

    const prevCompile = targetMat.onBeforeCompile;
    const prevKey = typeof targetMat.customProgramCacheKey === 'function' ? targetMat.customProgramCacheKey() : '';

    targetMat.userData.nxrRealUpgraded = true;
    targetMat.userData.nxrArchetype = archetype;

    targetMat.customProgramCacheKey = () => `${prevKey ? prevKey + '|' : ''}nxr_photo_real_v6_${modeId}_${treatAsTexturedAsset ? 1 : 0}`;
    targetMat.onBeforeCompile = function (shader, r) {
      if (prevCompile && prevCompile !== targetMat.onBeforeCompile) {
        try { prevCompile.call(targetMat, shader, r); } catch (_) {}
      }

      shader.uniforms.uNxrTime = sharedUniforms.uNxrTime;
      shader.uniforms.uNxrWetness = sharedUniforms.uNxrWetness;
      shader.uniforms.uNxrDust = sharedUniforms.uNxrDust;
      shader.uniforms.uNxrDirt = sharedUniforms.uNxrDirt;
      shader.uniforms.uNxrScratches = sharedUniforms.uNxrScratches;
      shader.uniforms.uNxrSmudges = sharedUniforms.uNxrSmudges;
      shader.uniforms.uNxrCracks = sharedUniforms.uNxrCracks;
      shader.uniforms.uNxrGrain = sharedUniforms.uNxrGrain;
      shader.uniforms.uNxrParallax = sharedUniforms.uNxrParallax;
      shader.uniforms.uNxrCausticsGlobal = sharedUniforms.uNxrCausticsGlobal;
      shader.uniforms.uNxrForceWeather = sharedUniforms.uNxrForceWeather;
      shader.uniforms.uNxrTexA = sharedUniforms.uNxrTexA;
      shader.uniforms.uNxrTexB = sharedUniforms.uNxrTexB;
      shader.uniforms.uNxrLightDir = sharedUniforms.uNxrLightDir;
      shader.uniforms.uNxrMode = modeUniform;
      shader.uniforms.uNxrSSSStrength = sssUniform;
      shader.uniforms.uNxrSSSColor = sssColUniform;
      shader.uniforms.uNxrSeed = seedUniform;
      shader.uniforms.uNxrIsGLB = isGLBUniform;
      shader.uniforms.uNxrFerrous = isFerrousUniform;
      shader.uniforms.uNxrWeathered = isWeatheredUniform;
      shader.uniforms.uNxrLocalVel = localVelUniform;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', [
          '#include <common>',
          'attribute float aNxrCrevice;',
          'attribute float aNxrBottom;',
          'uniform vec3 uNxrLocalVel;',
          'varying vec3 vNxrMeterLocal;',
          'varying vec3 vNxrLNorm;',
          'varying vec3 vNxrWPos;',
          'varying vec3 vNxrWNorm;',
          'varying float vNxrCrevice;',
          'varying float vNxrBottom;'
        ].join('\n'))
        .replace('#include <begin_vertex>', [
          '#include <begin_vertex>',
          'vec3 nxrMScale = vec3(',
          '  length(vec3(modelMatrix[0][0], modelMatrix[0][1], modelMatrix[0][2])),',
          '  length(vec3(modelMatrix[1][0], modelMatrix[1][1], modelMatrix[1][2])),',
          '  length(vec3(modelMatrix[2][0], modelMatrix[2][1], modelMatrix[2][2]))',
          ');',
          'vNxrMeterLocal = position * nxrMScale;',
          'vNxrLNorm = normalize(objectNormal);',
          'vNxrCrevice = aNxrCrevice;',
          'vNxrBottom = aNxrBottom;',
          // Subtle photographic trailing motion smear only when moving briskly
          '#ifndef USE_INSTANCING',
          'float nxrVSpeed = length(uNxrLocalVel);',
          'if (nxrVSpeed > 0.35) {',
          '  vec3 nxrVDirL = uNxrLocalVel / nxrVSpeed;',
          '  float nxrTrailW = smoothstep(0.10, -0.55, dot(vNxrLNorm, nxrVDirL));',
          '  transformed -= nxrVDirL * nxrTrailW * clamp((nxrVSpeed - 0.35) * 0.0045, 0.0, 0.018);',
          '}',
          '#endif'
        ].join('\n'))
        .replace('#include <project_vertex>', [
          '#include <project_vertex>',
          '#ifdef USE_INSTANCING',
          '  vNxrWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);',
          '  vNxrWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;',
          '#else',
          '  vNxrWNorm = normalize(mat3(modelMatrix) * objectNormal);',
          '  vNxrWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
          '#endif'
        ].join('\n'));

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', [
          '#include <common>',
          'uniform float uNxrTime;',
          'uniform float uNxrWetness;',
          'uniform float uNxrDust;',
          'uniform float uNxrDirt;',
          'uniform float uNxrScratches;',
          'uniform float uNxrSmudges;',
          'uniform float uNxrCracks;',
          'uniform float uNxrGrain;',
          'uniform float uNxrParallax;',
          'uniform float uNxrCausticsGlobal;',
          'uniform float uNxrForceWeather;',
          'uniform sampler2D uNxrTexA;',
          'uniform sampler2D uNxrTexB;',
          'uniform vec3 uNxrLightDir;',
          'uniform float uNxrMode;',
          'uniform float uNxrSSSStrength;',
          'uniform vec3 uNxrSSSColor;',
          'uniform float uNxrSeed;',
          'uniform float uNxrIsGLB;',
          'uniform float uNxrFerrous;',
          'uniform float uNxrWeathered;',
          'varying vec3 vNxrMeterLocal;',
          'varying vec3 vNxrLNorm;',
          'varying vec3 vNxrWPos;',
          'varying vec3 vNxrWNorm;',
          'varying float vNxrCrevice;',
          'varying float vNxrBottom;',
          // Smooth domain-warped triplanar sampling (ZERO seams on spheres & organic curves)
          'void nxrSampleTriplanar(vec3 p, vec3 n, float seed, out vec4 outA, out vec4 outB) {',
          '  vec3 w = pow(abs(n), vec3(4.0));',
          '  w /= max(w.x + w.y + w.z, 1e-5);',
          '  vec3 warp = sin(p.yzx * 6.5 + seed) * 0.045;',
          '  vec3 pw = p + warp;',
          '  vec2 uvX = pw.zy * 1.35 + vec2(seed * 0.31, seed * 0.57);',
          '  vec2 uvY = pw.xz * 1.35 + vec2(seed * 0.43 + 0.17, seed * 0.71);',
          '  vec2 uvZ = pw.xy * 1.35 + vec2(seed * 0.61 + 0.29, seed * 0.19);',
          '  vec4 aX = texture2D(uNxrTexA, uvX); vec4 aY = texture2D(uNxrTexA, uvY); vec4 aZ = texture2D(uNxrTexA, uvZ);',
          '  vec4 bX = texture2D(uNxrTexB, uvX); vec4 bY = texture2D(uNxrTexB, uvY); vec4 bZ = texture2D(uNxrTexB, uvZ);',
          '  outA = aX * w.x + aY * w.y + aZ * w.z;',
          '  outB = bX * w.x + bY * w.y + bZ * w.z;',
          '}',
          'float nxrWoodGrain(vec3 p, float seed) {',
          '  float ring = length(p.xz * vec2(1.0, 1.35) + sin(p.y * 2.2 + seed) * 0.08) * 18.0;',
          '  float fiber = sin(p.y * 55.0 + sin(p.x * 20.0) * 1.5) * 0.5 + 0.5;',
          '  return mix(sin(ring + sin(p.y * 7.0) * 1.4) * 0.5 + 0.5, fiber, 0.32);',
          '}',
          'float nxrClothWeave(vec3 p) {',
          '  float wx = sin(p.x * 190.0 + p.z * 190.0) * 0.5 + 0.5;',
          '  float wy = sin(p.y * 190.0 - p.z * 190.0) * 0.5 + 0.5;',
          '  return (wx + wy) * 0.5;',
          '}',
          'float nxrFastCaustic(vec2 p, float t) {',
          '  float a = sin(p.x * 11.0 + t * 2.1) * cos(p.y * 13.0 - t * 1.7);',
          '  float b = sin((p.x + p.y) * 15.0 - t * 2.6);',
          '  return pow(clamp(0.5 + 0.5 * (a + b) * 0.5, 0.0, 1.0), 4.0);',
          '}'
        ].join('\n'))
        .replace('#include <metalnessmap_fragment>', [
          '#include <metalnessmap_fragment>',
          'vec3 nxrVDirW = normalize(cameraPosition - vNxrWPos);',
          'vec3 nxrNW = normalize(vNxrWNorm);',
          'vec3 nxrNL = normalize(vNxrLNorm);',
          '',
          'float nxrIsMetalArch = step(0.5, uNxrMode) * step(uNxrMode, 1.5);',
          'float nxrIsGlass     = step(1.5, uNxrMode) * step(uNxrMode, 2.5);',
          'float nxrIsSSS       = step(2.5, uNxrMode) * step(uNxrMode, 3.5);',
          'float nxrIsStone     = step(3.5, uNxrMode) * step(uNxrMode, 4.5);',
          'float nxrIsWood      = step(4.5, uNxrMode) * step(uNxrMode, 5.5);',
          'float nxrIsCloth     = step(5.5, uNxrMode);',
          'float nxrIsCleanPBR  = step(uNxrMode, 0.5);',
          '',
          'float nxrMetalPx = max(nxrIsMetalArch, (1.0 - nxrIsSSS) * (1.0 - nxrIsGlass) * (1.0 - nxrIsCloth) * (1.0 - nxrIsStone) * (1.0 - nxrIsWood) * smoothstep(0.62, 0.86, metalnessFactor));',
          'float nxrGlossPx = (1.0 - nxrMetalPx) * (1.0 - nxrIsSSS) * (1.0 - nxrIsCloth) * (1.0 - nxrIsStone) * (1.0 - nxrIsWood) * (1.0 - smoothstep(0.14, 0.36, roughnessFactor));',
          '',
          'vec4 nxrDetA, nxrDetB;',
          'nxrSampleTriplanar(vNxrMeterLocal, nxrNL, uNxrSeed, nxrDetA, nxrDetB);',
          '',
          '// Macro low-frequency organic variation (breaks uniform solid CGI fills)',
          'float nxrMacroVar = sin(vNxrMeterLocal.x * 4.3 + uNxrSeed) * cos(vNxrMeterLocal.y * 3.7 - uNxrSeed) * sin(vNxrMeterLocal.z * 4.1);',
          'float nxrGrain = nxrDetA.r;',
          'float nxrScratch = smoothstep(0.42, 0.85, nxrDetA.g) * uNxrScratches;',
          'float nxrBlotch = nxrDetA.b;',
          'float nxrCrack = smoothstep(0.36, 0.80, nxrDetA.a) * uNxrCracks;',
          'float nxrSmudge = smoothstep(0.24, 0.74, nxrDetB.r) * uNxrSmudges;',
          'float nxrBrushed = nxrDetB.g;',
          'float nxrPores = nxrDetB.b;',
          'float nxrRelief = nxrDetB.a;',
          '',
          '// Subtle universal color mottling so NO surface is a sterile flat hex color',
          'float nxrColorVar = (nxrBlotch - 0.5) * 0.08 + nxrMacroVar * 0.035;',
          'diffuseColor.rgb *= (1.0 + nxrColorVar * (1.0 - nxrIsGlass));',
          '',
          '// 0. CLEAN PBR (Painted, Plastic, Ceramic): Subtle orange-peel/molded pores & micro-roughness variation',
          'float nxrBumpH = 0.0;',
          'float nxrBumpMeters = 0.0;',
          'if (nxrIsCleanPBR > 0.5 && nxrMetalPx < 0.05) {',
          '  roughnessFactor = clamp(roughnessFactor + (nxrBlotch - 0.5) * 0.16 + nxrSmudge * 0.10, 0.18, 0.92);',
          '  nxrBumpH = mix(nxrPores, nxrGrain, 0.45);',
          '  nxrBumpMeters = 0.00045 * mix(1.0, 0.45, uNxrIsGLB);',
          '}',
          '',
          '// 1. METALS: Hairline scratches, brushed grain, edge burnish & patina on ferrous metals',
          'float nxrScrM = 0.0;',
          'if (nxrMetalPx > 0.02) {',
          '  float nxrEdgeCurv = clamp(length(fwidth(nxrNW)) * 2.2, 0.0, 1.0);',
          '  nxrScrM = nxrScratch * nxrMetalPx;',
          '  float nxrCanRust = max(uNxrFerrous, uNxrForceWeather);',
          '  float nxrOxide = smoothstep(0.58, 0.88, nxrBlotch + vNxrCrevice * 0.42) * nxrMetalPx * nxrCanRust;',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.90 + nxrBrushed * 0.20), nxrMetalPx * (1.0 - uNxrIsGLB * 0.5));',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.14, 0.06), nxrOxide * 0.52);',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb * 1.15, vec3(0.65, 0.68, 0.72)), nxrScrM * 0.16 + nxrEdgeCurv * nxrMetalPx * 0.14);',
          '  roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor + (nxrBrushed - 0.5) * 0.16, 0.12, 0.62), nxrMetalPx);',
          '  roughnessFactor = mix(roughnessFactor, 0.86, nxrOxide * 0.62);',
          '  roughnessFactor = mix(roughnessFactor, 0.12, nxrScrM * 0.78);',
          '  metalnessFactor = mix(metalnessFactor, 0.28, nxrOxide * 0.52);',
          '  nxrBumpH = nxrBrushed * 0.6 - nxrScrM * 0.5;',
          '  nxrBumpMeters = 0.00055 * nxrMetalPx * mix(1.0, 0.45, uNxrIsGLB);',
          '}',
          '',
          '// 2. GLASS & HIGH-GLOSS: Optical waviness (UV-free!) + faint smudges',
          'float nxrGlossOrGlass = max(nxrGlossPx, nxrIsGlass);',
          'if (nxrGlossOrGlass > 0.02) {',
          '  roughnessFactor = clamp(roughnessFactor + nxrSmudge * nxrGlossOrGlass * 0.18, 0.03, 0.50);',
          '  if (nxrIsGlass > 0.5) {',
          '    nxrBumpH = nxrRelief;',
          '    nxrBumpMeters = 0.00045;',
          '  }',
          '}',
          '',
          '// 3. ORGANIC / SSS (Fruit, Skin, Leaves, Wax): Micro-pores, natural mottling & waxy variation',
          'if (nxrIsSSS > 0.5) {',
          '  float nxrFreckle = smoothstep(0.66, 0.88, nxrBlotch * 0.7 + nxrPores * 0.3);',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.64, 0.48), nxrFreckle * 0.24 * (1.0 - uNxrIsGLB * 0.5));',
          '  roughnessFactor = clamp(roughnessFactor + (nxrBlotch - 0.5) * 0.20 + nxrSmudge * 0.08, 0.26, 0.84);',
          '  nxrBumpH = mix(nxrPores, nxrRelief, 0.35);',
          '  nxrBumpMeters = 0.00040 * mix(1.0, 0.50, uNxrIsGLB);',
          '}',
          '',
          '// 4. STONE / CONCRETE: Mineral pitting, cracks & tactile relief',
          'float nxrCrackMask = 0.0;',
          'if (nxrIsStone > 0.5) {',
          '  diffuseColor.rgb *= mix(1.0, mix(0.84, 1.14, nxrGrain), 1.0 - uNxrIsGLB * 0.45);',
          '  nxrCrackMask = nxrCrack * smoothstep(0.24, 0.72, nxrBlotch + vNxrCrevice * 0.30);',
          '  diffuseColor.rgb *= (1.0 - nxrCrackMask * 0.58);',
          '  roughnessFactor = clamp(roughnessFactor + (nxrGrain - 0.5) * 0.18 + nxrCrackMask * 0.20, 0.32, 0.98);',
          '  nxrBumpH = nxrRelief * 0.65 + nxrPores * 0.35 - nxrCrackMask * 0.85;',
          '  nxrBumpMeters = 0.0020 * mix(1.0, 0.50, uNxrIsGLB);',
          '}',
          '',
          '// 5. WOOD: Elongated organic wood-grain fibers & matte-satin varnish variation',
          'if (nxrIsWood > 0.5) {',
          '  float nxrWGrain = nxrWoodGrain(vNxrMeterLocal, uNxrSeed);',
          '  diffuseColor.rgb *= mix(1.0, mix(0.80, 1.12, nxrWGrain), 1.0 - uNxrIsGLB * 0.45);',
          '  nxrCrackMask = nxrCrack * smoothstep(0.32, 0.80, nxrBrushed) * 0.65;',
          '  diffuseColor.rgb *= (1.0 - nxrCrackMask * 0.50);',
          '  roughnessFactor = clamp(roughnessFactor + (nxrWGrain - 0.5) * 0.18, 0.35, 0.94);',
          '  nxrBumpH = nxrWGrain * 0.65 + nxrBrushed * 0.35 - nxrCrackMask * 0.65;',
          '  nxrBumpMeters = 0.0012 * mix(1.0, 0.45, uNxrIsGLB);',
          '}',
          '',
          '// 6. CLOTH / LEATHER: Micro-weave threads + matte fabric response',
          'if (nxrIsCloth > 0.5) {',
          '  float nxrWeave = nxrClothWeave(vNxrMeterLocal);',
          '  diffuseColor.rgb *= mix(1.0, mix(0.92, 1.06, nxrWeave), 1.0 - uNxrIsGLB * 0.5);',
          '  roughnessFactor = clamp(roughnessFactor + (nxrBlotch - 0.5) * 0.12, 0.72, 0.97);',
          '  nxrBumpH = mix(nxrWeave, nxrRelief, 0.35);',
          '  nxrBumpMeters = 0.00065 * mix(1.0, 0.45, uNxrIsGLB);',
          '}',
          '',
          '// DUST & GROUND DIRT (Stone/Wood/Aged Metals or forced dusty)',
          'float nxrWeatherAllowed = max(uNxrWeathered, uNxrForceWeather) * (1.0 - nxrIsSSS) * (1.0 - nxrIsGlass);',
          'float nxrUp = clamp(nxrNW.y * 0.5 + 0.5, 0.0, 1.0);',
          'if (nxrWeatherAllowed > 0.02) {',
          '  float nxrTopDust = smoothstep(0.28, 0.86, nxrNW.y) * (0.42 + 0.58 * nxrBlotch) + vNxrCrevice * 0.32;',
          '  float nxrDustMask = clamp(nxrTopDust * uNxrDust * nxrWeatherAllowed, 0.0, 0.62);',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.54, 0.50), nxrDustMask * 0.42);',
          '  roughnessFactor = mix(roughnessFactor, 0.94, nxrDustMask * 0.68);',
          '  float nxrBottomZone = (1.0 - smoothstep(0.0, 0.36, vNxrBottom)) * (0.40 + 0.60 * nxrBlotch);',
          '  float nxrDirtMask = clamp((nxrBottomZone + vNxrCrevice * 0.60) * uNxrDirt * nxrWeatherAllowed, 0.0, 0.68);',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.12, 0.09), nxrDirtMask * 0.56);',
          '  roughnessFactor = mix(roughnessFactor, 0.96, nxrDirtMask * 0.70);',
          '}',
          '',
          '// WETNESS & CREVICE AMBIENT OCCLUSION',
          'float nxrWetPatch = clamp(uNxrWetness * (0.42 + 0.75 * nxrUp * nxrBlotch), 0.0, 1.0) * (1.0 - nxrIsCloth * 0.4);',
          'diffuseColor.rgb *= mix(1.0, 0.60, nxrWetPatch * 0.55);',
          'roughnessFactor = mix(roughnessFactor, 0.05, nxrWetPatch * 0.84);',
          'float nxrAO = (1.0 - clamp(vNxrCrevice, 0.0, 1.0) * 0.64);',
          'diffuseColor.rgb *= nxrAO;'
        ].join('\n'))
        .replace('#include <normal_fragment_maps>', [
          '#include <normal_fragment_maps>',
          // Zoom-invariant physical Mikkelsen gradient perturbation
          'if (nxrBumpMeters > 0.00001) {',
          '  vec3 nxrDpx = dFdx(-vViewPosition);',
          '  vec3 nxrDpy = dFdy(-vViewPosition);',
          '  float nxrDhx = dFdx(nxrBumpH);',
          '  float nxrDhy = dFdy(nxrBumpH);',
          '  vec3 nxrR1 = cross(nxrDpy, normal);',
          '  vec3 nxrR2 = cross(normal, nxrDpx);',
          '  float nxrDet = dot(nxrDpx, nxrR1);',
          '  if (abs(nxrDet) > 1e-8) {',
          '    vec3 nxrSurfGrad = sign(nxrDet) * (nxrDhx * nxrR1 + nxrDhy * nxrR2) / max(abs(nxrDet), 1e-6);',
          '    float nxrGLen = length(nxrSurfGrad);',
          '    if (nxrGLen > 110.0) nxrSurfGrad *= (110.0 / nxrGLen);',
          '    normal = normalize(normal - nxrSurfGrad * nxrBumpMeters);',
          '  }',
          '}'
        ].join('\n'))
        .replace('#include <lights_fragment_end>', [
          '#include <lights_fragment_end>',
          'reflectedLight.indirectDiffuse *= nxrAO;',
          'reflectedLight.indirectSpecular *= mix(0.24, 1.0, nxrAO);',
          'if (uNxrSSSStrength > 0.01) {',
          '  vec3 nxrHBack = normalize(uNxrLightDir + nxrNW * 0.48);',
          '  float nxrThin = mix(1.0, 0.35, clamp(vNxrCrevice, 0.0, 1.0));',
          '  float nxrBack = pow(clamp(dot(nxrVDirW, -nxrHBack), 0.0, 1.0), 2.3) * nxrThin;',
          '  float nxrWrap = max(0.0, (dot(nxrNW, uNxrLightDir) + 0.62) / 1.62);',
          '  reflectedLight.directDiffuse += uNxrSSSColor * (nxrBack * 0.78 + nxrWrap * 0.24) * uNxrSSSStrength;',
          '}',
          'if (nxrIsCloth > 0.5) {',
          '  float nxrFuzz = pow(1.0 - max(0.0, dot(nxrVDirW, nxrNW)), 3.2);',
          '  reflectedLight.indirectDiffuse += diffuseColor.rgb * nxrFuzz * 0.28;',
          '}',
          'if (nxrIsGlass > 0.5) {',
          '  float nxrFres = pow(1.0 - max(0.0, dot(nxrVDirW, nxrNW)), 3.2);',
          '  reflectedLight.indirectSpecular += vec3(0.88, 0.93, 0.98) * nxrFres * 0.68;',
          '}',
          'float nxrCausticsVis = (nxrIsGlass > 0.5) ? 0.50 : (nxrWetPatch * nxrUp * 0.65);',
          'if (nxrCausticsVis > 0.02 && uNxrCausticsGlobal > 0.01) {',
          '  float nxrCVal = nxrFastCaustic(vNxrWPos.xz, uNxrTime);',
          '  reflectedLight.directDiffuse += vec3(0.75, 0.92, 1.0) * nxrCVal * nxrCausticsVis * uNxrCausticsGlobal * 0.72;',
          '}'
        ].join('\n'));
    };

    targetMat.needsUpdate = true;
    return targetMat;
  }

  // ====================================================================
  // 5. PROCEDURAL SILHOUETTE BEVELING & MICRO-ORGANIC IRREGULARITY
  // ====================================================================
  function createBeveledCylinderGeometry(rT, rB, h, segs) {
    const hh = h * 0.5;
    const bT = rT > 0.004 ? Math.min(rT * 0.16, h * 0.09) : 0;
    const bB = rB > 0.004 ? Math.min(rB * 0.16, h * 0.09) : 0;
    const pts = [new THREE.Vector2(0.0001, -hh)];
    if (bB > 0) {
      pts.push(
        new THREE.Vector2(Math.max(0.0008, rB - bB), -hh),
        new THREE.Vector2(rB - bB * 0.22, -hh + bB * 0.3),
        new THREE.Vector2(rB, -hh + bB)
      );
    } else {
      pts.push(new THREE.Vector2(Math.max(0.0001, rB), -hh));
    }
    if (bT > 0) {
      pts.push(
        new THREE.Vector2(rT, hh - bT),
        new THREE.Vector2(rT - bT * 0.22, hh - bT * 0.3),
        new THREE.Vector2(Math.max(0.0008, rT - bT), hh),
        new THREE.Vector2(0.0001, hh)
      );
    } else {
      pts.push(new THREE.Vector2(Math.max(0.0001, rT), hh));
    }
    const geo = new THREE.LatheGeometry(pts, Math.max(14, segs || 20));
    geo.computeVertexNormals();
    return geo;
  }

  // Position-consistent subtle irregularity (shared vertices move identically -> zero seams!)
  function applyContinuousOrganicImperfection(group, seed) {
    group.updateMatrixWorld(true);
    const invGroup = group.matrixWorld.clone().invert();
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;
    const sz = new THREE.Vector3(); box.getSize(sz);
    const amp = THREE.MathUtils.clamp(Math.min(sz.x, sz.y, sz.z) * 0.0085, 0.0004, 0.0028);

    const vLocal = new THREE.Vector3();
    const vGrp = new THREE.Vector3();
    const relM = new THREE.Matrix4();
    const invRel = new THREE.Matrix4();

    group.traverse((c) => {
      if (!c.isMesh || !c.geometry || c.userData?.nxrDecal || c.isSkinnedMesh) return;
      const pos = c.geometry.attributes.position;
      if (!pos || pos.count > 9000) return;

      relM.copy(invGroup).multiply(c.matrixWorld);
      invRel.copy(relM).invert();

      for (let i = 0; i < pos.count; i++) {
        vLocal.fromBufferAttribute(pos, i);
        vGrp.copy(vLocal).applyMatrix4(relM);
        const dx = Math.sin(vGrp.y * 9.3 + vGrp.z * 7.1 + seed) * amp;
        const dy = Math.sin(vGrp.z * 8.7 + vGrp.x * 6.5 + seed * 1.7) * amp * 0.65;
        const dz = Math.cos(vGrp.x * 9.1 + vGrp.y * 6.9 + seed * 2.3) * amp;
        vGrp.x += dx; vGrp.y += dy; vGrp.z += dz;
        vLocal.copy(vGrp).applyMatrix4(invRel);
        pos.setXYZ(i, vLocal.x, vLocal.y, vLocal.z);
      }
      pos.needsUpdate = true;
      c.geometry.computeVertexNormals();
    });
  }

  function bevelAndSealProceduralParts(group, seed) {
    if (group.userData?.nxrSealed) return;
    group.userData.nxrSealed = true;

    group.traverse((c) => {
      if (!c.isMesh || !c.geometry || c.userData?.nxrDecal) return;
      const p = c.geometry.parameters;
      if (c.geometry.type === 'BoxGeometry' && p && APP.RoundedBoxGeometry) {
        const w = p.width || 1, h = p.height || 1, d = p.depth || 1;
        const r = Math.min(w, h, d) * 0.068;
        if (r > 0.0004) {
          const old = c.geometry;
          c.geometry = new APP.RoundedBoxGeometry(w, h, d, 2, r);
          old.dispose();
        }
      } else if (c.geometry.type === 'CylinderGeometry' && p && !p.openEnded) {
        const rT = p.radiusTop ?? 1, rB = p.radiusBottom ?? 1, h = p.height ?? 1;
        if (Math.min(Math.max(rT, rB), h) > 0.008) {
          const old = c.geometry;
          c.geometry = createBeveledCylinderGeometry(rT, rB, h, p.radialSegments);
          old.dispose();
        }
      }
    });

    group.updateMatrixWorld(true);
    const invGroup = group.matrixWorld.clone().invert();
    const parts = [];
    group.traverse((c) => {
      if (!c.isMesh || !c.geometry || c.userData?.nxrDecal) return;
      c.geometry.computeBoundingBox();
      const relM = invGroup.clone().multiply(c.matrixWorld);
      const box = c.geometry.boundingBox.clone().applyMatrix4(relM);
      const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
      box.getSize(sz); box.getCenter(ctr);
      parts.push({ mesh: c, box, ctr, vol: sz.x * sz.y * sz.z });
    });

    if (parts.length > 1 && parts.length <= 42) {
      parts.sort((a, b) => b.vol - a.vol);
      const closestA = new THREE.Vector3(), closestB = new THREE.Vector3(), delta = new THREE.Vector3();
      for (let i = 1; i < parts.length; i++) {
        const p = parts[i];
        let bestDist = Infinity, bestDelta = null;
        for (let j = 0; j < parts.length; j++) {
          if (i === j || parts[j].vol < p.vol * 0.5) continue;
          parts[j].box.clampPoint(p.ctr, closestA);
          p.box.clampPoint(closestA, closestB);
          const d = closestA.distanceTo(closestB);
          if (d < bestDist) {
            bestDist = d;
            delta.subVectors(closestA, closestB);
            bestDelta = delta.clone();
          }
        }
        if (bestDelta && bestDist > 0.0015 && bestDist < 0.024) {
          const shift = bestDelta.length() + 0.003;
          bestDelta.normalize().multiplyScalar(shift);
          if (p.mesh.parent) {
            const worldShift = bestDelta.clone().applyMatrix4(new THREE.Matrix4().extractRotation(group.matrixWorld));
            const invParent = new THREE.Matrix4().extractRotation(p.mesh.parent.matrixWorld).invert();
            worldShift.applyMatrix4(invParent);
            p.mesh.position.add(worldShift);
          }
        }
      }
    }

    applyContinuousOrganicImperfection(group, seed);
  }

  function bakeFastCreviceAndHeight(group) {
    group.updateMatrixWorld(true);
    const invGroup = group.matrixWorld.clone().invert();
    const meshes = [], meshBoxes = [];

    group.traverse((c) => {
      if (c.isMesh && c.geometry && !c.userData?.nxrDecal) {
        if (!c.geometry.attributes.normal) c.geometry.computeVertexNormals();
        c.geometry.computeBoundingBox();
        const boxG = c.geometry.boundingBox.clone();
        const relM = invGroup.clone().multiply(c.matrixWorld);
        boxG.applyMatrix4(relM);
        meshes.push({ mesh: c, relM, boxG });
        meshBoxes.push(boxG);
      }
    });
    if (!meshes.length) return 0;

    const minYGroup = meshes.reduce((m, x) => Math.min(m, x.boxG.min.y), Infinity);
    const maxYGroup = meshes.reduce((m, x) => Math.max(m, x.boxG.max.y), -Infinity);
    const spanY = Math.max(0.05, maxYGroup - minYGroup);

    const vPos = new THREE.Vector3(), vNorm = new THREE.Vector3(), closest = new THREE.Vector3();
    const normalMat = new THREE.Matrix3();
    for (let mi = 0; mi < meshes.length; mi++) {
      const { mesh, relM } = meshes[mi];
      const geo = mesh.geometry, posAttr = geo.attributes.position, normAttr = geo.attributes.normal;
      if (!posAttr) continue;
      const count = posAttr.count;
      const crevArr = new Float32Array(count);
      const botArr = new Float32Array(count);
      const stride = count > 4500 ? 3 : 1;
      normalMat.getNormalMatrix(relM);

      for (let i = 0; i < count; i++) {
        if (stride > 1 && i % stride !== 0) {
          crevArr[i] = crevArr[i - 1] || 0;
          botArr[i] = botArr[i - 1] || 0.5;
          continue;
        }
        vPos.fromBufferAttribute(posAttr, i).applyMatrix4(relM);
        let occ = 0;
        for (let oi = 0; oi < meshBoxes.length; oi++) {
          if (oi === mi) continue;
          meshBoxes[oi].clampPoint(vPos, closest);
          const d = vPos.distanceTo(closest);
          if (d < 0.095) occ = Math.max(occ, (1.0 - d / 0.095) * 0.90);
        }
        const floorDist = vPos.y - minYGroup;
        if (floorDist < 0.065) occ = Math.max(occ, (1.0 - Math.max(0, floorDist) / 0.065) * 0.58);

        if (normAttr) {
          vNorm.fromBufferAttribute(normAttr, i).applyMatrix3(normalMat).normalize();
          if (vNorm.y < 0) occ = Math.max(occ, Math.min(0.38, -vNorm.y * 0.38));
        }
        crevArr[i] = THREE.MathUtils.clamp(occ, 0, 1);
        botArr[i] = THREE.MathUtils.clamp(floorDist / spanY, 0, 1);
      }
      geo.setAttribute('aNxrCrevice', new THREE.BufferAttribute(crevArr, 1));
      geo.setAttribute('aNxrBottom', new THREE.BufferAttribute(botArr, 1));
    }
    return minYGroup;
  }

  // ====================================================================
  // 6. SMARTPHONE CAMERA OPTICS & SENSOR POST-PROCESSOR (VR/AR SAFE)
  // ====================================================================
  const origRendererRender = renderer.render.bind(renderer);
  let postRT = null;
  let postW = 0, postH = 0;
  let inPostPass = false;
  let postSupported = true;
  const tmpBufSize = new THREE.Vector2();
  const prevCamQuat = new THREE.Quaternion();
  let camMotionSmooth = 0;
  let focusDistSmooth = 2.0;

  const isHDRSupported = !!(renderer.capabilities.isWebGL2 || renderer.extensions?.has('EXT_color_buffer_half_float'));

  const postUniforms = {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uTime: { value: 0 },
    uNear: { value: 0.1 },
    uFar: { value: 50.0 },
    uFocusDist: { value: 2.0 },
    uDofStrength: { value: cfg.dofStrength },
    uLensSoftness: { value: cfg.lensSoftness },
    uHalation: { value: cfg.halation },
    uChromatic: { value: cfg.chromatic },
    uGrain: { value: cfg.grain },
    uCamMotion: { value: 0.0 },
    uHdrInput: { value: isHDRSupported ? 1.0 : 0.0 }
  };

  const postMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: postUniforms,
    vertexShader: [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  gl_Position = vec4(position.xy, 0.0, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D tDiffuse;',
      'uniform sampler2D tDepth;',
      'uniform vec2 uTexelSize;',
      'uniform float uTime;',
      'uniform float uNear;',
      'uniform float uFar;',
      'uniform float uFocusDist;',
      'uniform float uDofStrength;',
      'uniform float uLensSoftness;',
      'uniform float uHalation;',
      'uniform float uChromatic;',
      'uniform float uGrain;',
      'uniform float uCamMotion;',
      'uniform float uHdrInput;',
      'varying vec2 vUv;',
      '',
      'float readViewZ(vec2 uv) {',
      '  float d = texture2D(tDepth, clamp(uv, 0.001, 0.999)).x;',
      '  float zNdc = d * 2.0 - 1.0;',
      '  return (2.0 * uNear * uFar) / max(uFar + uNear - zNdc * (uFar - uNear), 0.0001);',
      '}',
      '',
      'float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }',
      '',
      '// Soft AgX-inspired CMOS sensor highlight rolloff (no neon clipped primaries)',
      'vec3 photoToneMap(vec3 col) {',
      '  col = max(col, vec3(0.0));',
      '  // Subtle lifted natural shadow floor',
      '  col += vec3(0.0055, 0.0058, 0.0064);',
      '  float lum = luma(col);',
      '  vec3 desatTarget = vec3(lum * 1.02, lum, lum * 0.96);',
      '  col = mix(col, desatTarget, smoothstep(0.65, 2.8, lum) * 0.52);',
      '  // Filmic shoulder curve',
      '  vec3 x = col;',
      '  vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);',
      '  return clamp(mapped, 0.0, 1.0);',
      '}',
      '',
      'float hash12(vec2 p) {',
      '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
      '  p3 += dot(p3, p3.yzx + 33.33);',
      '  return fract((p3.x + p3.y) * p3.z);',
      '}',
      '',
      'void main() {',
      '  float viewZ = readViewZ(vUv);',
      '  float relDepth = abs(viewZ - uFocusDist) / max(viewZ * 0.65 + uFocusDist * 0.35, 0.30);',
      '  float coc = smoothstep(0.14, 1.45, relDepth) * uDofStrength;',
      '  float blurPx = clamp(max(uLensSoftness, coc) + uCamMotion, 0.0, 3.2);',
      '',
      '  // Subtle radial chromatic aberration near frame corners',
      '  vec2 cVec = vUv - 0.5;',
      '  float r2 = dot(cVec, cVec);',
      '  vec2 caOff = cVec * r2 * uChromatic * uTexelSize * 2.4;',
      '',
      '  vec3 centerCol = texture2D(tDiffuse, vUv).rgb;',
      '  vec3 acc = centerCol * 0.20;',
      '  vec3 haloAcc = vec3(0.0);',
      '',
      '  // 8-tap optical Poisson ring for natural lens softness & DoF',
      '  vec2 taps[8];',
      '  taps[0] = vec2( 0.9239,  0.3827); taps[1] = vec2(-0.9239,  0.3827);',
      '  taps[2] = vec2( 0.9239, -0.3827); taps[3] = vec2(-0.9239, -0.3827);',
      '  taps[4] = vec2( 0.3827,  0.9239); taps[5] = vec2(-0.3827,  0.9239);',
      '  taps[6] = vec2( 0.3827, -0.9239); taps[7] = vec2(-0.3827, -0.9239);',
      '',
      '  for (int i = 0; i < 8; i++) {',
      '    vec2 off = taps[i] * uTexelSize * blurPx;',
      '    vec3 s = texture2D(tDiffuse, clamp(vUv + off, 0.001, 0.999)).rgb;',
      '    acc += s * 0.10;',
      '    // Wider optical halation from bright speculars/highlights',
      '    vec2 hOff = taps[i] * uTexelSize * 3.4;',
      '    vec3 hs = texture2D(tDiffuse, clamp(vUv + hOff, 0.001, 0.999)).rgb;',
      '    float hMask = smoothstep(0.76, 1.45, luma(hs));',
      '    haloAcc += hs * hMask * 0.125;',
      '  }',
      '',
      '  // Apply subtle corner CA cleanly',
      '  if (r2 > 0.02 && uChromatic > 0.01) {',
      '    float rCh = texture2D(tDiffuse, clamp(vUv + caOff, 0.001, 0.999)).r;',
      '    float bCh = texture2D(tDiffuse, clamp(vUv - caOff, 0.001, 0.999)).b;',
      '    acc.r = mix(acc.r, rCh, 0.55);',
      '    acc.b = mix(acc.b, bCh, 0.55);',
      '  }',
      '',
      '  acc += haloAcc * uHalation;',
      '',
      '  vec3 finalCol = (uHdrInput > 0.5) ? photoToneMap(acc) : clamp(acc, 0.0, 1.0);',
      '',
      '  // Gentle smartphone white-balance / natural color grading',
      '  float lumOut = luma(finalCol);',
      '  finalCol = mix(finalCol, finalCol * vec3(1.015, 1.004, 0.982), smoothstep(0.35, 0.90, lumOut) * 0.45);',
      '  finalCol = mix(finalCol, finalCol * vec3(0.985, 0.996, 1.018), smoothstep(0.35, 0.02, lumOut) * 0.35);',
      '',
      '  // Subtle optical vignette (~10% corner rolloff)',
      '  finalCol *= mix(1.0, 0.89, smoothstep(0.18, 0.72, r2));',
      '',
      '  // Luminance-aware CMOS sensor noise (stronger in shadows, subtle chroma speckle)',
      '  float nSeed = fract(uTime * 19.37);',
      '  float nLuma = hash12(gl_FragCoord.xy + nSeed * 100.0) - 0.5;',
      '  float nR = hash12(gl_FragCoord.xy + vec2(17.1, 3.7) + nSeed * 113.0) - 0.5;',
      '  float nB = hash12(gl_FragCoord.xy + vec2(5.3, 29.9) + nSeed * 127.0) - 0.5;',
      '  float isoWeight = mix(1.65, 0.45, clamp(lumOut, 0.0, 1.0));',
      '  vec3 sensorNoise = (vec3(nLuma) * 0.78 + vec3(nR, -0.3 * (nR + nB), nB) * 0.22) * uGrain * isoWeight;',
      '',
      '  // Output exact sRGB gamma if input was HDR linear',
      '  if (uHdrInput > 0.5) {',
      '    finalCol = pow(max(finalCol, vec3(0.0)), vec3(1.0 / 2.2));',
      '  }',
      '  finalCol = clamp(finalCol + sensorNoise, 0.0, 1.0);',
      '  gl_FragColor = vec4(finalCol, 1.0);',
      '}'
    ].join('\n')
  });

  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
  postQuad.frustumCulled = false;
  postScene.add(postQuad);

  function ensurePostTarget(w, h) {
    if (postRT && postW === w && postH === h) return;
    if (postRT) {
      try { postRT.depthTexture?.dispose(); } catch (_) {}
      postRT.dispose();
    }
    const depthTex = new THREE.DepthTexture(w, h);
    depthTex.type = THREE.UnsignedIntType;
    postRT = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: isHDRSupported ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      depthTexture: depthTex
    });
    postW = w;
    postH = h;
    postUniforms.tDiffuse.value = postRT.texture;
    postUniforms.tDepth.value = postRT.depthTexture;
    postUniforms.uTexelSize.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
  }

  renderer.render = function wrappedPhotoRender(s, c) {
    const canPost =
      postSupported &&
      cfg.enabled &&
      cfg.postProcess &&
      !inPostPass &&
      s === scene &&
      c &&
      c.isCamera &&
      renderer.getRenderTarget() === null &&
      !renderer.xr?.isPresenting &&
      !APP.isAR;

    if (!canPost) {
      return origRendererRender(s, c);
    }

    inPostPass = true;
    const prevAutoShadow = renderer.shadowMap.autoUpdate;
    const prevToneMap = renderer.toneMapping;
    try {
      renderer.getDrawingBufferSize(tmpBufSize);
      const w = Math.max(2, Math.floor(tmpBufSize.x));
      const h = Math.max(2, Math.floor(tmpBufSize.y));
      ensurePostTarget(w, h);

      // Track subtle camera angular velocity for natural pan blur
      const angDelta = c.quaternion.angleTo(prevCamQuat);
      prevCamQuat.copy(c.quaternion);
      camMotionSmooth += (THREE.MathUtils.clamp(angDelta * 26.0, 0, 1.35) - camMotionSmooth) * 0.35;

      // Smooth smartphone autofocus toward selected entity or nearest foreground entity
      let targetFocus = 2.0;
      if (APP.selectedEntity?.group) {
        targetFocus = c.position.distanceTo(APP.selectedEntity.group.position);
      } else if (Array.isArray(APP.entities) && APP.entities.length > 0) {
        let nearest = 99;
        for (let i = 0; i < APP.entities.length; i++) {
          const e = APP.entities[i];
          if (!e?.group?.parent || e.category === 'world_fx') continue;
          const d = c.position.distanceTo(e.group.position);
          if (d > 0.25 && d < nearest) nearest = d;
        }
        if (nearest < 20) targetFocus = nearest;
      }
      focusDistSmooth += (THREE.MathUtils.clamp(targetFocus, 0.35, 12.0) - focusDistSmooth) * 0.08;

      postUniforms.uNear.value = c.near || 0.1;
      postUniforms.uFar.value = c.far || 50.0;
      postUniforms.uFocusDist.value = focusDistSmooth;
      postUniforms.uDofStrength.value = cfg.dofStrength;
      postUniforms.uLensSoftness.value = cfg.lensSoftness;
      postUniforms.uHalation.value = cfg.halation;
      postUniforms.uChromatic.value = cfg.chromatic;
      postUniforms.uGrain.value = cfg.grain;
      postUniforms.uCamMotion.value = camMotionSmooth;
      postUniforms.uTime.value = sharedUniforms.uNxrTime.value;

      if (isHDRSupported) renderer.toneMapping = THREE.NoToneMapping;

      renderer.setRenderTarget(postRT);
      origRendererRender(s, c);

      renderer.setRenderTarget(null);
      renderer.toneMapping = prevToneMap;
      renderer.shadowMap.autoUpdate = false;
      origRendererRender(postScene, postCam);
    } catch (_) {
      postSupported = false;
      renderer.setRenderTarget(null);
      renderer.toneMapping = prevToneMap;
      return origRendererRender(s, c);
    } finally {
      renderer.shadowMap.autoUpdate = prevAutoShadow;
      renderer.toneMapping = prevToneMap;
      inPostPass = false;
    }
  };

  // ====================================================================
  // 7. HEAT SHIMMER, CAUSTICS & ACCURATE BOUNDING-BOX CONTACT SHADOWS
  // ====================================================================
  const heatMirages = [];
  function attachLiteHeatShimmerIfHot(ent) {
    if (!ent || !ent.group || ent.group.getObjectByName('NXR_HeatShimmer')) return;
    const label = `${ent.name || ''} ${ent.category || ''}`.toLowerCase();
    if (ent.category !== 'torch' && !/\b(fire|flame|torch|lava|magma|furnace|forge|candle)\b/i.test(label)) return;

    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: sharedUniforms.uNxrTime },
      vertexShader: 'uniform float uTime; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.x+=sin(uTime*10.0+position.y*22.0)*0.012*uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
      fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float wave=sin(vUv.y*28.0-uTime*14.0+sin(vUv.x*12.0)*2.0)*0.5+0.5; float fade=sin(vUv.x*3.14159)*(1.0-vUv.y)*smoothstep(0.0,0.25,vUv.y); gl_FragColor=vec4(vec3(1.0,0.65,0.28)*wave,fade*0.14); }'
    });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.42, 12, 8, true), mat);
    m.name = 'NXR_HeatShimmer'; m.userData.nxrDecal = true; m.position.set(0, 0.68, 0);
    ent.group.add(m); heatMirages.push(m);
  }

  const causticDecals = [];
  function attachCausticsIfRefractive(ent, hasGlass) {
    if (!hasGlass && !/\b(water|glass|crystal|pool|ice)\b/i.test(ent.name || '')) return;
    if (ent.group.getObjectByName('NXR_CausticsProjector')) return;

    const cMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: sharedUniforms.uNxrTime },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float d=length(vUv-0.5)*2.0; float mask=pow(max(0.0,1.0-d),1.8); float c1=sin(vUv.x*24.0+uTime*2.2)*cos(vUv.y*24.0-uTime*1.8); float c2=sin((vUv.x+vUv.y)*30.0-uTime*2.8); float c=pow(clamp(0.5+0.25*(c1+c2),0.0,1.0),4.0); gl_FragColor=vec4(vec3(0.70,0.92,1.0)*c*1.2,mask*clamp(c*1.1,0.0,0.58)); }'
    });
    const cMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), cMat);
    cMesh.name = 'NXR_CausticsProjector'; cMesh.userData.nxrDecal = true;
    cMesh.rotation.x = -Math.PI / 2; cMesh.position.set(0, 0.012, 0);
    ent.group.add(cMesh); causticDecals.push(cMesh);
  }

  function attachSoftContactShadow(ent, localMinY) {
    if (!ent || !ent.group || ent.category === 'world_fx' || ent.category === 'portal' || ent.category === 'board' || ent.category === 'cloth' || ent.isPen) return;
    if (ent.group.getObjectByName('NXR_ContactShadow')) return;

    ent.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ent.group);
    if (box.isEmpty()) return;
    const size = new THREE.Vector3(); box.getSize(size);
    const sx = Math.max(0.001, ent.group.scale.x || 1);
    const sz = Math.max(0.001, ent.group.scale.z || 1);
    const spanX = Math.max(0.24, Math.min(2.8, size.x * 1.55)) / sx;
    const spanZ = Math.max(0.24, Math.min(2.8, size.z * 1.55)) / sz;

    const sMat = new THREE.MeshBasicMaterial({ map: baked.contactShadowTex, transparent: true, opacity: 0.72, depthWrite: false });
    sMat.userData.nxrSkip = true;
    const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(spanX, spanZ), sMat);
    sMesh.name = 'NXR_ContactShadow'; sMesh.userData.nxrDecal = true;
    sMesh.rotation.x = -Math.PI / 2;
    sMesh.position.set(0, localMinY + 0.004, 0);
    ent.group.userData.nxrLocalMinY = localMinY;
    ent.group.add(sMesh);
  }

  // ====================================================================
  // 8. ENTITY REALISM PROCESSOR
  // ====================================================================
  let entitySeedCounter = 1;
  function enhanceEntityRealism(ent) {
    if (!cfg.enabled || !ent || !ent.group) return;
    if (ent.category === 'board' || ent.category === 'portal' || ent.category === 'world_fx' || ent.category === 'cloth' || ent.category === 'asset_image' || ent.category === 'asset_video') return;

    if (!ent.group.userData.nxrSeed) ent.group.userData.nxrSeed = (entitySeedCounter++) * 1.37;
    if (!ent.group.userData.nxrPrevPos) ent.group.userData.nxrPrevPos = ent.group.position.clone();
    if (!ent.group.userData.nxrVel) ent.group.userData.nxrVel = new THREE.Vector3();
    if (!ent.group.userData.nxrLocalVelU) ent.group.userData.nxrLocalVelU = { value: new THREE.Vector3() };

    const objSeed = ent.group.userData.nxrSeed;
    const isGLB = ent.category === 'asset_glb' || ent.category === 'sculpted';
    if (!isGLB) {
      bevelAndSealProceduralParts(ent.group, objSeed);
    }
    const localMinY = bakeFastCreviceAndHeight(ent.group);

    let hasGlass = false;
    ent.group.traverse((c) => {
      if (!c.isMesh || c.userData?.nxrDecal || !c.material) return;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      const nextMats = mats.map((m) => {
        const info = detectMaterialInfo(m, c.name, ent.name);
        if (info.arch === 'glass') hasGlass = true;
        return upgradeMaterialRealistic(m, info, c.name, ent.name, objSeed, isGLB, ent.group.userData.nxrLocalVelU);
      });
      c.material = Array.isArray(c.material) ? nextMats : nextMats[0];
      c.castShadow = true;
      c.receiveShadow = true;
    });

    attachLiteHeatShimmerIfHot(ent);
    attachCausticsIfRefractive(ent, hasGlass);
    attachSoftContactShadow(ent, localMinY);
  }

  // ====================================================================
  // 9. HOOKS & PROCEDURAL AI PROMPT
  // ====================================================================
  const origCraftMat = APP.craft.mat;
  APP.craft.mat = function realisticCraftMat(color = 0x38bdf8, opts = {}) {
    const base = origCraftMat(color, opts);
    const hint = opts.type || opts.material || '';
    const info = detectMaterialInfo(base, hint, '');
    return upgradeMaterialRealistic(base, info, hint, '', Math.random() * 10, false, null);
  };

  APP.craft.blendedJoint = function (pA, pB, rA, rB, color, matOpts = {}) {
    const curve = new THREE.LineCurve3(new THREE.Vector3(...pA), new THREE.Vector3(...pB));
    const segs = 12, radSegs = 18;
    const geo = new THREE.TubeGeometry(curve, segs, 1.0, radSegs, false);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3(), cPt = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const ring = Math.floor(i / (radSegs + 1));
      const t = Math.min(1, ring / segs);
      curve.getPoint(t, cPt);
      v.fromBufferAttribute(pos, i).sub(cPt);
      const r = THREE.MathUtils.lerp(rA, rB, t) * (1.0 + Math.sin(t * Math.PI) * 0.08);
      v.multiplyScalar(r).add(cPt);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, APP.craft.mat(color, matOpts));
  };

  if (APP.visual && typeof APP.visual.applyDissolveShader === 'function' && !APP.visual._nxr3WrappedDissolve) {
    const origDissolve = APP.visual.applyDissolveShader;
    APP.visual.applyDissolveShader = function (group, mode, ...rest) {
      const r = origDissolve.call(this, group, mode, ...rest);
      if (mode === 'materialize' && group) {
        setTimeout(() => { if (group.userData?.entity) enhanceEntityRealism(group.userData.entity); }, 1250);
      }
      return r;
    };
    APP.visual._nxr3WrappedDissolve = true;
  }

  if (typeof APP.createProcedural === 'function' && !APP._nxr3WrappedCreateProc) {
    const origCreateProc = APP.createProcedural;
    APP.createProcedural = function (codeString, opts = {}) {
      const res = origCreateProc.call(this, codeString, opts);
      if (res?.ok && res.entity) enhanceEntityRealism(res.entity);
      return res;
    };
    APP._nxr3WrappedCreateProc = true;
  }

  const REALISM_AI_PROMPT = [
    '',
    'REALISTIC PHOTOGRAPHED OBJECT RULES (NO PLASTIC TOY PRIMITIVES!):',
    '- NEVER build objects as disconnected spheres, boxes, or cylinders with air gaps or razor-sharp edges.',
    '- ALWAYS join parts seamlessly with overlapping collars, organic profiles, `LatheGeometry`, `TubeGeometry`, or `APP.craft.blendedJoint(pA, pB, rA, rB, col)`.',
    '- Use natural, slightly muted real-world colors (avoid pure #FFFFFF, #000000, or neon 100% saturation).',
    '- Name meshes accurately (`metal_`, `iron_`, `gold_`, `glass_`, `wood_`, `stone_`, `cloth_`, `skin_`, `leaf_`, `fruit_`) so physically accurate materials apply properly.'
  ].join('\n');

  function wrapAIChat() {
    if (!APP.ai || typeof APP.ai.chat !== 'function' || APP.ai._nxr3WrappedChat) return;
    const origChat = APP.ai.chat;
    APP.ai.chat = async function (opts = {}) {
      const nextOpts = Object.assign({}, opts);
      if (Array.isArray(nextOpts.tools) && nextOpts.tools.some((t) => t && t.name === 'create_procedural_object')) {
        nextOpts.systemPrompt = String(nextOpts.systemPrompt || '') + REALISM_AI_PROMPT;
      }
      return await origChat(nextOpts);
    };
    APP.ai._nxr3WrappedChat = true;
  }
  wrapAIChat();
  const unsubMods = APP.on('modules:loaded', wrapAIChat);

  const unsubCreate = APP.on('entity:created', (ent) => enhanceEntityRealism(ent));
  if (Array.isArray(APP.entities)) {
    for (const ent of APP.entities) enhanceEntityRealism(ent);
  }

  // Per-frame updates: Texel-Snapped Shadows, Grounding Contact Shadows, Wetness & Velocity
  const tmpVel = new THREE.Vector3();
  const tmpInvQ = new THREE.Quaternion();
  function updateRealism(dt, elapsed) {
    const delta = Math.max(0.004, Math.min(0.05, dt || 0.016));
    sharedUniforms.uNxrTime.value = elapsed || (performance.now() * 0.001);

    if (!APP.isAR && studioEnvTex && scene.environment !== studioEnvTex) {
      scene.environment = studioEnvTex;
    }

    // Texel-snap directional shadow frustum to prevent shadow-edge shimmer during movement
    const hp = APP.headPos || new THREE.Vector3(0, 1.5, 0);
    const snapStep = 0.04;
    const snapX = Math.round(hp.x / snapStep) * snapStep;
    const snapZ = Math.round(hp.z / snapStep) * snapStep;

    groundShadowCatcher.visible = !APP.isAR;
    groundShadowCatcher.position.set(snapX, 0.003, snapZ);
    if (APP.dirLight) {
      APP.dirLight.target.position.set(snapX, 0, snapZ);
      APP.dirLight.position.set(snapX + 2.4, 4.4, snapZ + 2.2);
      APP.dirLight.target.updateMatrixWorld();
      sharedUniforms.uNxrLightDir.value.set(2.4, 4.4, 2.2).normalize();
    }

    const hasRainOrWater = (APP.entities || []).some((e) => e && e.category === 'world_fx' && /rain|water/i.test(e.name || ''));
    const targetWet = hasRainOrWater ? Math.max(cfg.wetness, 0.85) : cfg.wetness;
    sharedUniforms.uNxrWetness.value += (targetWet - sharedUniforms.uNxrWetness.value) * Math.min(1, delta * 2.5);

    const ents = APP.entities || [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e || !e.group || !e.group.parent) continue;

      const cs = e.group.getObjectByName('NXR_ContactShadow');
      if (cs) {
        const minYWorld = e.group.position.y + (e.group.userData.nxrLocalMinY || 0) * (e.group.scale.y || 1);
        const lift = Math.max(0, minYWorld);
        const sy = Math.max(0.001, e.group.scale.y || 1);
        cs.position.y = (-e.group.position.y + 0.004) / sy;
        cs.material.opacity = Math.max(0, 0.72 - lift * 0.88);
        cs.visible = cs.material.opacity > 0.03;
      }

      if (cfg.motionBlur && e.group.userData.nxrPrevPos && e.group.userData.nxrLocalVelU) {
        tmpVel.subVectors(e.group.position, e.group.userData.nxrPrevPos).divideScalar(delta).clampLength(0, 8.0);
        e.group.userData.nxrPrevPos.copy(e.group.position);
        const smoothV = e.group.userData.nxrVel;
        smoothV.lerp(tmpVel, Math.min(1, delta * 20.0));
        tmpInvQ.copy(e.group.quaternion).invert();
        e.group.userData.nxrLocalVelU.value.copy(smoothV).applyQuaternion(tmpInvQ);
      }
    }
  }

  const unsubFrame = APP.onUpdate ? APP.onUpdate(updateRealism) : null;
  if (!unsubFrame && APP.frameHooks) APP.frameHooks.add(updateRealism);

  APP._inst3RealismCleanup = function () {
    renderer.render = origRendererRender;
    if (typeof unsubFrame === 'function') unsubFrame();
    else APP.frameHooks?.delete(updateRealism);
    if (typeof unsubCreate === 'function') unsubCreate();
    if (typeof unsubMods === 'function') unsubMods();
    if (postRT) {
      try { postRT.depthTexture?.dispose(); } catch (_) {}
      postRT.dispose();
      postRT = null;
    }
    postQuad.geometry.dispose();
    postMat.dispose();
    if (groundShadowCatcher.parent) groundShadowCatcher.parent.remove(groundShadowCatcher);
    groundShadowCatcher.geometry.dispose();
    groundShadowCatcher.material.dispose();
    if (bounceLight.parent) bounceLight.parent.remove(bounceLight);
    if (skyFillLight.parent) skyFillLight.parent.remove(skyFillLight);
    for (const m of heatMirages) { if (m.parent) m.parent.remove(m); m.material.dispose(); m.geometry.dispose(); }
    for (const c of causticDecals) { if (c.parent) c.parent.remove(c); c.material.dispose(); c.geometry.dispose(); }
    baked.detailTexA.dispose();
    baked.detailTexB.dispose();
    baked.contactShadowTex.dispose();
    if (studioEnvTex) studioEnvTex.dispose();
  };

  APP.realism = {
    config: cfg,
    enhanceEntity: enhanceEntityRealism,
    setPostProcess(enabled) {
      cfg.postProcess = !!enabled;
      return cfg.postProcess;
    },
    setCameraOptics({ dof, softness, halation, chromatic, grain } = {}) {
      if (dof !== undefined) cfg.dofStrength = THREE.MathUtils.clamp(Number(dof), 0, 3.5);
      if (softness !== undefined) cfg.lensSoftness = THREE.MathUtils.clamp(Number(softness), 0, 1.5);
      if (halation !== undefined) cfg.halation = THREE.MathUtils.clamp(Number(halation), 0, 0.8);
      if (chromatic !== undefined) cfg.chromatic = THREE.MathUtils.clamp(Number(chromatic), 0, 1.5);
      if (grain !== undefined) {
        cfg.grain = THREE.MathUtils.clamp(Number(grain), 0, 0.12);
        sharedUniforms.uNxrGrain.value = cfg.grain;
      }
      return cfg;
    },
    setWetness(val) {
      cfg.wetness = THREE.MathUtils.clamp(Number(val), 0, 1);
      sharedUniforms.uNxrWetness.value = cfg.wetness;
      return cfg.wetness;
    },
    setDustAndDirt(dustVal, dirtVal, forceAll) {
      if (dustVal !== undefined) { cfg.dust = THREE.MathUtils.clamp(Number(dustVal), 0, 1); sharedUniforms.uNxrDust.value = cfg.dust; }
      if (dirtVal !== undefined) { cfg.dirt = THREE.MathUtils.clamp(Number(dirtVal), 0, 1); sharedUniforms.uNxrDirt.value = cfg.dirt; }
      if (forceAll !== undefined) { cfg.forceWeatheringAll = !!forceAll; sharedUniforms.uNxrForceWeather.value = forceAll ? 1.0 : 0.0; }
      return { dust: cfg.dust, dirt: cfg.dirt };
    },
    setWeathering(scratches, smudges, cracks) {
      if (scratches !== undefined) { cfg.scratches = THREE.MathUtils.clamp(Number(scratches), 0, 1); sharedUniforms.uNxrScratches.value = cfg.scratches; }
      if (smudges !== undefined) { cfg.smudges = THREE.MathUtils.clamp(Number(smudges), 0, 1); sharedUniforms.uNxrSmudges.value = cfg.smudges; }
      if (cracks !== undefined) { cfg.cracks = THREE.MathUtils.clamp(Number(cracks), 0, 1); sharedUniforms.uNxrCracks.value = cfg.cracks; }
      return { scratches: cfg.scratches, smudges: cfg.smudges, cracks: cfg.cracks };
    },
    applyMaterialPreset(targetQuery, archetype) {
      const ent = APP.findEntity ? APP.findEntity(targetQuery || 'latest') : null;
      if (!ent || !ent.group) return { ok: false, error: 'Target entity not found.' };
      const seed = ent.group.userData?.nxrSeed || 1.7;
      const isGLB = ent.category === 'asset_glb';
      const info = { arch: archetype, ferrous: archetype === 'metal', weathered: archetype === 'stone' || archetype === 'wood' || archetype === 'metal' };
      ent.group.traverse((c) => {
        if (c.isMesh && !c.userData?.nxrDecal && c.material) {
          c.material = upgradeMaterialRealistic(c.material, info, c.name, ent.name, seed, isGLB, ent.group.userData.nxrLocalVelU);
        }
      });
      if (archetype === 'glass') attachCausticsIfRefractive(ent, true);
      return { ok: true, message: `Applied realistic ${archetype} shader to ${ent.name}.` };
    }
  };

  APP.registerAbilityHandler?.('realism_master_engine', function (text) {
    const low = String(text || '').toLowerCase();
    if (low.includes('raw cgi')) { APP.realism.setPostProcess(false); APP.ui?.toast?.('Camera Post-Processing: OFF'); return { ok: true }; }
    if (low.includes('photo mode')) { APP.realism.setPostProcess(true); APP.ui?.toast?.('Smartphone Camera Optics: ON'); return { ok: true }; }
    if (low.includes('wet') || low.includes('رطب')) { APP.realism.setWetness(0.85); APP.ui?.toast?.('Surface Wetness: HIGH'); return { ok: true }; }
    if (low.includes('dry') || low.includes('جاف')) { APP.realism.setWetness(0.0); APP.ui?.toast?.('Surface Wetness: DRY'); return { ok: true }; }
    if (low.includes('dusty')) { APP.realism.setDustAndDirt(0.88, 0.78, true); APP.ui?.toast?.('Dust & Dirt: HIGH'); return { ok: true }; }
    if (low.includes('clean')) { APP.realism.setDustAndDirt(0.0, 0.0, false); APP.realism.setWeathering(0.2, 0.15, 0.0); APP.ui?.toast?.('Surfaces Cleaned'); return { ok: true }; }
    if (low.includes('crack')) { APP.realism.setWeathering(undefined, undefined, 0.92); APP.ui?.toast?.('Stone/Wood Cracks: HIGH'); return { ok: true }; }
    if (low.includes('smudge')) { APP.realism.setWeathering(undefined, 0.92, undefined); APP.ui?.toast?.('Glass/Gloss Smudges: HIGH'); return { ok: true }; }
    if (low.includes('glass') || low.includes('زجاج')) { const r = APP.realism.applyMaterialPreset('latest', 'glass'); APP.ui?.toast?.(r.message || r.error); return r; }
    if (low.includes('metal') || low.includes('معدن')) { const r = APP.realism.applyMaterialPreset('latest', 'metal'); APP.ui?.toast?.(r.message || r.error); return r; }
    (APP.entities || []).forEach((e) => enhanceEntityRealism(e));
    APP.ui?.toast?.('Photographic Realism Engine v6 active!');
    return { ok: true };
  });

  APP.ui?.toast?.('Photographic Realism Engine v6 loaded!', 3000);
})();
@end