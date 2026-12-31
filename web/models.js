// Procedural High-Realism 3D Models & Character Animation Engine for Desert Survival 3D
window.DesertModels = (function() {
  function createSurvivalCar(shadowEnabled, quality, tireTreadTex) {
    const isHigh = quality === "high";
    const car = new THREE.Group();

    const bodyMat = isHigh
      ? new THREE.MeshPhysicalMaterial({
          color: 0x3b332c,
          metalness: 0.68,
          roughness: 0.28,
          clearcoat: 0.68,
          clearcoatRoughness: 0.18
        })
      : new THREE.MeshStandardMaterial({
          color: 0x3b332c,
          metalness: 0.62,
          roughness: 0.36
        });

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1c1815,
      metalness: 0.45,
      roughness: 0.52
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.42,
      roughness: 0.32
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d2d3a,
      metalness: isHigh ? 0.22 : 0.14,
      roughness: 0.06,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1f1b18, roughness: 0.88, metalness: 0.08 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x322720, roughness: 0.92, metalness: 0.05 });
    const dashTrimMat = new THREE.MeshStandardMaterial({ color: 0x3f3024, roughness: 0.52, metalness: 0.35 });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x181716,
      roughness: 0.92,
      metalness: 0.06,
      bumpMap: isHigh && tireTreadTex ? tireTreadTex : null,
      bumpScale: 0.06
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xadb5bd, metalness: 0.88, roughness: 0.2 });
    const rotorMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.82, roughness: 0.32 });

    // Lower chassis & hollow cabin floor
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.52, 4.9), bodyMat);
    chassis.position.y = 0.72;
    chassis.castShadow = shadowEnabled;
    chassis.receiveShadow = shadowEnabled;
    car.add(chassis);

    const floorMat = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.06, 2.55), interiorMat);
    floorMat.position.set(0, 0.99, -0.35);
    floorMat.receiveShadow = shadowEnabled;
    car.add(floorMat);

    // Wheel arches / fenders for muscular SUV silhouette
    if (isHigh) {
      [[-1.18, 1.62], [1.18, 1.62], [-1.18, -1.55], [1.18, -1.55]].forEach(([fx, fz]) => {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.24), trimMat);
        arch.position.set(fx, 1.18, fz);
        car.add(arch);
      });
    }

    // Front firewall & rear cargo bulkhead
    const firewall = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.48, 0.14), bodyMat);
    firewall.position.set(0, 1.18, 0.92);
    car.add(firewall);

    const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.48, 0.82), bodyMat);
    rearBulkhead.position.set(0, 1.18, -2.04);
    rearBulkhead.castShadow = shadowEnabled;
    car.add(rearBulkhead);

    // Armored hood, scoop, grille & bumpers
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.26, 1.56), bodyMat);
    hood.position.set(0, 1.38, 1.62);
    hood.rotation.x = 0.05;
    hood.castShadow = shadowEnabled;
    hood.receiveShadow = shadowEnabled;
    car.add(hood);

    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.9), trimMat);
    scoop.position.set(0, 1.51, 1.55);
    scoop.rotation.x = 0.05;
    car.add(scoop);

    const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.34, 0.08), trimMat);
    frontGrille.position.set(0, 1.06, 2.46);
    car.add(frontGrille);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.34, 0.45), trimMat);
    frontBumper.position.set(0, 0.7, 2.55);
    frontBumper.castShadow = shadowEnabled;
    car.add(frontBumper);

    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.12), trimMat);
    bullBar.position.set(0, 1.18, 2.66);
    car.add(bullBar);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.32, 0.4), trimMat);
    rearBumper.position.set(0, 0.72, -2.52);
    car.add(rearBumper);

    // Exhaust tailpipe (rear right)
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.42, 8), rotorMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.76, 0.56, -2.62);
    car.add(exhaust);

    // Roof + interior headliner + 6 slender pillars (A / B / C)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.1, 2.5), bodyMat);
    roof.position.set(0, 2.13, -0.36);
    roof.castShadow = shadowEnabled;
    roof.receiveShadow = shadowEnabled;
    car.add(roof);

    const headliner = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.04, 2.38), interiorMat);
    headliner.position.set(0, 2.06, -0.36);
    car.add(headliner);

    const pillarGeoA = new THREE.BoxGeometry(0.09, 0.84, 0.1);
    const pillarGeoBC = new THREE.BoxGeometry(0.09, 0.82, 0.11);
    [-1.0, 1.0].forEach((sideX) => {
      const aPillar = new THREE.Mesh(pillarGeoA, trimMat);
      aPillar.position.set(sideX, 1.72, 0.88);
      aPillar.rotation.x = -0.22;
      aPillar.castShadow = shadowEnabled;
      car.add(aPillar);

      const bPillar = new THREE.Mesh(pillarGeoBC, trimMat);
      bPillar.position.set(sideX, 1.72, -0.36);
      bPillar.castShadow = shadowEnabled;
      car.add(bPillar);

      const cPillar = new THREE.Mesh(pillarGeoBC, trimMat);
      cPillar.position.set(sideX, 1.72, -1.58);
      cPillar.castShadow = shadowEnabled;
      car.add(cPillar);
    });

    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 0.14), trimMat);
    frontHeader.position.set(0, 2.07, 0.82);
    car.add(frontHeader);

    const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 0.14), trimMat);
    rearHeader.position.set(0, 2.07, -1.58);
    car.add(rearHeader);

    // Transparent windshield + wipers + rear glass
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.72, 0.04), glassMat);
    windshield.position.set(0, 1.72, 0.90);
    windshield.rotation.x = -0.22;
    car.add(windshield);

    if (isHigh) {
      [-0.45, 0.35].forEach((wx) => {
        const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.025, 0.025), trimMat);
        wiper.position.set(wx, 1.43, 0.97);
        wiper.rotation.z = -0.06;
        car.add(wiper);
      });
    }

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.66, 0.04), glassMat);
    rearGlass.position.set(0, 1.72, -1.60);
    car.add(rearGlass);

    // Side doors + handles + wing mirrors
    const doors = [];
    const doorCoords = [
      [-1.06, 1.18, 0.24],
      [1.06, 1.18, 0.24],
      [-1.06, 1.18, -0.96],
      [1.06, 1.18, -0.96]
    ];
    doorCoords.forEach(([x, y, z], i) => {
      const door = new THREE.Group();
      door.position.set(x, y, z);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 1.12), bodyMat);
      panel.castShadow = shadowEnabled;
      door.add(panel);
      const innerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 1.06), interiorMat);
      innerPanel.position.x = x > 0 ? -0.04 : 0.04;
      door.add(innerPanel);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.52, 0.96), glassMat);
      win.position.y = 0.5;
      door.add(win);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 1.08), accentMat);
      stripe.position.y = -0.04;
      door.add(stripe);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.16), rimMat);
      handle.position.set(x > 0 ? 0.07 : -0.07, 0.12, -0.32);
      door.add(handle);
      if (i < 2) {
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.07), trimMat);
        stalk.position.set(x > 0 ? 0.14 : -0.14, 0.26, 0.36);
        door.add(stalk);
        const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.18), trimMat);
        mirrorHousing.position.set(x > 0 ? 0.24 : -0.24, 0.28, 0.36);
        door.add(mirrorHousing);
      }
      doors.push(door);
      car.add(door);
    });

    // === DETAILED INTERIOR COCKPIT ===
    const interior = new THREE.Group();
    const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.28, 0.48), interiorMat);
    dashBase.position.set(0, 1.28, 0.72);
    interior.add(dashBase);
    const dashTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.52), dashTrimMat);
    dashTop.position.set(0, 1.43, 0.72);
    interior.add(dashTop);
    const dashStrip = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.025, 0.03), accentMat);
    dashStrip.position.set(0, 1.32, 0.475);
    interior.add(dashStrip);

    const clusterHood = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.26), interiorMat);
    clusterHood.position.set(0.52, 1.49, 0.65);
    interior.add(clusterHood);

    // Live dashboard canvas (Speed, Gear, Fuel, HP, Headlights, Turn Signals)
    const dashCanvas = document.createElement("canvas");
    dashCanvas.width = 256;
    dashCanvas.height = 96;
    const dashCtx = dashCanvas.getContext("2d");
    const dashTex = new THREE.CanvasTexture(dashCanvas);
    const dashScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.15),
      new THREE.MeshBasicMaterial({ map: dashTex })
    );
    dashScreen.position.set(0.52, 1.44, 0.505);
    dashScreen.rotation.y = Math.PI;
    interior.add(dashScreen);

    // Center console GPS display
    const navCanvas = document.createElement("canvas");
    navCanvas.width = 160;
    navCanvas.height = 96;
    const navCtx = navCanvas.getContext("2d");
    navCtx.fillStyle = "#0e1217";
    navCtx.fillRect(0, 0, 160, 96);
    navCtx.strokeStyle = "#f59e0b";
    navCtx.lineWidth = 3;
    navCtx.strokeRect(4, 4, 152, 88);
    navCtx.fillStyle = "#fbbf24";
    navCtx.font = "bold 16px sans-serif";
    navCtx.textAlign = "center";
    navCtx.fillText("DESERT GPS", 80, 34);
    navCtx.fillStyle = "#38bdf8";
    navCtx.beginPath();
    navCtx.moveTo(80, 46);
    navCtx.lineTo(94, 78);
    navCtx.lineTo(80, 70);
    navCtx.lineTo(66, 78);
    navCtx.closePath();
    navCtx.fill();
    const navScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.18),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(navCanvas) })
    );
    navScreen.position.set(0, 1.36, 0.47);
    navScreen.rotation.y = Math.PI;
    interior.add(navScreen);

    // Center tunnel + gear shifter
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 1.3), interiorMat);
    consoleBox.position.set(0, 1.12, -0.02);
    interior.add(consoleBox);
    const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.22, 8), rimMat);
    shifterStick.position.set(0, 1.32, 0.22);
    interior.add(shifterStick);
    const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), accentMat);
    shifterKnob.position.set(0, 1.44, 0.22);
    interior.add(shifterKnob);

    // Steering Column & Rotating Steering Wheel (LHD driver side x = +0.52)
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.34, 10), trimMat);
    column.rotation.x = Math.PI / 2 - 0.34;
    column.position.set(0.52, 1.34, 0.62);
    interior.add(column);

    const steeringPivot = new THREE.Group();
    steeringPivot.position.set(0.52, 1.38, 0.45);
    steeringPivot.rotation.x = 0.34;

    const steeringWheel = new THREE.Group();
    const wheelRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.185, 0.024, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.62, metalness: 0.2 })
    );
    steeringWheel.add(wheelRim);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.052), accentMat);
    marker.position.set(0, 0.185, 0);
    steeringWheel.add(marker);
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.036, 0.026), rimMat);
    spokeH.position.set(0, -0.02, 0);
    steeringWheel.add(spokeH);
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.026), rimMat);
    spokeV.position.set(0, -0.095, 0);
    steeringWheel.add(spokeV);
    const hornPad = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.038, 16), trimMat);
    hornPad.rotation.x = Math.PI / 2;
    steeringWheel.add(hornPad);
    const hornLogo = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.044, 12), accentMat);
    hornLogo.rotation.x = Math.PI / 2;
    steeringWheel.add(hornLogo);
    steeringPivot.add(steeringWheel);
    interior.add(steeringPivot);

    // Rearview mirror
    const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.18, 6), trimMat);
    mirrorStalk.position.set(0, 1.98, 0.72);
    mirrorStalk.rotation.x = 0.25;
    interior.add(mirrorStalk);
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.036), trimMat);
    mirrorFrame.position.set(0, 1.88, 0.68);
    mirrorFrame.rotation.y = Math.PI + 0.14;
    interior.add(mirrorFrame);
    const mirrorCanvas = document.createElement("canvas");
    mirrorCanvas.width = 160;
    mirrorCanvas.height = 52;
    const mirrorCtx = mirrorCanvas.getContext("2d");
    const mirrorTex = new THREE.CanvasTexture(mirrorCanvas);
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.1), new THREE.MeshBasicMaterial({ map: mirrorTex }));
    mirrorGlass.position.set(0, 0, 0.02);
    mirrorFrame.add(mirrorGlass);

    // 4 Interior Seats
    const seatHeadrests = [];
    const seatCoords = [
      [0.52, 0.08],
      [-0.52, 0.08],
      [0.52, -0.92],
      [-0.52, -0.92]
    ];
    seatCoords.forEach(([sx, sz]) => {
      const seatGroup = new THREE.Group();
      seatGroup.position.set(sx, 1.08, sz);
      seatGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.52), seatMat));
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.12), seatMat);
      backrest.position.set(0, 0.34, -0.24);
      backrest.rotation.x = -0.14;
      seatGroup.add(backrest);
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.1), dashTrimMat);
      headrest.position.set(0, 0.7, -0.29);
      seatGroup.add(headrest);
      seatHeadrests.push(headrest);
      interior.add(seatGroup);
    });
    car.add(interior);

    function updateDashboard(speedKmh, fuelPct, carHpPct, headlightsOn, nightFactor, gearLabel, sigL, sigR) {
      dashCtx.fillStyle = "#0b0d10";
      dashCtx.fillRect(0, 0, 256, 96);
      dashCtx.strokeStyle = "#3a2b1c";
      dashCtx.lineWidth = 3;
      dashCtx.strokeRect(2, 2, 252, 92);

      // Turn signal arrows
      dashCtx.fillStyle = sigL ? "#22c55e" : "#27272a";
      dashCtx.font = "bold 20px sans-serif";
      dashCtx.textAlign = "left";
      dashCtx.fillText("◀", 14, 28);
      dashCtx.fillStyle = sigR ? "#22c55e" : "#27272a";
      dashCtx.textAlign = "right";
      dashCtx.fillText("▶", 242, 28);

      // Speed & Gear readout
      dashCtx.fillStyle = "#fde68a";
      dashCtx.font = "bold 36px sans-serif";
      dashCtx.textAlign = "center";
      dashCtx.fillText(String(Math.max(0, Math.round(speedKmh))), 122, 48);
      dashCtx.fillStyle = "#38bdf8";
      dashCtx.font = "bold 16px sans-serif";
      dashCtx.fillText(gearLabel || "D1", 184, 42);
      dashCtx.fillStyle = "#b59a74";
      dashCtx.font = "bold 11px sans-serif";
      dashCtx.fillText("KM/H", 122, 64);

      // Fuel bar
      dashCtx.fillStyle = "#2b211a";
      dashCtx.fillRect(14, 74, 98, 12);
      dashCtx.fillStyle = fuelPct < 22 ? "#ef4444" : "#f59e0b";
      dashCtx.fillRect(14, 74, Math.max(0, Math.min(1, fuelPct / 100)) * 98, 12);
      dashCtx.fillStyle = "#fff5e6";
      dashCtx.font = "bold 10px sans-serif";
      dashCtx.textAlign = "left";
      dashCtx.fillText("FUEL " + Math.round(fuelPct) + "%", 14, 68);

      // HP bar
      dashCtx.fillStyle = "#2b211a";
      dashCtx.fillRect(144, 74, 98, 12);
      dashCtx.fillStyle = carHpPct < 30 ? "#ef4444" : "#22c55e";
      dashCtx.fillRect(144, 74, Math.max(0, Math.min(1, carHpPct / 100)) * 98, 12);
      dashCtx.fillStyle = "#fff5e6";
      dashCtx.textAlign = "right";
      dashCtx.fillText("HP " + Math.round(carHpPct) + "%", 242, 68);

      // Headlight status icon
      dashCtx.fillStyle = headlightsOn ? "#38bdf8" : "#44403c";
      dashCtx.beginPath();
      dashCtx.arc(46, 22, 6, 0, Math.PI * 2);
      dashCtx.fill();
      dashTex.needsUpdate = true;

      // Rearview mirror horizon tint
      const skyTop = nightFactor > 0.45 ? "#0b1530" : (nightFactor > 0.15 ? "#c25a24" : "#2f68a8");
      const skyHor = nightFactor > 0.45 ? "#1f2b4d" : "#f5a553";
      const sandCol = nightFactor > 0.45 ? "#1e1b18" : "#b87a42";
      const grad = mirrorCtx.createLinearGradient(0, 0, 0, 52);
      grad.addColorStop(0, skyTop);
      grad.addColorStop(0.55, skyHor);
      grad.addColorStop(0.58, sandCol);
      grad.addColorStop(1, sandCol);
      mirrorCtx.fillStyle = grad;
      mirrorCtx.fillRect(0, 0, 160, 52);
      mirrorCtx.fillStyle = "rgba(255,255,255,0.08)";
      mirrorCtx.fillRect(0, 0, 160, 14);
      mirrorCtx.strokeStyle = "rgba(255,255,255,0.18)";
      mirrorCtx.lineWidth = 2;
      mirrorCtx.strokeRect(2, 2, 156, 48);
      mirrorTex.needsUpdate = true;
    }
    updateDashboard(0, 100, 100, false, 0, "P", false, false);

    const seatEyePositions = [
      new THREE.Vector3(0.52, 1.66, 0.04),
      new THREE.Vector3(-0.52, 1.66, 0.04),
      new THREE.Vector3(0.52, 1.66, -0.92),
      new THREE.Vector3(-0.52, 1.66, -0.92)
    ];

    // Roof rack + amber LED bar + weapon crate + jerrycan + spare wheel
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 2.25), trimMat);
    rack.position.set(0, 2.21, -0.35);
    car.add(rack);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 0.95), accentMat);
    crate.position.set(-0.42, 2.4, -0.5);
    crate.castShadow = shadowEnabled;
    car.add(crate);
    const jerry = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.48), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 }));
    jerry.position.set(0.55, 2.42, -0.82);
    car.add(jerry);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.28, 16), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.28, -2.56);
    car.add(spare);

    const lightBarMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.6 });
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.16), lightBarMat);
    lightBar.position.set(0, 2.22, 0.78);
    car.add(lightBar);

    // Headlights + SpotLights + Volumetric Cones
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xffd27d, emissiveIntensity: 0.5 });
    const headlightLights = [];
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffe6a6,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    [-0.78, 0.78].forEach((x) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), headMat);
      lamp.position.set(x, 1.08, 2.46);
      car.add(lamp);

      const spot = new THREE.SpotLight(0xffe7b8, 0, isHigh ? 64 : 50, Math.PI / 5.2, 0.55, 1.1);
      spot.position.set(x, 1.15, 2.45);
      const target = new THREE.Object3D();
      target.position.set(x * 0.6, -0.4, 24);
      car.add(target);
      spot.target = target;
      car.add(spot);
      headlightLights.push(spot);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.4, 20, 12, 1, true), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(x, 0.95, 12.2);
      car.add(cone);
    });

    // Tail / brake lights + reverse lights + left/right turn signals
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.6 });
    const reverseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xf8fafc, emissiveIntensity: 0.05 });
    const signalLeftMat = new THREE.MeshStandardMaterial({ color: 0x92400e, emissive: 0xf59e0b, emissiveIntensity: 0.0 });
    const signalRightMat = new THREE.MeshStandardMaterial({ color: 0x92400e, emissive: 0xf59e0b, emissiveIntensity: 0.0 });

    [-0.86, 0.86].forEach((x) => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
      tail.position.set(x, 1.15, -2.47);
      car.add(tail);

      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), reverseMat);
      rev.position.set(x > 0 ? x - 0.24 : x + 0.24, 1.15, -2.47);
      car.add(rev);
    });

    // +X is car-LEFT, -X is car-RIGHT
    const sigFL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.09), signalLeftMat);
    sigFL.position.set(1.06, 1.06, 2.45);
    const sigRL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.09), signalLeftMat);
    sigRL.position.set(1.06, 1.02, -2.46);
    const sigFR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.09), signalRightMat);
    sigFR.position.set(-1.06, 1.06, 2.45);
    const sigRR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.09), signalRightMat);
    sigRR.position.set(-1.06, 1.02, -2.46);
    car.add(sigFL, sigRL, sigFR, sigRR);

    // 4 Articulating wheels with brake rotors & spokes
    const wheels = [];
    const wheelPivots = [];
    const wheelPos = [
      [-1.22, 0.56, 1.62, true],
      [1.22, 0.56, 1.62, true],
      [-1.22, 0.56, -1.55, false],
      [1.22, 0.56, -1.55, false]
    ];
    wheelPos.forEach(([x, y, z, front]) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);
      const wGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.42, isHigh ? 24 : 16), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = shadowEnabled;
      wGroup.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.44, isHigh ? 14 : 10), rimMat);
      rim.rotation.z = Math.PI / 2;
      wGroup.add(rim);
      if (isHigh) {
        const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), rotorMat);
        rotor.rotation.z = Math.PI / 2;
        rotor.position.x = x > 0 ? -0.14 : 0.14;
        wGroup.add(rotor);
        // Wheel spoke crossbars so rotation speed is super legible!
        for (let s = 0; s < 3; s++) {
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.54), trimMat);
          sp.rotation.x = (s * Math.PI) / 3;
          wGroup.add(sp);
        }
      }
      pivot.add(wGroup);
      car.add(pivot);
      wheels.push(wGroup);
      wheelPivots.push({ pivot, front });
    });

    return {
      group: car,
      wheels,
      wheelPivots,
      doors,
      steeringWheel,
      seatEyePositions,
      seatHeadrests,
      updateDashboard,
      headMat,
      tailMat,
      reverseMat,
      signalLeftMat,
      signalRightMat,
      lightBarMat,
      headlightLights,
      coneMat
    };
  }

  // === REALISTIC ARTICULATED HUMAN SURVIVOR ===
  function createSurvivor(colorHex, shadowEnabled, quality) {
    const isHigh = quality === "high";
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a075, roughness: 0.68, metalness: 0.04 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x221710, roughness: 0.85, metalness: 0.08 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, metalness: 0.12 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2b2926, roughness: 0.88 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b1510, roughness: 0.82, metalness: 0.15 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.86 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x272c35, metalness: 0.82, roughness: 0.28 });

    // Pelvis / Hips root pivot (controls crouch, bob, jump & death collapse cleanly)
    const hips = new THREE.Group();
    hips.position.y = 0.96;
    g.add(hips);

    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.24), pantsMat);
    pelvisMesh.castShadow = shadowEnabled;
    hips.add(pelvisMesh);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.055, 0.26), bootMat);
    belt.position.y = 0.07;
    hips.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 }));
    buckle.position.set(0, 0.07, 0.135);
    hips.add(buckle);

    // Spine / Upper Torso pivot
    const spine = new THREE.Group();
    spine.position.y = 0.08;
    hips.add(spine);

    const torsoGeo = isHigh ? new THREE.CylinderGeometry(0.24, 0.19, 0.56, 12) : new THREE.BoxGeometry(0.46, 0.56, 0.26);
    const torso = new THREE.Mesh(torsoGeo, jacketMat);
    if (isHigh) torso.scale.set(1.06, 1.0, 0.66);
    torso.position.y = 0.29;
    torso.castShadow = shadowEnabled;
    torso.receiveShadow = shadowEnabled;
    spine.add(torso);

    // Tactical shirt V-neck collar & survival vest/straps & backpack
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.07, 10), shirtMat);
    collar.position.set(0, 0.56, 0.02);
    spine.add(collar);

    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.29), vestMat);
    vest.position.set(0, 0.31, 0);
    vest.castShadow = shadowEnabled;
    spine.add(vest);

    if (isHigh) {
      [-0.12, 0.12].forEach((px) => {
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.04), jacketMat);
        pocket.position.set(px, 0.22, 0.155);
        spine.add(pocket);
      });
    }

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.16), new THREE.MeshStandardMaterial({ color: 0x5c4732, roughness: 0.9 }));
    backpack.position.set(0, 0.3, -0.2);
    backpack.castShadow = shadowEnabled;
    spine.add(backpack);

    // Neck + Sculpted Rounded Human Head + Facial Features & Hair
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.11, 10), skinMat);
    neck.position.set(0, 0.61, 0.01);
    spine.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.66, 0.01);
    spine.add(headPivot);

    const skull = new THREE.Mesh(
      isHigh ? new THREE.SphereGeometry(0.145, 16, 14) : new THREE.BoxGeometry(0.26, 0.28, 0.26),
      skinMat
    );
    if (isHigh) skull.scale.set(0.92, 1.08, 0.98);
    skull.position.y = 0.14;
    skull.castShadow = shadowEnabled;
    headPivot.add(skull);

    // Nose & Ears (High/Medium)
    if (quality !== "low") {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.042), skinMat);
      nose.position.set(0, 0.125, 0.145);
      headPivot.add(nose);
      [-0.132, 0.132].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
        ear.position.set(ex, 0.135, 0);
        headPivot.add(ear);
      });
    }

    // Layered Hair
    const hairTop = new THREE.Mesh(
      isHigh ? new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58) : new THREE.BoxGeometry(0.28, 0.12, 0.28),
      hairMat
    );
    hairTop.position.set(0, isHigh ? 0.155 : 0.25, -0.012);
    if (isHigh) hairTop.scale.set(0.95, 1.04, 1.02);
    headPivot.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.16, 0.09), hairMat);
    hairBack.position.set(0, 0.12, -0.105);
    headPivot.add(hairBack);

    // Eyes (sclera + iris/pupil + blinking eyelids), Expressive Eyebrows & Mouth
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1e1b18 });
    const eyeGroupL = new THREE.Group();
    eyeGroupL.position.set(0.048, 0.15, 0.125);
    const eyeGroupR = eyeGroupL.clone();
    eyeGroupR.position.x = -0.048;

    const scleraL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), whiteMat);
    const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), pupilMat);
    pupilL.position.z = 0.015;
    eyeGroupL.add(scleraL, pupilL);
    const scleraR = scleraL.clone();
    const pupilR = pupilL.clone();
    eyeGroupR.add(scleraR, pupilR);
    headPivot.add(eyeGroupL, eyeGroupR);

    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, 0.018), hairMat);
    browL.position.set(0.048, 0.184, 0.132);
    const browR = browL.clone();
    browR.position.x = -0.048;
    headPivot.add(browL, browR);

    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.016, 0.018),
      new THREE.MeshBasicMaterial({ color: 0x5c2b29 })
    );
    mouth.position.set(0, 0.078, 0.13);
    headPivot.add(mouth);

    // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm + Hand)
    function makeArm(sideX) {
      const shoulder = new THREE.Group();
      shoulder.position.set(sideX * 0.285, 0.5, 0);
      const upper = new THREE.Mesh(
        isHigh ? new THREE.CylinderGeometry(0.068, 0.058, 0.3, 10) : new THREE.BoxGeometry(0.13, 0.3, 0.13),
        jacketMat
      );
      upper.position.y = -0.15;
      upper.castShadow = shadowEnabled;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      const forearm = new THREE.Mesh(
        isHigh ? new THREE.CylinderGeometry(0.055, 0.046, 0.28, 10) : new THREE.BoxGeometry(0.11, 0.28, 0.11),
        skinMat
      );
      forearm.position.y = -0.14;
      forearm.castShadow = shadowEnabled;
      elbow.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
      hand.position.y = -0.29;
      elbow.add(hand);

      shoulder.add(elbow);
      spine.add(shoulder);
      return { shoulder, elbow, hand };
    }
    const armL = makeArm(1);  // Left arm (+X)
    const armR = makeArm(-1); // Right arm (-X)

    // Detailed Multi-Part Weapon attached to right hand
    const gun = new THREE.Group();
    gun.position.set(0, -0.28, 0.06);
    gun.rotation.x = Math.PI / 2;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.1, 0.42), metalMat);
    receiver.position.z = 0.12;
    gun.add(receiver);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.28, 8), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, 0.38);
    gun.add(barrel);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.065), bootMat);
    grip.position.set(0, -0.09, 0.02);
    grip.rotation.x = 0.2;
    gun.add(grip);
    const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.075), trimMatIfAvailable(metalMat));
    magazine.position.set(0, -0.1, 0.17);
    gun.add(magazine);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.05, 0.11), metalMat);
    optic.position.set(0, 0.07, 0.1);
    gun.add(optic);

    // Muzzle flash cone attached to tip
    const muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffcf54, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 8), muzzleMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.025, 0.56);
    gun.add(muzzle);

    armR.elbow.add(gun);

    // Articulated Legs (Hip -> Thigh -> Knee -> Shin + Rugged Boot)
    function makeLeg(sideX) {
      const hip = new THREE.Group();
      hip.position.set(sideX * 0.125, -0.06, 0);
      const thigh = new THREE.Mesh(
        isHigh ? new THREE.CylinderGeometry(0.095, 0.078, 0.44, 10) : new THREE.BoxGeometry(0.17, 0.44, 0.18),
        pantsMat
      );
      thigh.position.y = -0.22;
      thigh.castShadow = shadowEnabled;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.44;
      const shin = new THREE.Mesh(
        isHigh ? new THREE.CylinderGeometry(0.074, 0.062, 0.4, 10) : new THREE.BoxGeometry(0.15, 0.4, 0.16),
        pantsMat
      );
      shin.position.y = -0.2;
      shin.castShadow = shadowEnabled;
      knee.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.25), bootMat);
      boot.position.set(0, -0.42, 0.045);
      boot.castShadow = shadowEnabled;
      knee.add(boot);

      hip.add(knee);
      hips.add(hip);
      return { hip, knee };
    }
    const legL = makeLeg(1);
    const legR = makeLeg(-1);

    // Ground speaking halo (WebRTC voice activity)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 22), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);

    return {
      group: g,
      hips,
      spine,
      headPivot,
      eyeGroupL,
      eyeGroupR,
      browL,
      browR,
      mouth,
      armL: armL.shoulder,
      elbowL: armL.elbow,
      armR: armR.shoulder,
      elbowR: armR.elbow,
      legL: legL.hip,
      kneeL: legL.knee,
      legR: legR.hip,
      kneeR: legR.knee,
      gun,
      magazine,
      muzzleMat,
      ringMat,
      _blinkTimer: Math.random() * 4,
      _deathProg: 0
    };
  }

  function trimMatIfAvailable(fallback) {
    return fallback;
  }

  // Full 10-state realistic human animation controller
  // States: "idle" | "walk" | "run" | "jump" | "crouch" | "aim" | "shoot" | "reload" | "hit" | "death"
  function animateSurvivor(obj, state, t, dt, speaking) {
    if (!obj || !obj.hips) return;
    const k = Math.min(1, (dt || 0.016) * 12);
    const lerp = THREE.MathUtils.lerp;

    let hipsY = 0.96, hipsRotX = 0, spineRotX = 0, spineRotY = 0;
    let lLegX = 0, rLegX = 0, lKneeX = 0, rKneeX = 0;
    let lArmX = 0, rArmX = 0, lElbowX = -0.18, rElbowX = -0.22;
    let lArmZ = 0.08, rArmZ = -0.08;
    let browTilt = 0, mouthScaleY = 1;
    let magOffsetY = -0.1;
    let muzzleOp = 0;

    if (state === "death") {
      obj._deathProg = Math.min(1, (obj._deathProg || 0) + (dt || 0.016) * 2.2);
      const p = obj._deathProg;
      hipsY = lerp(0.96, 0.16, p);
      hipsRotX = -p * (Math.PI / 2 - 0.1);
      lArmZ = 0.5 * p;
      rArmZ = -0.5 * p;
      lLegX = 0.2 * p;
      rLegX = -0.15 * p;
      mouthScaleY = 2.0;
    } else {
      obj._deathProg = 0;
      if (state === "walk") {
        const s = Math.sin(t * 7.5);
        const c = Math.cos(t * 7.5);
        hipsY = 0.96 + Math.abs(c) * 0.035;
        spineRotX = 0.06;
        spineRotY = s * 0.09;
        lLegX = s * 0.48;
        rLegX = -s * 0.48;
        lKneeX = Math.max(0, -s) * 0.62;
        rKneeX = Math.max(0, s) * 0.62;
        lArmX = -s * 0.42;
        rArmX = s * 0.22 - 0.15;
        lElbowX = -0.35;
        rElbowX = -0.55;
      } else if (state === "run") {
        const s = Math.sin(t * 12.2);
        const c = Math.cos(t * 12.2);
        hipsY = 0.93 + Math.abs(c) * 0.075;
        spineRotX = 0.24;
        spineRotY = s * 0.14;
        lLegX = s * 0.85;
        rLegX = -s * 0.85;
        lKneeX = Math.max(0, -c) * 0.95 + 0.12;
        rKneeX = Math.max(0, c) * 0.95 + 0.12;
        lArmX = -s * 0.78;
        rArmX = s * 0.42 - 0.3;
        lElbowX = -1.05;
        rElbowX = -1.05;
        browTilt = 0.18;
      } else if (state === "jump") {
        hipsY = 1.02;
        spineRotX = 0.14;
        lLegX = -0.42;
        rLegX = 0.22;
        lKneeX = 0.82;
        rKneeX = 0.55;
        lArmX = -0.55;
        rArmX = -0.45;
        lElbowX = -0.5;
        rElbowX = -0.55;
      } else if (state === "crouch") {
        hipsY = 0.64;
        spineRotX = 0.28;
        lLegX = -0.78;
        rLegX = -0.55;
        lKneeX = 1.28;
        rKneeX = 1.15;
        lArmX = -0.65;
        rArmX = -0.82;
        lElbowX = -0.75;
        rElbowX = -0.65;
      } else if (state === "aim" || state === "shoot") {
        hipsY = 0.93 + Math.sin(t * 2.4) * 0.012;
        spineRotY = -0.22;
        lLegX = -0.14;
        rLegX = 0.14;
        rArmX = -1.42;
        rElbowX = -0.12;
        lArmX = -1.25;
        lElbowX = -0.58;
        lArmZ = -0.22;
        browTilt = 0.28;
        if (state === "shoot") {
          rArmX += 0.2;
          spineRotX = -0.07;
          muzzleOp = 0.95;
          mouthScaleY = 1.6;
        }
      } else if (state === "reload") {
        const rp = Math.sin(t * 10);
        rArmX = -0.95;
        rElbowX = -0.65;
        lArmX = -0.85 + rp * 0.25;
        lElbowX = -1.15;
        lArmZ = -0.25;
        spineRotX = 0.12;
        magOffsetY = -0.22 + Math.abs(rp) * 0.12;
      } else if (state === "hit") {
        spineRotX = -0.32;
        lArmX = 0.32;
        rArmX = 0.28;
        lArmZ = 0.42;
        rArmZ = -0.42;
        browTilt = -0.35;
        mouthScaleY = 2.4;
      } else {
        // Idle breathing & subtle stance
        hipsY = 0.96 + Math.sin(t * 2.1) * 0.012;
        spineRotX = Math.sin(t * 2.1) * 0.02;
        lArmX = Math.sin(t * 1.3) * 0.04;
        rArmX = -0.18 + Math.sin(t * 1.3 + 0.5) * 0.04;
        rElbowX = -0.42;
      }
    }

    obj.hips.position.y = lerp(obj.hips.position.y, hipsY, k);
    obj.hips.rotation.x = lerp(obj.hips.rotation.x, hipsRotX, k);
    obj.spine.rotation.x = lerp(obj.spine.rotation.x, spineRotX, k);
    obj.spine.rotation.y = lerp(obj.spine.rotation.y, spineRotY, k);
    obj.legL.rotation.x = lerp(obj.legL.rotation.x, lLegX, k);
    obj.legR.rotation.x = lerp(obj.legR.rotation.x, rLegX, k);
    obj.kneeL.rotation.x = lerp(obj.kneeL.rotation.x, lKneeX, k);
    obj.kneeR.rotation.x = lerp(obj.kneeR.rotation.x, rKneeX, k);
    obj.armL.rotation.x = lerp(obj.armL.rotation.x, lArmX, k);
    obj.armR.rotation.x = lerp(obj.armR.rotation.x, rArmX, k);
    obj.armL.rotation.z = lerp(obj.armL.rotation.z, lArmZ, k);
    obj.armR.rotation.z = lerp(obj.armR.rotation.z, rArmZ, k);
    obj.elbowL.rotation.x = lerp(obj.elbowL.rotation.x, lElbowX, k);
    obj.elbowR.rotation.x = lerp(obj.elbowR.rotation.x, rElbowX, k);

    if (obj.magazine) obj.magazine.position.y = lerp(obj.magazine.position.y, magOffsetY, k);
    if (obj.muzzleMat) obj.muzzleMat.opacity = muzzleOp;

    // Natural eye blinking + talking mouth motion + subtle eyebrow expression
    obj._blinkTimer -= (dt || 0.016);
    if (obj._blinkTimer <= -0.14) obj._blinkTimer = 2.6 + Math.random() * 3.0;
    const eyeScaleY = obj._blinkTimer < 0 ? 0.12 : 1.0;
    if (obj.eyeGroupL && obj.eyeGroupR) {
      obj.eyeGroupL.scale.y = eyeScaleY;
      obj.eyeGroupR.scale.y = eyeScaleY;
      const gaze = Math.sin(t * 0.9) * 0.006;
      obj.eyeGroupL.position.x = 0.048 + gaze;
      obj.eyeGroupR.position.x = -0.048 + gaze;
    }
    if (obj.browL && obj.browR) {
      obj.browL.rotation.z = lerp(obj.browL.rotation.z, -browTilt, k);
      obj.browR.rotation.z = lerp(obj.browR.rotation.z, browTilt, k);
    }
    if (obj.mouth) {
      const talk = speaking ? (1.0 + Math.abs(Math.sin(t * 18)) * 1.8) : mouthScaleY;
      obj.mouth.scale.y = lerp(obj.mouth.scale.y, talk, k);
    }
  }

  function createZombie(type, shadowEnabled, quality) {
    const isHigh = quality === "high";
    const g = new THREE.Group();
    const scale = type === 2 ? 1.48 : (type === 1 ? 0.94 : 1.05);
    const skinColor = type === 2 ? 0x4b5c42 : (type === 1 ? 0x6f7f5c : 0x5c6e52);
    const ragColor = type === 2 ? 0x2c201a : (type === 1 ? 0x7c2d12 : 0x4a4236);

    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.85 });
    const ragMat = new THREE.MeshStandardMaterial({ color: ragColor, roughness: 0.94 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: type === 2 ? 0xf59e0b : (type === 1 ? 0xef4444 : 0xa3e635) });

    const body = new THREE.Mesh(
      isHigh ? new THREE.CylinderGeometry(0.26, 0.21, 0.7, 10) : new THREE.BoxGeometry(0.54, 0.72, 0.34),
      ragMat
    );
    if (isHigh) body.scale.set(1.1, 1.0, 0.72);
    body.position.y = 1.15;
    body.castShadow = shadowEnabled;
    g.add(body);

    const head = new THREE.Mesh(
      isHigh ? new THREE.SphereGeometry(0.18, 12, 12) : new THREE.BoxGeometry(0.36, 0.36, 0.36),
      skinMat
    );
    head.position.set(0, 1.72, type === 1 ? 0.08 : 0);
    head.castShadow = shadowEnabled;
    g.add(head);

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.04), eyeMat);
    eyeL.position.set(-0.075, 1.74, 0.165);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.075;
    g.add(eyeL, eyeR);

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.14), skinMat);
    armL.position.set(-0.36, 1.28, 0.25);
    armL.rotation.x = -1.25;
    const armR = armL.clone();
    armR.position.x = 0.36;
    g.add(armL, armR);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.66, 0.19), ragMat);
    legL.position.set(-0.14, 0.42, 0);
    legL.castShadow = shadowEnabled;
    const legR = legL.clone();
    legR.position.x = 0.14;
    g.add(legL, legR);

    g.scale.setScalar(scale);
    return { group: g, armL, armR, legL, legR };
  }

  function createRockCluster(rockTexObj, shadowEnabled, quality, rng) {
    const isHigh = quality === "high";
    const g = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({
      map: rockTexObj.map,
      bumpMap: quality !== "low" ? rockTexObj.bumpMap : null,
      bumpScale: 0.35,
      roughness: 0.92,
      metalness: 0.04
    });

    const s = 2.0 + rng() * 7.5;
    const h = 1.8 + rng() * 10.5;
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(s, isHigh ? 1 : 0), rockMat);
    main.scale.set(1.25, h / s, 1.0 + rng() * 0.3);
    main.position.y = h * 0.28;
    main.rotation.y = rng() * Math.PI * 2;
    main.castShadow = shadowEnabled;
    main.receiveShadow = shadowEnabled;
    g.add(main);

    if (isHigh) {
      // Secondary sandstone outcrop + small scree rocks at base
      for (let i = 0; i < 3; i++) {
        const rs = s * (0.28 + rng() * 0.32);
        const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), rockMat);
        const ang = rng() * Math.PI * 2;
        sub.position.set(Math.cos(ang) * s * 0.9, rs * 0.45, Math.sin(ang) * s * 0.9);
        sub.scale.set(1.2, 0.7 + rng() * 0.6, 1.0);
        sub.rotation.set(rng(), rng(), rng());
        sub.castShadow = shadowEnabled;
        sub.receiveShadow = shadowEnabled;
        g.add(sub);
      }
    }
    return g;
  }

  function createDesertTree(shadowEnabled, quality, rng) {
    const isHigh = quality === "high";
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.96 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x627a34, roughness: 0.86 });
    const dryMat = new THREE.MeshStandardMaterial({ color: 0x8b7e3b, roughness: 0.9 });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 4.4, isHigh ? 8 : 6), trunkMat);
    trunk.position.y = 2.2;
    trunk.rotation.z = (rng() - 0.5) * 0.14;
    trunk.castShadow = shadowEnabled;
    g.add(trunk);

    const crownMain = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, isHigh ? 1 : 0), leafMat);
    crownMain.scale.set(1.65, 0.48, 1.55);
    crownMain.position.y = 4.4;
    crownMain.castShadow = shadowEnabled;
    g.add(crownMain);

    if (isHigh) {
      for (let i = 0; i < 2; i++) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.2, 6), trunkMat);
        const dir = i === 0 ? 1 : -1;
        branch.position.set(dir * 0.95, 3.6, (rng() - 0.5) * 0.4);
        branch.rotation.z = -dir * 0.72;
        branch.castShadow = shadowEnabled;
        g.add(branch);

        const subCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), i === 0 ? leafMat : dryMat);
        subCrown.scale.set(1.5, 0.46, 1.35);
        subCrown.position.set(dir * 1.9, 4.15, (rng() - 0.5) * 0.5);
        subCrown.castShadow = shadowEnabled;
        g.add(subCrown);
      }
      // Small desert scrub grass tuft at base
      for (let j = 0; j < 4; j++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.95, 4), dryMat);
        const ang = (j / 4) * Math.PI * 2;
        blade.position.set(Math.cos(ang) * 0.65, 0.4, Math.sin(ang) * 0.65);
        blade.rotation.z = Math.cos(ang) * 0.35;
        g.add(blade);
      }
    }
    return g;
  }

  function createFuelStation(shadowEnabled) {
    const g = new THREE.Group();
    const concrete = new THREE.MeshStandardMaterial({ color: 0x7c746a, roughness: 0.9 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x26211c, metalness: 0.5, roughness: 0.4 });
    const amber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.4 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(11, 0.3, 9), concrete);
    pad.position.y = 0.1;
    pad.receiveShadow = shadowEnabled;
    g.add(pad);

    [[-4.2, -3.2], [4.2, -3.2], [-4.2, 3.2], [4.2, 3.2]].forEach(([x, z]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.2, 0.42), canopyMat);
      p.position.set(x, 2.7, z);
      p.castShadow = shadowEnabled;
      g.add(p);
    });

    const roof = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.55, 9.4), canopyMat);
    roof.position.y = 5.4;
    roof.castShadow = shadowEnabled;
    g.add(roof);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(11.55, 0.2, 9.55), amber);
    trim.position.y = 5.15;
    g.add(trim);

    const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.8), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.35 }));
    pump.position.set(0, 1.2, 0);
    pump.castShadow = shadowEnabled;
    g.add(pump);

    const beacon = new THREE.PointLight(0xffb74d, 3.5, 22);
    beacon.position.set(0, 4.6, 0);
    g.add(beacon);

    return g;
  }

  function createFinishGate() {
    const g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.7, roughness: 0.3 });
    const glow = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2 });

    const leftP = new THREE.Mesh(new THREE.BoxGeometry(1.6, 16, 1.6), steel);
    leftP.position.set(-10, 8, 0);
    const rightP = leftP.clone();
    rightP.position.x = 10;
    const arch = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 2.2), steel);
    arch.position.set(0, 16, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(19, 0.7, 2.4), glow);
    strip.position.set(0, 15.2, 0);
    const curtain = new THREE.Mesh(
      new THREE.PlaneGeometry(18.5, 14.5),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    curtain.position.set(0, 7.5, 0);
    g.add(leftP, rightP, arch, strip, curtain);
    return g;
  }

  return {
    createSurvivalCar,
    createSurvivor,
    animateSurvivor,
    createZombie,
    createRockCluster,
    createDesertTree,
    createFuelStation,
    createFinishGate
  };
})();
