// Desert Survival 3D — Core Three.js Engine (Single Player + Real Online Multiplayer)
(function() {
  const SAVE_KEY = "desert_survival_3d_save_v1";
  const BEST_KEY = "desert_survival_3d_best_v1";

  const WEAPONS = [
    { id: 0, key: "w_pistol", damage: 28, fireRate: 0.34, range: 60, infinite: true, spread: 0.02 },
    { id: 1, key: "w_shotgun", damage: 64, fireRate: 0.72, range: 28, infinite: false, spread: 0.09 },
    { id: 2, key: "w_smg", damage: 22, fireRate: 0.11, range: 52, infinite: false, spread: 0.045 },
    { id: 3, key: "w_grenade", damage: 130, fireRate: 1.15, range: 48, infinite: false, aoe: 9 },
    { id: 4, key: "w_sniper", damage: 140, fireRate: 0.95, range: 110, infinite: false, spread: 0.004 }
  ];

  // State
  let renderer, scene, camera, sunLight, hemiLight, moonLight, skyMesh, skyMat, starPoints, moonMesh;
  let terrainMesh, terrainGeo, terrainMat, rockTexObj, tireTreadTex, dustTex, trackTex, muzzleFlashTex, carEnvTex;
  let carObj, playerObj, finishGate, muzzlePointLight;
  let dustParticles = [];
  let windParticles = [];
  let tireTracks = [];
  let tracers = [];
  let hitParticles = [];
  let zombies = [];
  let companions = []; // AI companions ONLY in Single Player when enabled!
  let remotePlayers = new Map(); // uid -> { obj, data, targetPos }
  let stations = [];
  let props = [];
  let pickups = [];
  let deadZombieIds = new Set();

  let running = false;
  let paused = false;
  let gameEnded = false;
  let mode = "single"; // "single" | "multi"
  let roomCode = "";
  let selfUid = "local_player";
  let selfName = "Survivor";
  let isHost = true;
  let worldSeed = 1337;
  let targetDistance = 5000;
  let difficulty = "MEDIUM";
  let sandQuality = "medium"; // High Realism ("high") is optional — default is "medium"
  let controlMode = "touch";
  let themeMode = "dark";
  let companionsCount = 3;
  let cameraMode = 0; // 0 = third-person follow, 1 = first-person interior / head
  let fpBlend = 0; // smooth 0..1 interpolation between 3P and 1P
  let freeYaw = 0; // horizontal free-look offset (full 360°, wrapped -PI..PI)
  let freePitch = 0; // vertical free-look offset (clamped -60°..+60°)
  const MAX_PITCH = Math.PI / 3; // 60 degrees
  let isDraggingLook = false;
  let lookPointerId = null;
  let lastLookX = 0;
  let lastLookY = 0;
  let lastLookInputTime = 0;
  let hasUsedFreeLook = false;
  let lastDashUpdate = 0;
  let lastFpBodyState = false;

  // Reusable camera math objects (avoid per-frame allocations)
  const _tpPos = new THREE.Vector3();
  const _tpLook = new THREE.Vector3();
  const _tpTarget = new THREE.Vector3();
  const _fpPos = new THREE.Vector3();
  const _fpQuat = new THREE.Quaternion();
  const _tpQuat = new THREE.Quaternion();
  const _headQuat = new THREE.Quaternion();
  const _headEuler = new THREE.Euler(0, 0, 0, "YXZ");
  const _lookMat = new THREE.Matrix4();
  const _camUp = new THREE.Vector3(0, 1, 0);
  const _camDir = new THREE.Vector3();
  const _aimDummy = new THREE.Vector3();

  // Vehicle physics (with lateral drift slip, suspension spring-damper, reverse/turn signals)
  const car = {
    x: 0, y: 0, z: 0, yaw: 0, speed: 0, latSpeed: 0, steer: 0,
    suspY: 0, suspVel: 0, accelPitch: 0,
    health: 100, fuel: 100, headlightsOn: false, pitch: 0, roll: 0,
    signalLeft: false, signalRight: false, blinkOn: false
  };
  // Local player (with crouch, sprint, reload, hit & death animation state)
  const player = {
    inCar: true, seat: 0, x: 0, y: 0, z: 0, yaw: 0, vy: 0,
    health: 100, shield: 0, weaponId: 0, kills: 0, score: 0,
    ammo: [999, 16, 90, 6, 12],
    lastShot: 0, speaking: false, alive: true, grounded: true,
    crouching: false, running: false, reloadTimer: 0, hitTimer: 0, shootTimer: 0, animState: "idle"
  };

  let timeOfDay = 0.72; // Start at dramatic golden sunset (~12 deg low sun!)
  let nightFactor = 0;
  let distanceTraveled = 0;
  let lastTrackTime = 0;
  let lastExhaustTime = 0;
  let lastBlinkTime = 0;
  let lastSyncTime = 0;
  let lastSaveTime = 0;
  let spawnTimer = 0;
  let screenShake = 0;
  let muzzleLightTimer = 0;
  let entryCamBlend = 1; // smooth transition when entering/exiting car
  let animClock = 0;
  let zombieCounter = 0;
  let frameClock = new THREE.Clock();
  const input = { left: false, right: false, gas: false, brake: false, fire: false };
  const keys = {};

  function hasBridge() { return typeof window.DesertBridge !== "undefined"; }

  function seededRandom(seed) {
    let s = seed >>> 0;
    return function() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Rolling dunes heightfield with smoother driveable corridor along +Z
  function getTerrainHeight(x, z) {
    const s = worldSeed * 0.00013;
    const roadDist = Math.abs(x - Math.sin(z * 0.004 + s) * 18);
    const corridor = Math.min(1, Math.max(0.22, (roadDist - 12) / 38));
    const d1 = Math.sin(x * 0.018 + s * 3) * Math.cos(z * 0.014 + s) * 3.8;
    const d2 = Math.sin((x + z * 0.6) * 0.042 - s) * 1.35;
    const d3 = Math.cos(z * 0.007 + x * 0.009) * 2.1;
    return (d1 + d2 + d3) * corridor;
  }

  function setProgress(pct, msg) {
    const fill = document.getElementById("loadProgress");
    const status = document.getElementById("loadStatus");
    if (fill) fill.style.width = pct + "%";
    if (status && msg) status.textContent = msg;
  }

  function showToast(msg, ms = 2400) {
    const el = document.getElementById("hudToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), ms);
  }

  function initThree() {
    if (typeof THREE === "undefined") {
      setProgress(100, "Three.js CDN failed to load. Check internet connection for first launch.");
      return false;
    }
    const canvas = document.getElementById("gameCanvas");
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: sandQuality !== "low", powerPreference: "high-performance" });
    } catch (e) {
      // Explicit WebGL1 fallback
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl) {
        setProgress(100, "WebGL is not supported on this device.");
        return false;
      }
      renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, sandQuality === "high" ? 2 : 1.25));
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = sandQuality !== "low";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xd99b66, 0.0048);

    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 420);

    // Atmospheric Sky Dome Shader (gradient + real glowing sun disc & Mie scattering halo!)
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2d5fa1) },
        midColor: { value: new THREE.Color(0xe69c5c) },
        horizonColor: { value: new THREE.Color(0xf97316) },
        sunDir: { value: new THREE.Vector3(0.5, 0.22, 0.84).normalize() },
        sunColor: { value: new THREE.Color(0xffe1a6) },
        nightMix: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float nightMix;
        varying vec3 vLocalDir;
        void main() {
          vec3 d = normalize(vLocalDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.26, h));
          col = mix(col, topColor, smoothstep(0.26, 0.88, h));
          float sunDot = max(dot(d, normalize(sunDir)), 0.0);
          float halo = pow(sunDot, 12.0) * 0.45 * (1.0 - nightMix);
          float disc = smoothstep(0.9965, 0.9990, sunDot) * 1.45 * (1.0 - nightMix);
          col += sunColor * (halo + disc);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    skyMesh = new THREE.Mesh(new THREE.SphereGeometry(340, 28, 18), skyMat);
    scene.add(skyMesh);

    // Stars & Moon (visible at night)
    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.45;
      starPos[i * 3] = Math.sin(ph) * Math.cos(th) * 290;
      starPos[i * 3 + 1] = Math.cos(ph) * 290;
      starPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 290;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starPoints = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff8e7, size: 1.8, transparent: true, opacity: 0 }));
    scene.add(starPoints);

    moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xe2ecff, transparent: true, opacity: 0 })
    );
    scene.add(moonMesh);

    // Lighting — Low-angle warm sunset sun for long soft shadows!
    hemiLight = new THREE.HemisphereLight(0xffdfb0, 0x8a5430, 0.72);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xffa955, 2.6);
    sunLight.castShadow = sandQuality !== "low";
    const smSize = sandQuality === "high" ? 2048 : 1024;
    sunLight.shadow.mapSize.set(smSize, smSize);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 220;
    const d = 68;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    moonLight = new THREE.DirectionalLight(0x8bb4ff, 0.0);
    scene.add(moonLight);

    // Textures
    rockTexObj = window.DesertTextures.makeRockTexture(sandQuality);
    tireTreadTex = window.DesertTextures.makeTireTreadTexture();
    dustTex = window.DesertTextures.makeDustSprite();
    trackTex = window.DesertTextures.makeTireTrackTexture();
    muzzleFlashTex = window.DesertTextures.makeMuzzleFlashSprite();
    carEnvTex = window.DesertTextures.makeCarPaintEnvTexture();
    scene.environment = sandQuality === "high" ? carEnvTex : null;

    // Rolling Dune Terrain Mesh (follows car snapped to grid for endless desert!)
    rebuildTerrainMaterial();

    // Armored SUV & Articulated Survivor
    rebuildDynamicModels();

    // Muzzle flash dynamic point light (illuminates hood/sand/face briefly on shot!)
    muzzlePointLight = new THREE.PointLight(0xffb84d, 0, 18, 2);
    scene.add(muzzlePointLight);

    // Extraction Finish Gate
    finishGate = window.DesertModels.createFinishGate();
    scene.add(finishGate);

    // Drifting ambient wind sand streaks
    const windCount = sandQuality === "high" ? 180 : 60;
    const wGeo = new THREE.BufferGeometry();
    const wArr = new Float32Array(windCount * 3);
    for (let i = 0; i < windCount; i++) {
      wArr[i * 3] = (Math.random() - 0.5) * 90;
      wArr[i * 3 + 1] = 0.6 + Math.random() * 8;
      wArr[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    wGeo.setAttribute("position", new THREE.BufferAttribute(wArr, 3));
    const windPts = new THREE.Points(wGeo, new THREE.PointsMaterial({ color: 0xf4cfa0, size: 0.45, transparent: true, opacity: 0.42 }));
    scene.add(windPts);
    windParticles.push(windPts);

    window.addEventListener("resize", () => {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    return true;
  }

  function rebuildDynamicModels() {
    if (carObj) scene.remove(carObj.group);
    if (playerObj) scene.remove(playerObj.group);
    carObj = window.DesertModels.createSurvivalCar(sandQuality !== "low", sandQuality, tireTreadTex);
    scene.add(carObj.group);
    playerObj = window.DesertModels.createSurvivor(0xf59e0b, sandQuality !== "low", sandQuality);
    playerObj.group.visible = !player.inCar;
    scene.add(playerObj.group);
  }

  function applyQualityChange(nextQuality) {
    sandQuality = nextQuality;
    if (!renderer) return;
    const isLow = sandQuality === "low";
    const isHigh = sandQuality === "high";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isHigh ? 2 : (isLow ? 1.0 : 1.25)));
    renderer.shadowMap.enabled = !isLow;
    if (sunLight) {
      sunLight.castShadow = !isLow;
      const smSize = isHigh ? 2048 : 1024;
      sunLight.shadow.mapSize.set(smSize, smSize);
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
    }
    rockTexObj = window.DesertTextures.makeRockTexture(sandQuality);
    scene.environment = isHigh ? carEnvTex : null;
    rebuildTerrainMaterial();
    rebuildDynamicModels();
    populateWorld();
    const selPause = document.getElementById("selSandQuality");
    if (selPause) selPause.value = sandQuality;
    const selWeb = document.getElementById("webQuality");
    if (selWeb) selWeb.value = sandQuality;
    const qLbl = sandQuality === "high" ? window.t("q_high") : (sandQuality === "low" ? window.t("q_low") : window.t("q_medium"));
    showToast(window.t("quality_switched") + qLbl, 2400);
  }

  function rebuildTerrainMaterial() {
    const maxAniso = renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 1;
    const pbr = window.DesertTextures.makeSandPBR(sandQuality, maxAniso);
    if (terrainMat) terrainMat.dispose();
    const useVtxCol = sandQuality !== "low";
    if (sandQuality === "low") {
      terrainMat = new THREE.MeshLambertMaterial({ map: pbr.map, color: 0xf0c282 });
    } else {
      terrainMat = new THREE.MeshStandardMaterial({
        map: pbr.map,
        normalMap: pbr.normalMap || null,
        normalScale: new THREE.Vector2(sandQuality === "high" ? 1.25 : 0.85, sandQuality === "high" ? 1.25 : 0.85),
        bumpMap: pbr.bumpMap,
        bumpScale: sandQuality === "high" ? 0.36 : 0.24,
        roughnessMap: pbr.roughnessMap,
        roughness: 0.88,
        metalness: sandQuality === "high" ? 0.06 : 0.03,
        vertexColors: useVtxCol
      });
    }
    const segs = sandQuality === "high" ? 120 : (sandQuality === "medium" ? 68 : 38);
    if (terrainMesh) scene.remove(terrainMesh);
    terrainGeo = new THREE.PlaneGeometry(340, 340, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    if (useVtxCol) {
      const count = terrainGeo.attributes.position.count;
      terrainGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    }
    terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = sandQuality !== "low";
    scene.add(terrainMesh);
    updateTerrainVertices(car.x, car.z);
  }

  function updateTerrainVertices(cx, cz) {
    if (!terrainGeo) return;
    const snap = 4;
    const ox = Math.floor(cx / snap) * snap;
    const oz = Math.floor(cz / snap) * snap;
    if (terrainMesh._ox === ox && terrainMesh._oz === oz) return;
    terrainMesh._ox = ox;
    terrainMesh._oz = oz;
    terrainMesh.position.set(ox, 0, oz);
    const pos = terrainGeo.attributes.position;
    const colAttr = terrainGeo.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + ox;
      const wz = pos.getZ(i) + oz;
      const h = getTerrainHeight(wx, wz);
      pos.setY(i, h);
      if (colAttr) {
        // Subtle sunlit dune crest -> warm golden slope -> deep ochre trough tint
        const t = Math.max(0, Math.min(1, (h + 4.5) / 10.0));
        colAttr.setXYZ(i, 0.88 + t * 0.14, 0.82 + t * 0.18, 0.72 + t * 0.24);
      }
    }
    pos.needsUpdate = true;
    if (colAttr) colAttr.needsUpdate = true;
    terrainGeo.computeVertexNormals();
  }

  function clearWorldEntities() {
    zombies.forEach((z) => scene.remove(z.obj.group));
    zombies = [];
    companions.forEach((c) => scene.remove(c.obj.group));
    companions = [];
    stations.forEach((s) => scene.remove(s.mesh));
    stations = [];
    props.forEach((p) => scene.remove(p));
    props = [];
    pickups.forEach((p) => scene.remove(p.mesh));
    pickups = [];
    tireTracks.forEach((t) => scene.remove(t.mesh));
    tireTracks = [];
    dustParticles.forEach((d) => scene.remove(d.mesh));
    dustParticles = [];
    tracers.forEach((t) => scene.remove(t.mesh));
    tracers = [];
    hitParticles.forEach((h) => scene.remove(h.mesh));
    hitParticles = [];
    deadZombieIds.clear();
  }

  function populateWorld() {
    clearWorldEntities();
    const rng = seededRandom(worldSeed);

    // Fuel Stations every ~850m
    for (let z = 650; z < targetDistance; z += 850) {
      const x = Math.sin(z * 0.004 + worldSeed * 0.00013) * 18 + (rng() > 0.5 ? 16 : -16);
      const y = getTerrainHeight(x, z);
      const st = window.DesertModels.createFuelStation(sandQuality !== "low");
      st.position.set(x, y, z);
      scene.add(st);
      stations.push({ mesh: st, x, z, cooldown: 0 });
    }

    // Detailed sandstone rock clusters & branching desert acacia trees
    const count = sandQuality === "high" ? 145 : (sandQuality === "medium" ? 85 : 42);
    for (let i = 0; i < count; i++) {
      const z = 40 + rng() * Math.min(targetDistance + 120, 6000);
      const side = rng() > 0.5 ? 1 : -1;
      const center = Math.sin(z * 0.004 + worldSeed * 0.00013) * 18;
      const x = center + side * (22 + rng() * 95);
      const y = getTerrainHeight(x, z);
      if (rng() > 0.34) {
        const rock = window.DesertModels.createRockCluster(rockTexObj, sandQuality !== "low", sandQuality, rng);
        rock.position.set(x, y, z);
        scene.add(rock);
        props.push(rock);
      } else {
        const tree = window.DesertModels.createDesertTree(sandQuality !== "low", sandQuality, rng);
        tree.position.set(x, y, z);
        scene.add(tree);
        props.push(tree);
      }
    }

    // Loot pickups (ammo, medkit, shield)
    for (let z = 180; z < targetDistance; z += 220) {
      const center = Math.sin(z * 0.004 + worldSeed * 0.00013) * 18;
      const x = center + (rng() - 0.5) * 24;
      const y = getTerrainHeight(x, z) + 1.1;
      const kind = rng() < 0.45 ? "ammo" : (rng() < 0.75 ? "hp" : "shield");
      const col = kind === "ammo" ? 0xf59e0b : (kind === "hp" ? 0x22c55e : 0x38bdf8);
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.25 })
      );
      mesh.position.set(x, y, z);
      scene.add(mesh);
      pickups.push({ mesh, x, z, kind, collected: false });
    }

    // Finish gate at exact target distance
    const gx = Math.sin(targetDistance * 0.004 + worldSeed * 0.00013) * 18;
    finishGate.position.set(gx, getTerrainHeight(gx, targetDistance), targetDistance);

    // Optional AI companions ONLY in Single Player (strictly NO bots in Online Multiplayer!)
    if (mode === "single" && companionsCount > 0) {
      const colors = [0x2563eb, 0x16a34a, 0xdc2626];
      for (let i = 0; i < Math.min(3, companionsCount); i++) {
        const comp = window.DesertModels.createSurvivor(colors[i], sandQuality !== "low", sandQuality);
        comp.group.visible = false;
        scene.add(comp.group);
        companions.push({ obj: comp, seat: i + 1, fireTimer: 0.8 + i * 0.3 });
      }
    }
  }

  function spawnZombie(forcedId) {
    if (zombies.length >= (sandQuality === "low" ? 10 : (sandQuality === "high" ? 22 : 16))) return;
    const id = forcedId || ("z_" + (++zombieCounter));
    if (deadZombieIds.has(id)) return;
    const rng = Math.random;
    const diffMult = difficulty === "HARD" ? 1.45 : (difficulty === "EASY" ? 0.72 : 1.0);
    const prog = Math.min(1, distanceTraveled / Math.max(1000, targetDistance));
    const r = rng();
    const type = r < 0.18 + prog * 0.16 ? 2 : (r < 0.48 + prog * 0.15 ? 1 : 0);
    const angle = car.yaw + (rng() - 0.5) * 1.9;
    const dist = 34 + rng() * 28;
    const x = car.x + Math.sin(angle) * dist;
    const z = car.z + Math.cos(angle) * dist;
    const obj = window.DesertModels.createZombie(type, sandQuality !== "low", sandQuality);
    obj.group.position.set(x, getTerrainHeight(x, z), z);
    scene.add(obj.group);
    zombies.push({
      id,
      type,
      obj,
      x,
      z,
      hp: (type === 2 ? 150 : (type === 1 ? 45 : 70)) * diffMult,
      speed: (type === 1 ? 13.5 : (type === 2 ? 5.8 : 7.8)) * diffMult,
      phase: rng() * Math.PI * 2
    });
  }

  function spawnDust(x, y, z, scale) {
    if (sandQuality === "low" && dustParticles.length > 24) return;
    if (dustParticles.length > (sandQuality === "high" ? 90 : 45)) return;
    const mat = new THREE.SpriteMaterial({ map: dustTex, transparent: true, opacity: 0.58, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y + 0.35, z);
    sp.scale.setScalar(scale || 1.8);
    scene.add(sp);
    dustParticles.push({ mesh: sp, mat, life: 1.1, vx: (Math.random() - 0.5) * 1.8, vy: 1.4 + Math.random() * 1.8, vz: (Math.random() - 0.5) * 1.8 });
  }

  function spawnTireTrack(x, y, z, yaw) {
    if (sandQuality === "low") return;
    if (tireTracks.length > (sandQuality === "high" ? 110 : 50)) {
      const old = tireTracks.shift();
      scene.remove(old.mesh);
    }
    const mat = new THREE.MeshBasicMaterial({ map: trackTex, transparent: true, opacity: 0.45, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 1.45), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -yaw;
    m.position.set(x, y + 0.08, z);
    scene.add(m);
    tireTracks.push({ mesh: m, mat, life: 1.0 });
  }

  function spawnTracer(from, to, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color: color || 0xfde047, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    tracers.push({ mesh: line, mat, life: 0.14 });
  }

  function spawnBurst(x, y, z, color, count) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
      );
      m.position.set(x, y, z);
      scene.add(m);
      hitParticles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 9,
        vy: 2 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 9,
        life: 0.65
      });
    }
  }

  function fireWeapon() {
    const now = performance.now() / 1000;
    const w = WEAPONS[player.weaponId] || WEAPONS[0];
    if (now - player.lastShot < w.fireRate) return;
    if (!w.infinite && player.ammo[w.id] <= 0) {
      player.weaponId = 0;
      updateWeaponBar();
      return;
    }
    player.lastShot = now;
    if (!w.infinite) player.ammo[w.id] = Math.max(0, player.ammo[w.id] - 1);
    window.DesertAudio.playShot(w.id);
    screenShake = Math.max(screenShake, w.id === 3 ? 0.35 : 0.14);

    const origin = new THREE.Vector3(
      (player.inCar ? car.x : player.x),
      (player.inCar ? car.y + 1.72 : player.y + 1.52),
      (player.inCar ? car.z : player.z)
    );
    if (player.inCar && carObj && carObj.seatEyePositions) {
      const seatEye = carObj.seatEyePositions[player.seat] || carObj.seatEyePositions[0];
      origin.copy(seatEye);
      carObj.group.localToWorld(origin);
    }

    // Forward look direction respects Free Look & First-Person head orientation
    camera.getWorldDirection(_camDir);
    if (Math.abs(freeYaw) < 0.08 && Math.abs(freePitch) < 0.08 && cameraMode === 0) {
      const baseYaw = player.inCar ? car.yaw : player.yaw;
      _camDir.set(Math.sin(baseYaw), -0.02, Math.cos(baseYaw)).normalize();
    }

    // Auto-aim nearest zombie inside forward aim cone (responsive for mobile & window shooting)
    let targetZ = null;
    let bestD = w.range;
    zombies.forEach((z) => {
      _aimDummy.set(z.x - origin.x, getTerrainHeight(z.x, z.z) + 1.2 - origin.y, z.z - origin.z);
      const d = _aimDummy.length();
      if (d < bestD && d > 0.1) {
        const dot = _aimDummy.normalize().dot(_camDir);
        const minDot = cameraMode === 1 ? 0.86 : 0.45;
        if (dot >= minDot) {
          bestD = d;
          targetZ = z;
        }
      }
    });

    let end = targetZ
      ? new THREE.Vector3(targetZ.x, getTerrainHeight(targetZ.x, targetZ.z) + 1.2, targetZ.z)
      : new THREE.Vector3(
          origin.x + _camDir.x * w.range,
          origin.y + _camDir.y * w.range,
          origin.z + _camDir.z * w.range
        );

    spawnTracer(origin, end, w.id === 3 ? 0xf97316 : (w.id === 4 ? 0x38bdf8 : 0xfde047));
    const fx = origin.x + _camDir.x * 0.65;
    const fy = origin.y + _camDir.y * 0.65;
    const fz = origin.z + _camDir.z * 0.65;
    spawnBurst(fx, fy, fz, 0xfbbf24, sandQuality === "high" ? 5 : 3);
    player.shootTimer = 0.14;

    // Bright dynamic muzzle flash light + sprite flare
    if (muzzlePointLight) {
      muzzlePointLight.position.set(fx, fy, fz);
      muzzlePointLight.intensity = sandQuality === "high" ? 6.5 : 3.5;
      muzzleLightTimer = 0.055;
    }
    if (muzzleFlashTex && sandQuality !== "low") {
      const mMat = new THREE.SpriteMaterial({ map: muzzleFlashTex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      const mSp = new THREE.Sprite(mMat);
      mSp.position.set(fx, fy, fz);
      mSp.scale.setScalar(w.id === 1 ? 1.15 : 0.72);
      scene.add(mSp);
      dustParticles.push({ mesh: mSp, mat: mMat, life: 0.09, vx: 0, vy: 0, vz: 0 });
    }

    if (w.aoe) {
      // Grenade explosion AoE + heavy debris burst + shockwave shake
      spawnBurst(end.x, end.y, end.z, 0xf97316, sandQuality === "high" ? 20 : 12);
      spawnBurst(end.x, end.y, end.z, 0x57534e, 8);
      spawnDust(end.x, end.y, end.z, 4.2);
      window.DesertAudio.playImpact(1.0);
      screenShake = Math.max(screenShake, 0.55);
      zombies.slice().forEach((z) => {
        if (Math.hypot(z.x - end.x, z.z - end.z) <= w.aoe) damageZombie(z, w.damage);
      });
    } else if (targetZ) {
      damageZombie(targetZ, w.damage);
    }
    updateWeaponBar();
  }

  function damageZombie(z, dmg) {
    z.hp -= dmg;
    spawnBurst(z.x, getTerrainHeight(z.x, z.z) + 1.2, z.z, 0x991b1b, 5);
    if (z.hp <= 0) {
      scene.remove(z.obj.group);
      zombies = zombies.filter((item) => item.id !== z.id);
      deadZombieIds.add(z.id);
      player.kills++;
      player.score += z.type === 2 ? 150 : (z.type === 1 ? 80 : 50);
      window.DesertAudio.playHit();
      if (mode === "multi" && hasBridge()) {
        try {
          window.DesertBridge.sendGameEvent(JSON.stringify({
            eventType: "ZOMBIE_KILL",
            targetId: z.id,
            value: 1,
            x: z.x,
            z: z.z
          }));
        } catch (_) {}
      }
    }
  }

  function updateSkyAndLighting(dt) {
    // Dynamic day/sunset/night cycle (~120s full cycle starting at golden sunset)
    timeOfDay = (timeOfDay + dt * 0.0045) % 1.0;
    const sunAngle = (timeOfDay - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle); // -1..1
    const lowSun = Math.max(0.18, sunElev); // keep shadows dramatically long when sun is low (~10-15 deg!)

    // Compute night factor cleanly
    nightFactor = THREE.MathUtils.clamp((0.12 - sunElev) / 0.35, 0, 1);

    const sx = car.x + Math.cos(sunAngle) * 105;
    const sy = Math.max(18, lowSun * 85); // 10–15° low angle near sunset!
    const sz = car.z + 62;
    sunLight.position.set(sx, sy, sz);
    sunLight.target.position.set(car.x, car.y, car.z);

    // Warm sunset glow -> crisp midday -> deep starry night
    const dayCol = new THREE.Color(0xfff1d6);
    const sunsetCol = new THREE.Color(0xff8c3b);
    const sunsetMix = THREE.MathUtils.clamp(1 - Math.abs(sunElev) * 3.0, 0, 1);
    sunLight.color.copy(dayCol).lerp(sunsetCol, sunsetMix);
    sunLight.intensity = THREE.MathUtils.lerp(2.7, 0.12, nightFactor);
    moonLight.position.set(car.x - 45, 70, car.z - 40);
    moonLight.intensity = nightFactor * 0.72;
    hemiLight.intensity = THREE.MathUtils.lerp(0.75, 0.22, nightFactor);

    // Sky Dome Gradient
    const topDay = new THREE.Color(0x2866b0);
    const topNight = new THREE.Color(0x060b1c);
    const midSunset = new THREE.Color(0xe69553);
    const midNight = new THREE.Color(0x13203f);
    const horDay = new THREE.Color(0xf6bd78);
    const horSunset = new THREE.Color(0xea580c);
    const horNight = new THREE.Color(0x1e2640);

    skyMat.uniforms.topColor.value.copy(topDay).lerp(topNight, nightFactor);
    skyMat.uniforms.midColor.value.copy(midSunset).lerp(midNight, nightFactor);
    skyMat.uniforms.horizonColor.value.copy(horDay).lerp(horSunset, sunsetMix).lerp(horNight, nightFactor);
    if (skyMat.uniforms.sunDir) {
      skyMat.uniforms.sunDir.value.set(sx - car.x, sy - car.y, sz - car.z).normalize();
      skyMat.uniforms.sunColor.value.copy(sunLight.color);
      skyMat.uniforms.nightMix.value = nightFactor;
    }
    skyMesh.position.set(car.x, 0, car.z);

    if (renderer && renderer.toneMappingExposure !== undefined) {
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.12, 0.88, nightFactor);
    }

    starPoints.position.set(car.x, 0, car.z);
    starPoints.material.opacity = nightFactor * 0.92;
    moonMesh.position.set(car.x - 85, 88, car.z + 180);
    moonMesh.material.opacity = nightFactor * 0.95;

    // Warm desert haze
    scene.fog.color.copy(skyMat.uniforms.horizonColor.value);
    scene.fog.density = THREE.MathUtils.lerp(0.0044, 0.0068, nightFactor);

    // Auto headlights at dusk
    if (nightFactor > 0.45 && !car.headlightsOn && mode === "single") {
      car.headlightsOn = true;
    }
    const hlOn = car.headlightsOn;
    carObj.headlightLights.forEach((l) => { l.intensity = hlOn ? 18 : 0; });
    carObj.coneMat.opacity = hlOn ? (0.09 + nightFactor * 0.14) : 0;
    carObj.headMat.emissiveIntensity = hlOn ? 2.4 : 0.35;

    const nv = document.getElementById("nightVignette");
    if (nv) nv.style.opacity = String(nightFactor * 0.85);

    const badge = document.getElementById("hudTimeBadge");
    if (badge) {
      if (nightFactor > 0.45) {
        badge.className = "badge night";
        badge.textContent = "🌙 " + window.t("night");
      } else if (sunsetMix > 0.35) {
        badge.className = "badge day";
        badge.textContent = "🌅 " + window.t("sunset");
      } else {
        badge.className = "badge day";
        badge.textContent = "☀ " + window.t("day");
      }
    }
  }

  function updateVehicleAndPlayer(dt) {
    animClock += dt;
    const now = performance.now() / 1000;
    const steerIn = (input.left || keys["ArrowLeft"] || keys["KeyA"] ? 1 : 0) - (input.right || keys["ArrowRight"] || keys["KeyD"] ? 1 : 0);
    const gasIn = (input.gas || keys["ArrowUp"] || keys["KeyW"] ? 1 : 0);
    const brakeIn = (input.brake || keys["ArrowDown"] || keys["KeyS"] ? 1 : 0);
    const sprintIn = !!(keys["ShiftLeft"] || keys["ShiftRight"]);

    // Fade muzzle point light swiftly
    if (muzzleLightTimer > 0) {
      muzzleLightTimer -= dt;
      if (muzzlePointLight) muzzlePointLight.intensity = Math.max(0, muzzleLightTimer * 95);
    }
    if (player.reloadTimer > 0) player.reloadTimer = Math.max(0, player.reloadTimer - dt);
    if (player.hitTimer > 0) player.hitTimer = Math.max(0, player.hitTimer - dt);
    if (player.shootTimer > 0) player.shootTimer = Math.max(0, player.shootTimer - dt);

    const prevSpeed = car.speed;
    let isDrifting = false;
    let gearLabel = "P";

    if (player.inCar && player.seat === 0 && car.health > 0) {
      const canDrive = car.fuel > 0;
      const accel = canDrive ? (gasIn * 25.5 - brakeIn * 22) : -brakeIn * 14;
      car.speed += accel * dt;
      // Realistic loose-sand rolling resistance + aerodynamic drag
      const aero = 0.011 * car.speed * Math.abs(car.speed);
      car.speed -= aero * dt;
      const sandDrag = Math.abs(steerIn) > 0 ? 1.38 : 0.92;
      car.speed *= Math.max(0, 1 - sandDrag * dt);
      car.speed = THREE.MathUtils.clamp(car.speed, -15, 36);

      // Steering with slight lateral drift slip on desert sand!
      car.steer = THREE.MathUtils.lerp(car.steer, steerIn * 0.48, Math.min(1, dt * 8.5));
      if (Math.abs(car.speed) > 0.5) {
        const turnDir = car.speed >= 0 ? 1 : -1;
        const speedFactor = Math.min(1, Math.abs(car.speed) / 7.5);
        car.yaw += car.steer * turnDir * speedFactor * dt * 2.15;
        // Inject lateral slide velocity proportional to speed & steering sharpness
        const slipTarget = -car.steer * car.speed * 0.24;
        car.latSpeed = THREE.MathUtils.lerp(car.latSpeed, slipTarget, Math.min(1, dt * 4.5));
      } else {
        car.latSpeed *= Math.max(0, 1 - dt * 6);
      }
      isDrifting = Math.abs(car.latSpeed) > 1.35 || (Math.abs(steerIn) > 0 && Math.abs(car.speed) > 13);

      // Move forward + sideways slip vector
      const fwdX = Math.sin(car.yaw), fwdZ = Math.cos(car.yaw);
      const sideX = Math.cos(car.yaw), sideZ = -Math.sin(car.yaw);
      car.x += (fwdX * car.speed + sideX * car.latSpeed) * dt;
      car.z += (fwdZ * car.speed + sideZ * car.latSpeed) * dt;
      car.x = THREE.MathUtils.clamp(car.x, -130, 130);
      car.z = Math.max(-20, car.z);

      if (gasIn && canDrive) {
        const diffBurn = difficulty === "HARD" ? 0.95 : (difficulty === "EASY" ? 0.48 : 0.68);
        car.fuel = Math.max(0, car.fuel - diffBurn * dt);
      }

      // Compute acceleration squat / brake nose-dive pitch impulse
      const accelNow = (car.speed - prevSpeed) / Math.max(0.008, dt);
      car.accelPitch = THREE.MathUtils.lerp(car.accelPitch, THREE.MathUtils.clamp(-accelNow * 0.0038, -0.09, 0.09), Math.min(1, dt * 7));

      // Compute active gear label
      if (car.speed < -0.5) gearLabel = "R";
      else if (Math.abs(car.speed) < 0.5) gearLabel = "P";
      else gearLabel = "D" + Math.min(5, Math.floor(Math.abs(car.speed) / 7.2) + 1);

      player.x = car.x;
      player.z = car.z;
      player.yaw = car.yaw;
      carObj.tailMat.emissiveIntensity = brakeIn ? 3.2 : 0.55;
      if (carObj.reverseMat) carObj.reverseMat.emissiveIntensity = car.speed < -0.5 ? 2.6 : 0.05;
    } else if (!player.inCar) {
      // On-foot GTA-style realistic character movement & 10-state animations
      const move = gasIn - brakeIn;
      player.running = sprintIn && Math.abs(move) > 0 && !player.crouching;
      const moveSpeed = player.crouching ? 4.8 : (player.running ? 13.5 : 8.2);
      player.yaw += steerIn * dt * 2.55;
      player.x += Math.sin(player.yaw) * move * moveSpeed * dt;
      player.z += Math.cos(player.yaw) * move * moveSpeed * dt;
      const gy = getTerrainHeight(player.x, player.z);
      player.vy -= 22 * dt;
      player.y += player.vy * dt;
      if (player.y <= gy) {
        player.y = gy;
        player.vy = 0;
        player.grounded = true;
      }
      playerObj.group.position.set(player.x, player.y, player.z);
      playerObj.group.rotation.y = player.yaw;

      // Determine exact animation state
      if (player.health <= 0) player.animState = "death";
      else if (player.hitTimer > 0) player.animState = "hit";
      else if (player.reloadTimer > 0) player.animState = "reload";
      else if (player.shootTimer > 0 || input.fire || keys["KeyJ"]) player.animState = "shoot";
      else if (!player.grounded) player.animState = "jump";
      else if (player.crouching) player.animState = "crouch";
      else if (Math.abs(move) > 0 && player.running) player.animState = "run";
      else if (Math.abs(move) > 0) player.animState = "walk";
      else player.animState = "idle";

      window.DesertModels.animateSurvivor(playerObj, player.animState, animClock, dt, player.speaking);
      if (player.grounded && Math.abs(move) > 0 && !player.crouching) {
        window.DesertAudio.playFootstep(player.running);
      }
      if (playerObj.ringMat) playerObj.ringMat.opacity = player.speaking ? 0.85 : 0;
    } else {
      // Passenger in car
      player.x = car.x;
      player.z = car.z;
      player.yaw = car.yaw;
      car.speed *= Math.max(0, 1 - 1.2 * dt);
      car.latSpeed *= Math.max(0, 1 - 4 * dt);
      car.accelPitch = THREE.MathUtils.lerp(car.accelPitch, 0, dt * 6);
    }

    // Terrain alignment & realistic spring-damper suspension bounce!
    const hC = getTerrainHeight(car.x, car.z);
    const hF = getTerrainHeight(car.x + Math.sin(car.yaw) * 2.2, car.z + Math.cos(car.yaw) * 2.2);
    const hR = getTerrainHeight(car.x + Math.cos(car.yaw) * 1.4, car.z - Math.sin(car.yaw) * 1.4);
    const targetSusp = hC - car.y;
    car.suspVel += (targetSusp * 48 - car.suspVel * 6.5) * dt;
    car.y += car.suspVel * dt;
    if (car.y < hC - 0.16) { car.y = hC - 0.16; car.suspVel = Math.max(0, car.suspVel * -0.2); }
    car.pitch = THREE.MathUtils.lerp(car.pitch, Math.atan2(hC - hF, 2.2) + car.accelPitch, Math.min(1, dt * 9));
    car.roll = THREE.MathUtils.lerp(car.roll, Math.atan2(hR - hC, 1.4) + car.steer * Math.abs(car.speed) * 0.011 + car.latSpeed * 0.012, Math.min(1, dt * 8));

    const speedVib = Math.abs(car.speed) > 2 ? Math.sin(performance.now() * 0.048) * Math.min(0.042, Math.abs(car.speed) * 0.0014) : 0;
    carObj.group.position.set(car.x, car.y + speedVib, car.z);
    carObj.group.rotation.set(car.pitch, car.yaw, car.roll, "YXZ");

    // Turn signals blinking (auto-hazard when car health < 30%)
    const hazard = car.health < 30 && car.health > 0;
    const activeL = car.signalLeft || hazard;
    const activeR = car.signalRight || hazard;
    if (activeL || activeR) {
      if (now - lastBlinkTime > 0.48) {
        lastBlinkTime = now;
        car.blinkOn = !car.blinkOn;
        if (player.inCar) window.DesertAudio.playSignalTick(car.blinkOn);
      }
    } else {
      car.blinkOn = false;
    }
    if (carObj.signalLeftMat) carObj.signalLeftMat.emissiveIntensity = (activeL && car.blinkOn) ? 3.2 : 0.0;
    if (carObj.signalRightMat) carObj.signalRightMat.emissiveIntensity = (activeR && car.blinkOn) ? 3.2 : 0.0;

    // Spin & steer wheels + rotate interior steering wheel
    carObj.wheels.forEach((w) => { w.rotation.x += car.speed * dt * 1.48; });
    carObj.wheelPivots.forEach((p) => { if (p.front) p.pivot.rotation.y = car.steer; });
    if (carObj.steeringWheel) carObj.steeringWheel.rotation.z = -car.steer * 3.8;

    // Update live interior dashboard gauges & rearview mirror tint (~10Hz)
    if (carObj.updateDashboard && now - lastDashUpdate > 0.1) {
      lastDashUpdate = now;
      carObj.updateDashboard(
        Math.abs(car.speed) * 3.8, car.fuel, car.health, car.headlightsOn, nightFactor,
        gearLabel, activeL && car.blinkOn, activeR && car.blinkOn
      );
    }

    // Dual rear-wheel dust plumes & fading tire tracks
    if (Math.abs(car.speed) > 3.2 && now - lastTrackTime > (isDrifting ? 0.06 : 0.09)) {
      lastTrackTime = now;
      spawnTireTrack(car.x, hC, car.z, car.yaw);
      const fwdX = Math.sin(car.yaw), fwdZ = Math.cos(car.yaw);
      const sideX = Math.cos(car.yaw), sideZ = -Math.sin(car.yaw);
      [-1.08, 1.08].forEach((sideOffset) => {
        const wx = car.x - fwdX * 1.7 + sideX * sideOffset;
        const wz = car.z - fwdZ * 1.7 + sideZ * sideOffset;
        spawnDust(wx, hC, wz, (isDrifting ? 2.4 : 1.55) + Math.abs(car.speed) * 0.065);
      });
    }

    // Subtle tailpipe exhaust puffs when accelerating
    if (sandQuality !== "low" && gasIn && player.inCar && now - lastExhaustTime > 0.16) {
      lastExhaustTime = now;
      const fwdX = Math.sin(car.yaw), fwdZ = Math.cos(car.yaw);
      const sideX = Math.cos(car.yaw), sideZ = -Math.sin(car.yaw);
      spawnDust(car.x - fwdX * 2.75 - sideX * 0.76, hC + 0.3, car.z - fwdZ * 2.75 - sideZ * 0.76, 0.7);
    }

    // Subtle high-speed desert shake
    if (player.inCar && Math.abs(car.speed) > 22 && sandQuality === "high") {
      screenShake = Math.max(screenShake, (Math.abs(car.speed) - 22) * 0.0022);
    }

    distanceTraveled = Math.max(distanceTraveled, Math.max(0, car.z));
    window.DesertAudio.updateVehicle(car.speed, player.inCar, isDrifting, !!gasIn);

    // Fire input
    if (input.fire || keys["KeyJ"]) fireWeapon();
  }

  function updateWorldInteractions(dt) {
    // Fuel stations prompt & refuel
    let promptText = "";
    stations.forEach((s) => {
      if (s.cooldown > 0) s.cooldown -= dt;
      const d = Math.hypot(car.x - s.x, car.z - s.z);
      if (d < 13 && s.cooldown <= 0) {
        promptText = window.t("prompt_refuel");
        if (keys["KeyR"]) refuelAndRepair(s);
      }
    });

    // Supply crate pickups
    pickups.forEach((p) => {
      if (p.collected) return;
      p.mesh.rotation.y += dt * 1.8;
      p.mesh.position.y = getTerrainHeight(p.x, p.z) + 1.15 + Math.sin(performance.now() * 0.004 + p.z) * 0.25;
      const d = Math.hypot((player.inCar ? car.x : player.x) - p.x, (player.inCar ? car.z : player.z) - p.z);
      if (d < 4.5) {
        p.collected = true;
        p.mesh.visible = false;
        window.DesertAudio.playChime(520);
        if (p.kind === "ammo") {
          player.ammo[1] += 8;
          player.ammo[2] += 36;
          player.ammo[3] += 2;
          player.ammo[4] += 5;
          showToast(window.t("pickup_ammo") + "Ammo!");
          updateWeaponBar();
        } else if (p.kind === "hp") {
          player.health = Math.min(100, player.health + 30);
          showToast(window.t("pickup_hp") + "30");
        } else {
          player.shield = Math.min(100, player.shield + 45);
          showToast(window.t("pickup_shield") + "45");
        }
      } else if (d < 15 && !promptText) {
        promptText = window.t("prompt_crate");
      }
    });

    if (!promptText && car.fuel < 22) promptText = window.t("prompt_low_fuel");
    const pEl = document.getElementById("hudPrompt");
    if (pEl) {
      if (promptText) {
        pEl.textContent = promptText;
        pEl.classList.remove("hidden");
      } else {
        pEl.classList.add("hidden");
      }
    }

    // Zombies spawn during night (and light patrol near dusk)
    if (nightFactor > 0.28 && isHost) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const baseInt = difficulty === "HARD" ? 2.1 : (difficulty === "EASY" ? 4.4 : 3.1);
        spawnTimer = baseInt;
        spawnZombie();
      }
    }

    // Update zombies AI & attack
    zombies.forEach((z) => {
      const tx = player.inCar ? car.x : player.x;
      const tz = player.inCar ? car.z : player.z;
      const dx = tx - z.x;
      const dz = tz - z.z;
      const d = Math.hypot(dx, dz) || 1;
      z.x += (dx / d) * z.speed * dt;
      z.z += (dz / d) * z.speed * dt;
      const y = getTerrainHeight(z.x, z.z);
      z.obj.group.position.set(z.x, y, z.z);
      z.obj.group.rotation.y = Math.atan2(dx, dz);
      const sw = Math.sin(performance.now() * 0.01 + z.phase) * 0.55;
      z.obj.legL.rotation.x = sw;
      z.obj.legR.rotation.x = -sw;

      // Ram zombie with fast car!
      if (player.inCar && d < 3.4 && Math.abs(car.speed) > 9) {
        damageZombie(z, 200);
        spawnBurst(z.x, y + 1.0, z.z, 0x78716c, sandQuality === "high" ? 10 : 6);
        window.DesertAudio.playImpact(Math.min(1, Math.abs(car.speed) / 28));
        car.health = Math.max(0, car.health - (z.type === 2 ? 7 : 2.5));
        screenShake = 0.24;
      } else if (d < 3.2) {
        const dmg = (z.type === 2 ? 12 : 6) * dt;
        if (player.inCar) {
          car.health = Math.max(0, car.health - dmg);
        } else {
          applyPlayerDamage(dmg);
        }
        flashHit();
      }
    });

    // Optional AI companions in Single Player only (shoot nearby zombies automatically!)
    companions.forEach((c) => {
      c.fireTimer -= dt;
      if (c.fireTimer <= 0 && zombies.length > 0) {
        c.fireTimer = 1.15;
        let best = null, bd = 42;
        zombies.forEach((z) => {
          const d = Math.hypot(z.x - car.x, z.z - car.z);
          if (d < bd) { bd = d; best = z; }
        });
        if (best) {
          const o = new THREE.Vector3(car.x, car.y + 1.9, car.z);
          const e = new THREE.Vector3(best.x, getTerrainHeight(best.x, best.z) + 1.2, best.z);
          spawnTracer(o, e, 0x93c5fd);
          damageZombie(best, 22);
        }
      }
    });

    // Smooth remote player avatars (Online Multiplayer)
    remotePlayers.forEach((entry, uid) => {
      const rp = entry.data;
      const inCar = rp.seatIndex >= 0;
      entry.obj.group.visible = !inCar && rp.alive;
      if (!inCar) {
        const prevX = entry.obj.group.position.x;
        const prevZ = entry.obj.group.position.z;
        entry.obj.group.position.lerp(new THREE.Vector3(rp.x, getTerrainHeight(rp.x, rp.z), rp.z), 0.2);
        entry.obj.group.rotation.y = rp.yaw || 0;
        entry.obj.ringMat.opacity = rp.speaking ? 0.9 : 0;
        const moved = Math.hypot(entry.obj.group.position.x - prevX, entry.obj.group.position.z - prevZ);
        const rpState = !rp.alive ? "death" : (moved > 0.08 ? "run" : (moved > 0.015 ? "walk" : "idle"));
        window.DesertModels.animateSurvivor(entry.obj, rpState, animClock, dt, !!rp.speaking);
      }
    });

    // Update particles & fading tracks
    dustParticles = dustParticles.filter((p) => {
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.addScalar(dt * 2.1);
      p.mat.opacity = Math.max(0, p.life * 0.45);
      if (p.life <= 0) { scene.remove(p.mesh); return false; }
      return true;
    });
    tireTracks = tireTracks.filter((t) => {
      t.life -= dt * 0.14;
      t.mat.opacity = Math.max(0, t.life * 0.42);
      if (t.life <= 0) { scene.remove(t.mesh); return false; }
      return true;
    });
    tracers = tracers.filter((t) => {
      t.life -= dt;
      t.mat.opacity = Math.max(0, t.life * 7);
      if (t.life <= 0) { scene.remove(t.mesh); return false; }
      return true;
    });
    hitParticles = hitParticles.filter((h) => {
      h.life -= dt;
      h.vy -= 18 * dt;
      h.mesh.position.x += h.vx * dt;
      h.mesh.position.y += h.vy * dt;
      h.mesh.position.z += h.vz * dt;
      h.mesh.material.opacity = Math.max(0, h.life * 1.4);
      if (h.life <= 0) { scene.remove(h.mesh); return false; }
      return true;
    });

    // Keep wind sand drifting around player
    if (windParticles[0]) {
      windParticles[0].position.set(car.x + Math.sin(performance.now() * 0.0008) * 14, 0, car.z);
    }

    // Win / Lose checks
    if (!gameEnded) {
      if (distanceTraveled >= targetDistance) {
        finishMatch(true, window.t("prompt_win"));
      } else if (car.health <= 0) {
        finishMatch(false, window.t("prompt_lose_car"));
      } else if (player.health <= 0) {
        finishMatch(false, window.t("prompt_lose_hp"));
      }
    }
  }

  function applyPlayerDamage(dmg) {
    if (player.shield > 0) {
      const absorbed = Math.min(player.shield, dmg);
      player.shield -= absorbed;
      dmg -= absorbed;
    }
    player.health = Math.max(0, player.health - dmg);
    if (dmg > 0.15) player.hitTimer = 0.28;
  }

  function flashHit() {
    const f = document.getElementById("hitFlash");
    if (!f) return;
    f.classList.add("active");
    clearTimeout(f._t);
    f._t = setTimeout(() => f.classList.remove("active"), 130);
  }

  function refuelAndRepair(station) {
    if (station) station.cooldown = 18;
    car.fuel = 100;
    car.health = 100;
    player.health = Math.min(100, player.health + 25);
    window.DesertAudio.playChime(660);
    showToast(window.t("repaired"));
    if (mode === "multi" && hasBridge()) {
      try {
        window.DesertBridge.sendGameEvent(JSON.stringify({
          eventType: "CAR_REFUEL",
          targetId: "car",
          value: 100,
          x: car.x,
          z: car.z
        }));
      } catch (_) {}
    }
  }

  function wrapAngle(a) {
    return Math.atan2(Math.sin(a), Math.cos(a));
  }

  function applyCameraModeUI(announce) {
    const btn = document.getElementById("btnCamera");
    const icon = document.getElementById("camIcon");
    const badge = document.getElementById("camBadge");
    const isFP = cameraMode === 1;
    if (btn) {
      btn.classList.toggle("active", isFP);
      btn.title = window.t("cam_toggle") + " — " + window.t(isFP ? "cam_first" : "cam_third");
    }
    if (icon) icon.textContent = isFP ? "🚘" : "🎥";
    if (badge) badge.textContent = isFP ? "1P" : "3P";
    if (announce) {
      showToast(window.t(isFP ? "cam_first" : "cam_third"), 1800);
      if (isFP && !hasUsedFreeLook) showFreeLookHint();
    }
  }

  function showFreeLookHint() {
    const hint = document.getElementById("freeLookHint");
    if (!hint) return;
    hint.classList.remove("hidden");
    clearTimeout(hint._t);
    hint._t = setTimeout(() => { hint.classList.add("hidden"); }, 4200);
  }

  function toggleCameraMode() {
    cameraMode = cameraMode === 0 ? 1 : 0;
    // Gently straighten pitch when toggling into the cockpit so windshield is centered
    if (cameraMode === 1) {
      freePitch = THREE.MathUtils.clamp(freePitch, -0.35, 0.35);
    }
    applyCameraModeUI(true);
  }

  function recenterCamera() {
    freeYaw = 0;
    freePitch = 0;
    const rb = document.getElementById("btnRecenterCam");
    if (rb) rb.classList.add("hidden");
  }

  function updateCamera(dt) {
    const nowSec = performance.now() / 1000;
    const targetBlend = cameraMode === 1 ? 1 : 0;
    fpBlend = THREE.MathUtils.lerp(fpBlend, targetBlend, Math.min(1, dt * 6.5));
    if (Math.abs(fpBlend - targetBlend) < 0.002) fpBlend = targetBlend;

    // Gentle auto-recenter only while actively driving forward in First-Person and not dragging
    if (
      cameraMode === 1 &&
      player.inCar &&
      player.seat === 0 &&
      Math.abs(car.speed) > 5 &&
      !isDraggingLook &&
      document.pointerLockElement !== document.getElementById("gameCanvas") &&
      nowSec - lastLookInputTime > 2.8
    ) {
      freeYaw = THREE.MathUtils.lerp(freeYaw, 0, Math.min(1, dt * 2.2));
      freePitch = THREE.MathUtils.lerp(freePitch, 0, Math.min(1, dt * 2.2));
      if (Math.abs(freeYaw) < 0.005) freeYaw = 0;
      if (Math.abs(freePitch) < 0.005) freePitch = 0;
    }

    // Clamp pitch strictly to -60° .. +60° and wrap yaw cleanly 360°
    freeYaw = wrapAngle(freeYaw);
    freePitch = THREE.MathUtils.clamp(freePitch, -MAX_PITCH, MAX_PITCH);

    // Show/hide recenter button & crosshair dot
    const rb = document.getElementById("btnRecenterCam");
    if (rb) rb.classList.toggle("hidden", Math.abs(freeYaw) < 0.14 && Math.abs(freePitch) < 0.14);
    const showFpCrosshair = fpBlend > 0.6;
    if (showFpCrosshair !== lastFpBodyState) {
      lastFpBodyState = showFpCrosshair;
      document.body.classList.toggle("fp-mode", showFpCrosshair);
    }

    // Hide active seat headrest when inside cockpit so looking 180° backward is unobstructed
    if (carObj && carObj.seatHeadrests) {
      carObj.seatHeadrests.forEach((hr, idx) => {
        hr.visible = !(player.inCar && fpBlend > 0.55 && idx === player.seat);
      });
    }
    // Hide own avatar head/body when in First-Person on foot
    if (playerObj) {
      playerObj.group.visible = !player.inCar && fpBlend < 0.6;
    }

    // === 1. Compute Third-Person Orbit Pose (360° Yaw, -60°..+60° Pitch) ===
    if (player.inCar) {
      _tpTarget.set(car.x, car.y + 1.85, car.z);
    } else {
      _tpTarget.set(player.x, player.y + 1.55, player.z);
    }
    const baseYaw = player.inCar ? car.yaw : player.yaw;
    const orbitYaw = baseYaw + freeYaw;
    const orbitDist = player.inCar ? 10.8 : 7.2;
    const orbitElev = THREE.MathUtils.clamp(0.32 - freePitch * 0.72, -0.10, 1.05);
    const hDist = orbitDist * Math.cos(orbitElev);
    _tpPos.set(
      _tpTarget.x - Math.sin(orbitYaw) * hDist,
      _tpTarget.y + orbitDist * Math.sin(orbitElev),
      _tpTarget.z - Math.cos(orbitYaw) * hDist
    );
    const tpGround = getTerrainHeight(_tpPos.x, _tpPos.z) + 0.9;
    if (_tpPos.y < tpGround) _tpPos.y = tpGround;

    _tpLook.set(
      _tpTarget.x + Math.sin(orbitYaw) * 2.4,
      _tpTarget.y + 0.45 + Math.sin(freePitch) * 3.6,
      _tpTarget.z + Math.cos(orbitYaw) * 2.4
    );
    _lookMat.lookAt(_tpPos, _tpLook, _camUp);
    _tpQuat.setFromRotationMatrix(_lookMat);

    // === 2. Compute First-Person Interior / Head Pose ===
    if (player.inCar && carObj && carObj.seatEyePositions) {
      const seatEye = carObj.seatEyePositions[player.seat] || carObj.seatEyePositions[0];
      _fpPos.copy(seatEye);
      // Subtle road feel vibration while driving
      if (Math.abs(car.speed) > 1.5) {
        const vibY = Math.sin(performance.now() * 0.045) * Math.min(0.014, Math.abs(car.speed) * 0.0005);
        _fpPos.y += vibY;
      }
      carObj.group.localToWorld(_fpPos);
      // Car world orientation × local head yaw/pitch (camera looks down -Z, so +PI aligns with car +Z forward)
      _headEuler.set(freePitch, Math.PI + freeYaw, 0, "YXZ");
      _headQuat.setFromEuler(_headEuler);
      _fpQuat.copy(carObj.group.quaternion).multiply(_headQuat);
    } else {
      _fpPos.set(player.x, player.y + 1.66, player.z);
      _headEuler.set(freePitch, Math.PI + player.yaw + freeYaw, 0, "YXZ");
      _fpQuat.setFromEuler(_headEuler);
    }

    // === 3. Smoothly Blend 3P <-> 1P, Walk <-> Drive & Speed FOV Kick ===
    _aimDummy.lerpVectors(_tpPos, _fpPos, fpBlend);
    if (entryCamBlend < 1) {
      entryCamBlend = Math.min(1, entryCamBlend + dt * 2.8);
      camera.position.lerp(_aimDummy, entryCamBlend);
    } else {
      camera.position.copy(_aimDummy);
    }
    camera.quaternion.copy(_tpQuat).slerp(_fpQuat, fpBlend);

    // Widen FOV slightly in First-Person + subtle speed kick during fast desert driving
    const speedKick = player.inCar ? Math.min(6, Math.abs(car.speed) * 0.16) : (player.running ? 2.5 : 0);
    const desiredFov = THREE.MathUtils.lerp(62, 72, fpBlend) + speedKick;
    if (Math.abs(camera.fov - desiredFov) > 0.08) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, Math.min(1, dt * 8));
      camera.updateProjectionMatrix();
    }

    if (screenShake > 0) {
      const shakeAmt = fpBlend > 0.5 ? screenShake * 0.35 : screenShake;
      camera.position.x += (Math.random() - 0.5) * shakeAmt;
      camera.position.y += (Math.random() - 0.5) * shakeAmt;
      screenShake = Math.max(0, screenShake - dt * 1.4);
    }
  }

  function updateHUD() {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setW = (id, pct) => { const el = document.getElementById(id); if (el) el.style.width = THREE.MathUtils.clamp(pct, 0, 100) + "%"; };

    set("hudDist", Math.floor(distanceTraveled));
    set("hudTargetDist", targetDistance);
    setW("hudDistBar", (distanceTraveled / targetDistance) * 100);
    set("hudKills", player.kills);
    set("hudScore", player.score);
    set("hudSpeed", Math.round(Math.abs(car.speed) * 3.8));
    set("txtPlayerHp", Math.round(player.health));
    setW("barPlayerHp", player.health);
    set("txtShield", Math.round(player.shield));
    setW("barShield", player.shield);
    set("txtCarHp", Math.round(car.health));
    setW("barCarHp", car.health);
    set("txtFuel", Math.round(car.fuel));
    setW("barFuel", car.fuel);
    set("lblSeat", String(player.seat + 1));
    set("lblEnterExit", player.inCar ? window.t("exit_car") : window.t("enter_car"));
    const crBtn = document.getElementById("btnCrouchReload");
    if (crBtn) crBtn.classList.toggle("hidden", player.inCar);
    const sigL = document.getElementById("btnSigL");
    const sigR = document.getElementById("btnSigR");
    if (sigL) { sigL.classList.toggle("hidden", !player.inCar); sigL.classList.toggle("active", car.signalLeft); }
    if (sigR) { sigR.classList.toggle("hidden", !player.inCar); sigR.classList.toggle("active", car.signalRight); }
  }

  function updateWeaponBar() {
    document.querySelectorAll(".weapon-slot").forEach((el) => {
      const id = Number(el.getAttribute("data-weapon"));
      el.classList.toggle("active", id === player.weaponId);
    });
    for (let i = 1; i <= 4; i++) {
      const a = document.getElementById("ammo" + i);
      if (a) a.textContent = player.ammo[i];
    }
    const wn = document.getElementById("hudWeaponName");
    if (wn) wn.textContent = window.t((WEAPONS[player.weaponId] || WEAPONS[0]).key);
  }

  function saveProgress() {
    if (mode !== "single") return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        distanceKm: targetDistance / 1000,
        difficulty,
        worldSeed,
        car,
        player,
        distanceTraveled,
        timeOfDay,
        companionsCount,
        sandQuality
      }));
      const bestKey = `${mode}_${targetDistance}_${difficulty}`;
      const bests = JSON.parse(localStorage.getItem(BEST_KEY) || "{}");
      if (player.score > (bests[bestKey] || 0)) {
        bests[bestKey] = player.score;
        localStorage.setItem(BEST_KEY, JSON.stringify(bests));
      }
    } catch (_) {}
  }

  function getBestScore() {
    try {
      const bestKey = `${mode}_${targetDistance}_${difficulty}`;
      const bests = JSON.parse(localStorage.getItem(BEST_KEY) || "{}");
      return bests[bestKey] || player.score;
    } catch (_) { return player.score; }
  }

  function finishMatch(won, message) {
    gameEnded = true;
    running = false;
    saveProgress();
    document.getElementById("endTitle").textContent = won ? "🎉 " + window.t("prompt_win") : "⚠ " + message;
    document.getElementById("endSubtitle").textContent = message;
    document.getElementById("endDist").textContent = Math.floor(distanceTraveled) + " م";
    document.getElementById("endKills").textContent = String(player.kills);
    document.getElementById("endScore").textContent = String(player.score);
    document.getElementById("endBest").textContent = String(Math.max(player.score, getBestScore()));
    document.getElementById("endModal").classList.remove("hidden");

    if (hasBridge()) {
      try {
        window.DesertBridge.onMatchEnded(JSON.stringify({
          won, distance: Math.floor(distanceTraveled), kills: player.kills, score: player.score, mode
        }));
      } catch (_) {}
    }
  }

  function syncToBridge(now) {
    if (mode !== "multi" || !hasBridge()) return;
    if (now - lastSyncTime < 0.18) return;
    lastSyncTime = now;
    try {
      window.DesertBridge.syncState(JSON.stringify({
        isHost,
        carX: car.x, carY: car.y, carZ: car.z, carYaw: car.yaw,
        carSpeed: car.speed, carHealth: car.health, carFuel: car.fuel,
        distanceTraveled, nightFactor, headlightsOn: car.headlightsOn,
        seatIndex: player.inCar ? player.seat : -1,
        x: player.x, y: player.y, z: player.z, yaw: player.yaw,
        health: player.health, weaponId: player.weaponId,
        shooting: input.fire, speaking: player.speaking,
        muted: window.DesertVoice.isMuted(), alive: player.alive, kills: player.kills
      }));
    } catch (_) {}
  }

  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, frameClock.getDelta());
    if (!renderer || !scene) return;
    if (running && !paused && !gameEnded) {
      updateTerrainVertices(car.x, car.z);
      updateSkyAndLighting(dt);
      updateVehicleAndPlayer(dt);
      updateWorldInteractions(dt);
      updateCamera(dt);
      updateHUD();
      const now = performance.now() / 1000;
      syncToBridge(now);
      if (now - lastSaveTime > 4) {
        lastSaveTime = now;
        saveProgress();
      }
    }
    renderer.render(scene, camera);
  }

  function startMatch(cfg) {
    cfg = cfg || {};
    mode = cfg.mode || "single";
    roomCode = cfg.roomCode || "";
    selfUid = cfg.selfUid || "local_player";
    selfName = cfg.selfName || "Survivor";
    isHost = cfg.isHost !== false;
    worldSeed = cfg.worldSeed || Math.floor(Math.random() * 900000 + 1000);
    targetDistance = (cfg.distanceKm || 5) * 1000;
    difficulty = cfg.difficulty || "MEDIUM";
    sandQuality = cfg.sandQuality || sandQuality;
    controlMode = cfg.controlMode || controlMode;
    themeMode = cfg.themeMode || themeMode;
    companionsCount = (mode === "single") ? (cfg.companions != null ? cfg.companions : 3) : 0;

    if (cfg.language) window.applyLanguage(cfg.language);
    document.body.classList.toggle("theme-light", themeMode === "light");
    document.body.classList.toggle("theme-dark", themeMode !== "light");
    document.body.classList.toggle("controls-keyboard", controlMode === "keyboard");

    // Reset state (or load saved resume state)
    if (cfg.resume && mode === "single") {
      try {
        const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
        if (s) {
          worldSeed = s.worldSeed || worldSeed;
          targetDistance = (s.distanceKm || 5) * 1000;
          difficulty = s.difficulty || difficulty;
          Object.assign(car, s.car || {});
          Object.assign(player, s.player || {});
          distanceTraveled = s.distanceTraveled || 0;
          timeOfDay = s.timeOfDay || 0.72;
        }
      } catch (_) {}
    } else {
      Object.assign(car, { x: 0, y: 0, z: 0, yaw: 0, speed: 0, latSpeed: 0, steer: 0, suspY: 0, suspVel: 0, accelPitch: 0, health: 100, fuel: 100, headlightsOn: false, pitch: 0, roll: 0, signalLeft: false, signalRight: false, blinkOn: false });
      Object.assign(player, { inCar: true, seat: 0, x: 0, y: 0, z: 0, yaw: 0, vy: 0, health: 100, shield: 0, weaponId: 0, kills: 0, score: 0, ammo: [999, 16, 90, 6, 12], lastShot: 0, speaking: false, alive: true, grounded: true, crouching: false, running: false, reloadTimer: 0, hitTimer: 0, shootTimer: 0, animState: "idle" });
      distanceTraveled = 0;
      timeOfDay = 0.72;
    }

    if (!renderer) {
      if (!initThree()) return;
    } else {
      renderer.shadowMap.enabled = sandQuality !== "low";
      scene.environment = sandQuality === "high" ? carEnvTex : null;
      rockTexObj = window.DesertTextures.makeRockTexture(sandQuality);
      rebuildTerrainMaterial();
      rebuildDynamicModels();
    }
    const selPause = document.getElementById("selSandQuality");
    if (selPause) selPause.value = sandQuality;
    const selWeb = document.getElementById("webQuality");
    if (selWeb) selWeb.value = sandQuality;

    populateWorld();
    playerObj.group.visible = !player.inCar;
    freeYaw = 0;
    freePitch = 0;
    fpBlend = cameraMode === 1 ? 1 : 0;
    applyCameraModeUI(false);
    updateWeaponBar();
    updateHUD();

    document.getElementById("loadingOverlay").classList.add("hidden");
    document.getElementById("webMenu").classList.add("hidden");
    document.getElementById("endModal").classList.add("hidden");
    document.getElementById("pauseModal").classList.add("hidden");
    document.getElementById("hud").classList.remove("hidden");
    document.getElementById("voicePanel").classList.toggle("hidden", mode !== "multi");
    document.getElementById("hudConnBadge").classList.toggle("hidden", mode !== "multi");

    running = true;
    paused = false;
    gameEnded = false;
    frameClock.getDelta();
    window.DesertAudio.ensureContext();
    if (!hasUsedFreeLook) showFreeLookHint();
  }

  function bindControls() {
    const hold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => { e.preventDefault(); input[key] = true; el.classList.add("pressed"); window.DesertAudio.ensureContext(); };
      const up = () => { input[key] = false; el.classList.remove("pressed"); };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointerleave", up);
      el.addEventListener("pointercancel", up);
    };
    hold("btnLeft", "left");
    hold("btnRight", "right");
    hold("btnGas", "gas");
    hold("btnBrake", "brake");
    hold("btnFire", "fire");

    document.getElementById("btnEnterExit").addEventListener("click", () => {
      player.inCar = !player.inCar;
      entryCamBlend = 0.08; // smooth camera transition between walking & driving
      player.crouching = false;
      if (!player.inCar) {
        player.x = car.x - Math.cos(car.yaw) * 2.6;
        player.z = car.z + Math.sin(car.yaw) * 2.6;
        player.y = getTerrainHeight(player.x, player.z);
        player.yaw = car.yaw;
      }
      playerObj.group.visible = !player.inCar;
      updateHUD();
    });
    const btnSigL = document.getElementById("btnSigL");
    const btnSigR = document.getElementById("btnSigR");
    if (btnSigL) btnSigL.addEventListener("click", () => { car.signalLeft = !car.signalLeft; if (car.signalLeft) car.signalRight = false; updateHUD(); });
    if (btnSigR) btnSigR.addEventListener("click", () => { car.signalRight = !car.signalRight; if (car.signalRight) car.signalLeft = false; updateHUD(); });
    const btnCrouchReload = document.getElementById("btnCrouchReload");
    if (btnCrouchReload) btnCrouchReload.addEventListener("click", () => {
      if (!player.inCar) {
        player.crouching = !player.crouching;
        btnCrouchReload.textContent = player.crouching ? "🧍" : "🧎";
      }
    });

    document.getElementById("btnSeats").addEventListener("click", () => {
      document.getElementById("seatModal").classList.remove("hidden");
    });
    document.getElementById("btnCloseSeat").addEventListener("click", () => {
      document.getElementById("seatModal").classList.add("hidden");
    });
    document.querySelectorAll(".seat-btn").forEach((b) => {
      b.addEventListener("click", () => {
        player.seat = Number(b.getAttribute("data-seat"));
        player.inCar = true;
        playerObj.group.visible = false;
        document.getElementById("seatModal").classList.add("hidden");
        updateHUD();
      });
    });

    document.getElementById("btnJumpRepair").addEventListener("click", () => {
      const near = stations.find((s) => Math.hypot(car.x - s.x, car.z - s.z) < 15 && s.cooldown <= 0);
      if (near) {
        refuelAndRepair(near);
      } else if (!player.inCar && player.grounded) {
        player.vy = 10.5;
        player.grounded = false;
      } else if (car.fuel < 15) {
        showToast(window.t("prompt_low_fuel"));
      }
    });

    document.querySelectorAll(".weapon-slot").forEach((el) => {
      el.addEventListener("click", () => {
        player.weaponId = Number(el.getAttribute("data-weapon"));
        updateWeaponBar();
      });
    });

    document.getElementById("btnHeadlights").addEventListener("click", (e) => {
      car.headlightsOn = !car.headlightsOn;
      e.currentTarget.classList.toggle("active", car.headlightsOn);
    });
    document.getElementById("btnCamera").addEventListener("click", toggleCameraMode);
    const btnRecenter = document.getElementById("btnRecenterCam");
    if (btnRecenter) btnRecenter.addEventListener("click", recenterCamera);

    // === Free-Look Camera Controls (Touch Drag on Mobile + Mouse Drag / Optional Pointer Lock on PC) ===
    const canvas = document.getElementById("gameCanvas");
    const LOOK_SENS = 0.0052;
    const hideFreeLookHint = () => {
      hasUsedFreeLook = true;
      const hint = document.getElementById("freeLookHint");
      if (hint) hint.classList.add("hidden");
    };
    const applyLookDelta = (dx, dy) => {
      freeYaw = wrapAngle(freeYaw - dx * LOOK_SENS);
      freePitch = THREE.MathUtils.clamp(freePitch - dy * LOOK_SENS, -MAX_PITCH, MAX_PITCH);
      lastLookInputTime = performance.now() / 1000;
      if (!hasUsedFreeLook) hideFreeLookHint();
    };

    if (canvas) {
      canvas.addEventListener("pointerdown", (e) => {
        if (!running || paused || gameEnded) return;
        // Right-click on desktop toggles optional Pointer Lock free mouse-look
        if (e.button === 2 && canvas.requestPointerLock) {
          try {
            if (document.pointerLockElement === canvas) document.exitPointerLock();
            else canvas.requestPointerLock();
          } catch (_) {}
          return;
        }
        isDraggingLook = true;
        lookPointerId = e.pointerId;
        lastLookX = e.clientX;
        lastLookY = e.clientY;
        lastLookInputTime = performance.now() / 1000;
        canvas.classList.add("dragging");
      });
      canvas.addEventListener("dblclick", () => {
        if (running && !paused) recenterCamera();
      });
      canvas.addEventListener("contextmenu", (e) => { e.preventDefault(); });
    }

    window.addEventListener("pointermove", (e) => {
      if (!running || paused || gameEnded) return;
      if (canvas && document.pointerLockElement === canvas) {
        applyLookDelta(e.movementX || 0, e.movementY || 0);
        return;
      }
      if (!isDraggingLook || e.pointerId !== lookPointerId) return;
      const dx = e.clientX - lastLookX;
      const dy = e.clientY - lastLookY;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      applyLookDelta(dx, dy);
    });

    const endLookDrag = (e) => {
      if (e && lookPointerId !== null && e.pointerId !== lookPointerId) return;
      isDraggingLook = false;
      lookPointerId = null;
      if (canvas) canvas.classList.remove("dragging");
    };
    window.addEventListener("pointerup", endLookDrag);
    window.addEventListener("pointercancel", endLookDrag);
    window.addEventListener("blur", () => {
      isDraggingLook = false;
      lookPointerId = null;
      if (canvas) canvas.classList.remove("dragging");
    });
    document.getElementById("btnAudio").addEventListener("click", (e) => {
      const next = !window.DesertAudio.isMuted();
      window.DesertAudio.setMuted(next);
      e.currentTarget.textContent = next ? "🔇" : "🔊";
    });
    document.getElementById("btnPause").addEventListener("click", () => {
      paused = true;
      if (document.pointerLockElement && document.exitPointerLock) {
        try { document.exitPointerLock(); } catch (_) {}
      }
      document.getElementById("pauseModal").classList.remove("hidden");
    });
    document.getElementById("btnResumeGame").addEventListener("click", () => {
      paused = false;
      document.getElementById("pauseModal").classList.add("hidden");
    });
    document.getElementById("btnRestartGame").addEventListener("click", () => {
      startMatch({ mode, roomCode, selfUid, selfName, isHost, worldSeed, distanceKm: targetDistance / 1000, difficulty, sandQuality, controlMode, themeMode, companions: companionsCount, resume: false });
    });
    document.getElementById("btnPlayAgain").addEventListener("click", () => {
      startMatch({ mode, roomCode, selfUid, selfName, isHost, distanceKm: targetDistance / 1000, difficulty, sandQuality, controlMode, themeMode, companions: companionsCount, resume: false });
    });
    const exitToMenu = () => {
      running = false;
      document.body.classList.remove("fp-mode");
      lastFpBodyState = false;
      if (document.pointerLockElement && document.exitPointerLock) {
        try { document.exitPointerLock(); } catch (_) {}
      }
      window.DesertVoice.cleanup();
      if (hasBridge()) {
        try { window.DesertBridge.exitToMenu(); } catch (_) {}
      } else {
        document.getElementById("hud").classList.add("hidden");
        document.getElementById("pauseModal").classList.add("hidden");
        document.getElementById("endModal").classList.add("hidden");
        document.getElementById("webMenu").classList.remove("hidden");
      }
    };
    document.getElementById("btnExitToMenu").addEventListener("click", exitToMenu);
    document.getElementById("btnEndMenu").addEventListener("click", exitToMenu);

    // Quick settings inside Pause Modal (supports live switching Low / Medium / High Realism!)
    document.getElementById("selSandQuality").addEventListener("change", (e) => {
      applyQualityChange(e.target.value);
    });
    document.getElementById("selControlMode").addEventListener("change", (e) => {
      controlMode = e.target.value;
      document.body.classList.toggle("controls-keyboard", controlMode === "keyboard");
    });
    document.getElementById("selLanguage").addEventListener("change", (e) => {
      window.applyLanguage(e.target.value);
      applyCameraModeUI(false);
      updateWeaponBar();
      updateHUD();
    });

    // Voice chat controls
    document.getElementById("btnMicToggle").addEventListener("click", async (e) => {
      if (!window.DesertVoice.isEnabled()) {
        const ok = await window.DesertVoice.enableMic(
          selfUid,
          (sp) => { player.speaking = sp; },
          (msg) => { document.getElementById("voiceStatus").textContent = msg; }
        );
        e.currentTarget.classList.toggle("active", ok);
      } else {
        const live = window.DesertVoice.toggleMute();
        e.currentTarget.classList.toggle("active", live);
        e.currentTarget.textContent = live ? "🎤 " + window.t("mic") : "🔇 " + window.t("mic_off");
      }
    });
    const ptt = document.getElementById("btnPtt");
    ptt.addEventListener("pointerdown", () => { ptt.classList.add("pressed"); window.DesertVoice.setPushToTalk(true); });
    ptt.addEventListener("pointerup", () => { ptt.classList.remove("pressed"); window.DesertVoice.setPushToTalk(false); });
    ptt.addEventListener("pointerleave", () => { ptt.classList.remove("pressed"); window.DesertVoice.setPushToTalk(false); });

    // Standalone web menu bindings
    document.getElementById("webLang").addEventListener("change", (e) => {
      window.applyLanguage(e.target.value);
      applyCameraModeUI(false);
    });
    document.getElementById("btnWebStart").addEventListener("click", () => {
      const wq = document.getElementById("webQuality");
      startMatch({
        mode: "single",
        language: document.getElementById("webLang").value,
        sandQuality: wq ? wq.value : "medium",
        distanceKm: Number(document.getElementById("webDist").value),
        difficulty: document.getElementById("webDiff").value,
        companions: Number(document.getElementById("webCompanions").value),
        resume: false
      });
    });
    document.getElementById("btnWebResume").addEventListener("click", () => {
      startMatch({ mode: "single", resume: true, language: document.getElementById("webLang").value });
    });

    // Keyboard bindings (PC Chrome/Edge + Android hardware keyboards)
    window.addEventListener("keydown", (e) => {
      keys[e.code] = true;
      if (e.code === "KeyF") document.getElementById("btnEnterExit").click();
      if (e.code === "KeyC") toggleCameraMode();
      if (e.code === "KeyX") recenterCamera();
      if (e.code === "KeyM") {
        const cv = document.getElementById("gameCanvas");
        if (cv && cv.requestPointerLock) {
          try {
            if (document.pointerLockElement === cv) document.exitPointerLock();
            else cv.requestPointerLock();
          } catch (_) {}
        }
      }
      if (e.code === "KeyL") document.getElementById("btnHeadlights").click();
      if (e.code === "KeyZ" && !player.inCar) { player.crouching = !player.crouching; }
      if (e.code === "KeyR" && !player.inCar && player.reloadTimer <= 0) {
        player.reloadTimer = 0.72;
        window.DesertAudio.playReload();
        showToast(window.t("reload"), 900);
      }
      if (e.code === "BracketLeft" || e.code === "KeyG") { car.signalLeft = !car.signalLeft; if (car.signalLeft) car.signalRight = false; updateHUD(); }
      if (e.code === "BracketRight" || e.code === "KeyH") { car.signalRight = !car.signalRight; if (car.signalRight) car.signalLeft = false; updateHUD(); }
      if (e.code === "KeyP" || e.code === "Escape") {
        if (running) {
          paused = !paused;
          if (paused && document.pointerLockElement && document.exitPointerLock) {
            try { document.exitPointerLock(); } catch (_) {}
          }
          document.getElementById("pauseModal").classList.toggle("hidden", !paused);
        }
      }
      if (e.code === "Digit1") { player.seat = 0; player.inCar = true; updateHUD(); }
      if (e.code === "Digit2") { player.seat = 1; player.inCar = true; updateHUD(); }
      if (e.code === "Digit3") { player.seat = 2; player.inCar = true; updateHUD(); }
      if (e.code === "Digit4") { player.seat = 3; player.inCar = true; updateHUD(); }
      if (e.code === "KeyQ") { player.weaponId = (player.weaponId + 4) % 5; updateWeaponBar(); }
      if (e.code === "KeyE") { player.weaponId = (player.weaponId + 1) % 5; updateWeaponBar(); }
      if (e.code === "KeyV") { window.DesertVoice.setPushToTalk(true); }
      if (e.code === "Space" && !player.inCar && player.grounded) { player.vy = 10.5; player.grounded = false; player.crouching = false; }
    });
    window.addEventListener("keyup", (e) => {
      keys[e.code] = false;
      if (e.code === "KeyV") window.DesertVoice.setPushToTalk(false);
    });
  }

  // Public API called by Kotlin WebView shell
  window.DesertGameAPI = {
    start: startMatch,
    setConnectionState(state) {
      const b = document.getElementById("hudConnBadge");
      const t = document.getElementById("hudConnText");
      if (!b || !t) return;
      b.className = "badge conn " + (state === "reconnecting" ? "reconnecting" : (state === "failed" ? "failed" : ""));
      t.textContent = state === "connected" ? window.t("connected") : (state === "reconnecting" ? window.t("reconnecting") : window.t("conn_failed"));
    },
    applyRemoteRoom(r) {
      if (!r || mode !== "multi") return;
      if (!isHost && player.seat !== 0) {
        car.x = THREE.MathUtils.lerp(car.x, r.carX || 0, 0.35);
        car.z = THREE.MathUtils.lerp(car.z, r.carZ || 0, 0.35);
        car.yaw = r.carYaw || 0;
        car.speed = r.carSpeed || 0;
        car.health = r.carHealth != null ? r.carHealth : car.health;
        car.fuel = r.carFuel != null ? r.carFuel : car.fuel;
        car.headlightsOn = !!r.headlightsOn;
      }
      if (r.status === "WON" && !gameEnded) finishMatch(true, window.t("prompt_win"));
      if (r.status === "LOST" && !gameEnded) finishMatch(false, window.t("prompt_lose_car"));
    },
    applyRemotePlayers(list) {
      if (!list || mode !== "multi") return;
      const roster = document.getElementById("squadRoster");
      if (roster) roster.innerHTML = "";
      const seen = new Set();
      const memberUids = [];
      list.forEach((rp) => {
        if (!rp || !rp.userId) return;
        memberUids.push(rp.userId);
        if (roster) {
          const chip = document.createElement("span");
          chip.className = "player-chip" + (rp.speaking ? " speaking" : "");
          chip.textContent = (rp.muted ? "🔇 " : "🎤 ") + (rp.displayName || "Player");
          roster.appendChild(chip);
        }
        if (rp.userId === selfUid) return;
        seen.add(rp.userId);
        if (!remotePlayers.has(rp.userId)) {
          const palette = [0x38bdf8, 0x22c55e, 0xf472b6, 0xa855f7];
          const obj = window.DesertModels.createSurvivor(palette[remotePlayers.size % palette.length], sandQuality !== "low", sandQuality);
          scene.add(obj.group);
          remotePlayers.set(rp.userId, { obj, data: rp });
        } else {
          remotePlayers.get(rp.userId).data = rp;
        }
      });
      remotePlayers.forEach((entry, uid) => {
        if (!seen.has(uid)) {
          scene.remove(entry.obj.group);
          remotePlayers.delete(uid);
        }
      });
      window.DesertVoice.syncMembers(memberUids, selfUid);
    },
    applyRemoteEvent(ev) {
      if (!ev || ev.eventType !== "ZOMBIE_KILL") return;
      const idx = zombies.findIndex((z) => z.id === ev.targetId);
      if (idx >= 0) {
        scene.remove(zombies[idx].obj.group);
        deadZombieIds.add(ev.targetId);
        zombies.splice(idx, 1);
      }
    },
    applyVoiceSignal(sig) {
      window.DesertVoice.handleSignal(sig);
    },
    answerIdentity() {
      return window.t("founder_a");
    }
  };

  window.addEventListener("DOMContentLoaded", () => {
    window.applyLanguage("ar");
    bindControls();
    setProgress(55, window.t("loading"));
    initThree();
    setProgress(100, "");
    loop();

    if (hasBridge()) {
      // Wait for Kotlin Compose shell to invoke DesertGameAPI.start(...)
      document.getElementById("loadingOverlay").classList.add("hidden");
      try { window.DesertBridge.onEngineReady(); } catch (_) {}
    } else {
      // Standalone Web browser mode
      document.getElementById("loadingOverlay").classList.add("hidden");
      document.getElementById("webMenu").classList.remove("hidden");
      try {
        if (localStorage.getItem(SAVE_KEY)) {
          document.getElementById("btnWebResume").classList.remove("hidden");
        }
      } catch (_) {}
    }
  });
})();
