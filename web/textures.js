// Procedural High-Resolution PBR Texture Generator for Desert Survival 3D
window.DesertTextures = (function() {
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function valueNoise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi);
    const b = hash2(xi + 1, yi);
    const c = hash2(xi, yi + 1);
    const d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function createCanvas(size) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    return c;
  }

  function makeSandPBR(quality, maxAniso) {
    const isHigh = quality === "high";
    const isMed = quality === "medium";
    const size = isHigh ? 1024 : (isMed ? 512 : 128);
    const colCanvas = createCanvas(size);
    const bumpCanvas = createCanvas(size);
    const roughCanvas = createCanvas(size);
    const normCanvas = createCanvas(size);

    const colCtx = colCanvas.getContext("2d");
    const bumpCtx = bumpCanvas.getContext("2d");
    const roughCtx = roughCanvas.getContext("2d");
    const normCtx = normCanvas.getContext("2d");

    const colImg = colCtx.createImageData(size, size);
    const bumpImg = bumpCtx.createImageData(size, size);
    const roughImg = roughCtx.createImageData(size, size);
    const normImg = normCtx.createImageData(size, size);

    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Multi-scale wind-blown sand ripples + macro color patches + quartz micro-grain
        const warp = Math.sin(u * Math.PI * 4 + v * Math.PI * 2) * 0.42
                   + (isHigh ? valueNoise(u * 8, v * 8) * 0.35 : 0);
        const ripple1 = Math.sin((v * 22 + warp * 2.1) * Math.PI * 2) * 0.5 + 0.5;
        const ripple2 = Math.sin((v * 46 + u * 6 - warp * 1.3) * Math.PI * 2) * 0.5 + 0.5;
        // Sharpen dune ripple crests subtly for realistic low-sun grazing highlights
        const crest = Math.pow(ripple1, isHigh ? 1.35 : 1.15);
        const grain = hash2(x * 1.13, y * 1.71);
        const macro = isHigh ? valueNoise(u * 5.0 + 3.1, v * 5.0 + 1.7) : ripple2;
        const h = crest * 0.56 + ripple2 * 0.18 + macro * 0.12 + grain * 0.14;
        heights[y * size + x] = h;

        const idx = (y * size + x) * 4;
        // Rich color gradient: sun-bleached crest -> golden ochre -> warm terracotta trough
        const r = Math.min(255, Math.floor(204 + crest * 32 + macro * 18 + grain * 6));
        const g = Math.min(255, Math.floor(150 + crest * 38 + macro * 14 + grain * 5));
        const b = Math.min(255, Math.floor(86 + crest * 30 + macro * 8 + grain * 4));
        colImg.data[idx] = r;
        colImg.data[idx + 1] = g;
        colImg.data[idx + 2] = b;
        colImg.data[idx + 3] = 255;

        const bv = Math.floor(Math.max(0, Math.min(1, h)) * 255);
        bumpImg.data[idx] = bv;
        bumpImg.data[idx + 1] = bv;
        bumpImg.data[idx + 2] = bv;
        bumpImg.data[idx + 3] = 255;

        // Roughness: quartz sparkles catch golden sunset glints on high realism
        const sparkle = isHigh && grain > 0.945;
        const rv = sparkle ? 86 : Math.floor(196 + (1 - crest) * 46);
        roughImg.data[idx] = rv;
        roughImg.data[idx + 1] = rv;
        roughImg.data[idx + 2] = rv;
        roughImg.data[idx + 3] = 255;
      }
    }

    // Sobel gradient normal map (sharp crisp wind ripples in grazing sunset light)
    if (quality !== "low") {
      const strength = isHigh ? 4.4 : 2.5;
      for (let y = 0; y < size; y++) {
        const ym = (y - 1 + size) % size;
        const yp = (y + 1) % size;
        for (let x = 0; x < size; x++) {
          const xm = (x - 1 + size) % size;
          const xp = (x + 1) % size;
          const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
          const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
          const len = Math.sqrt(dx * dx + dy * dy + 1);
          const idx = (y * size + x) * 4;
          normImg.data[idx] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
          normImg.data[idx + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
          normImg.data[idx + 2] = Math.floor(((1 / len) * 0.5 + 0.5) * 255);
          normImg.data[idx + 3] = 255;
        }
      }
      normCtx.putImageData(normImg, 0, 0);
    }

    colCtx.putImageData(colImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);
    roughCtx.putImageData(roughImg, 0, 0);

    const aniso = Math.min(maxAniso || 1, isHigh ? 8 : (isMed ? 4 : 1));
    function toTex(canvas, isColor) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(isHigh ? 42 : 34, isHigh ? 42 : 34);
      tex.anisotropy = aniso;
      if (isColor && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    return {
      map: toTex(colCanvas, true),
      normalMap: quality !== "low" ? toTex(normCanvas, false) : null,
      bumpMap: quality !== "low" ? toTex(bumpCanvas, false) : null,
      roughnessMap: quality !== "low" ? toTex(roughCanvas, false) : null
    };
  }

  function makeRockTexture(quality) {
    const size = quality === "high" ? 512 : 256;
    const c = createCanvas(size);
    const b = createCanvas(size);
    const ctx = c.getContext("2d");
    const bctx = b.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, "#C67A46");
    grad.addColorStop(0.28, "#8E512D");
    grad.addColorStop(0.55, "#B06D3E");
    grad.addColorStop(0.78, "#7D4424");
    grad.addColorStop(1, "#5C311B");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);

    // Sedimentary sandstone strata lines & cracks
    const bands = quality === "high" ? 110 : 60;
    for (let i = 0; i < bands; i++) {
      const yy = Math.random() * size;
      const hh = 1.5 + Math.random() * 9;
      ctx.fillStyle = i % 2 === 0 ? "rgba(42,18,8,0.18)" : "rgba(255,212,162,0.14)";
      ctx.fillRect(0, yy, size, hh);
      bctx.fillStyle = i % 2 === 0 ? "#4c4c4c" : "#b8b8b8";
      bctx.fillRect(0, yy, size, hh * 0.7);
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;

    const bump = new THREE.CanvasTexture(b);
    bump.wrapS = THREE.RepeatWrapping;
    bump.wrapT = THREE.RepeatWrapping;

    return { map, bumpMap: bump };
  }

  function makeTireTreadTexture() {
    const c = createCanvas(128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1a1816";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#3a3530";
    for (let y = 0; y < 128; y += 16) {
      ctx.fillRect(10, y, 42, 8);
      ctx.fillRect(76, y + 6, 42, 8);
      ctx.fillRect(56, y + 3, 16, 7);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    return tex;
  }

  function makeTireTrackTexture() {
    const c = createCanvas(128);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = "rgba(82, 48, 22, 0.58)";
    for (let y = 0; y < 128; y += 18) {
      // Left tire tread
      ctx.fillRect(10, y, 24, 9);
      ctx.fillRect(36, y + 5, 16, 8);
      // Right tire tread
      ctx.fillRect(76, y, 24, 9);
      ctx.fillRect(102, y + 5, 16, 8);
    }
    return new THREE.CanvasTexture(c);
  }

  function makeDustSprite() {
    const c = createCanvas(64);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(244, 198, 136, 0.78)");
    g.addColorStop(0.45, "rgba(218, 152, 82, 0.42)");
    g.addColorStop(1, "rgba(218, 152, 82, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function makeMuzzleFlashSprite() {
    const c = createCanvas(64);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, "rgba(255, 252, 232, 1.0)");
    g.addColorStop(0.28, "rgba(255, 196, 68, 0.92)");
    g.addColorStop(0.6, "rgba(234, 88, 12, 0.45)");
    g.addColorStop(1, "rgba(234, 88, 12, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function makeCarPaintEnvTexture() {
    // Simple stylized sunset desert skybox equirectangular-like gradient for crisp car reflections
    const c = createCanvas(256);
    const ctx = c.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#1f4e8c");
    grad.addColorStop(0.32, "#7aa1c9");
    grad.addColorStop(0.48, "#ffb366");
    grad.addColorStop(0.52, "#ff7b29");
    grad.addColorStop(0.56, "#c98542");
    grad.addColorStop(1.0, "#4a2c14");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  return {
    makeSandPBR,
    makeRockTexture,
    makeTireTreadTexture,
    makeTireTrackTexture,
    makeDustSprite,
    makeMuzzleFlashSprite,
    makeCarPaintEnvTexture
  };
})();
