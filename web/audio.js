// Procedural Web Audio Synthesizer for Desert Survival 3D (High Realism Audio Engine)
window.DesertAudio = (function() {
  let ctx = null;
  let muted = false;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineFilter = null;
  let engineGain = null;
  let sandNoise = null;
  let sandFilter = null;
  let sandGain = null;
  let lastFootstep = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      startContinuousNodes();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function startContinuousNodes() {
    if (!ctx) return;
    // Dual-harmonic engine synth: deep sub rumble + gritty exhaust sawtooth
    engineOsc1 = ctx.createOscillator();
    engineOsc1.type = "sawtooth";
    engineOsc1.frequency.value = 50;

    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = "triangle";
    engineOsc2.frequency.value = 25;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 190;
    engineFilter.Q.value = 1.6;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;

    engineOsc1.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc1.start();
    engineOsc2.start();

    // Sand rustle, tire drift & wind loop
    const bufSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    sandNoise = ctx.createBufferSource();
    sandNoise.buffer = buffer;
    sandNoise.loop = true;
    sandFilter = ctx.createBiquadFilter();
    sandFilter.type = "bandpass";
    sandFilter.frequency.value = 700;
    sandFilter.Q.value = 0.85;
    sandGain = ctx.createGain();
    sandGain.gain.value = 0.0;
    sandNoise.connect(sandFilter);
    sandFilter.connect(sandGain);
    sandGain.connect(ctx.destination);
    sandNoise.start();
  }

  function updateVehicle(speed, inCar, drifting, throttle) {
    if (!ctx || muted || !engineGain || !sandGain) return;
    const now = ctx.currentTime;
    const absS = Math.abs(speed);
    if (inCar) {
      // Simulate 5-speed SUV gearbox RPM progression
      const gearWidth = 7.2;
      const gear = Math.min(5, Math.floor(absS / gearWidth) + 1);
      const gearFrac = (absS % gearWidth) / gearWidth;
      const rpm = 0.28 + gearFrac * 0.62 + (throttle ? 0.14 : 0) + (gear - 1) * 0.08;
      const baseFreq = 42 + rpm * 68;
      engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
      engineOsc2.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
      engineFilter.frequency.setTargetAtTime(160 + rpm * 290 + (throttle ? 110 : 0), now, 0.08);
      engineGain.gain.setTargetAtTime(0.032 + Math.min(0.062, rpm * 0.052), now, 0.08);

      sandFilter.frequency.setTargetAtTime(drifting ? 1520 : 580 + absS * 14, now, 0.1);
      sandGain.gain.setTargetAtTime(0.014 + Math.min(0.09, absS * 0.0024) + (drifting ? 0.05 : 0), now, 0.08);
    } else {
      engineGain.gain.setTargetAtTime(0.0, now, 0.15);
      // Soft ambient desert wind
      sandFilter.frequency.setTargetAtTime(410, now, 0.35);
      sandGain.gain.setTargetAtTime(0.014, now, 0.35);
    }
  }

  function playFootstep(running) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const interval = running ? 0.26 : 0.42;
    if (now - lastFootstep < interval) return;
    lastFootstep = now;
    const dur = 0.075;
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.42));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(running ? 1150 : 900, now);
    filter.Q.value = 1.2;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(running ? 0.085 : 0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  function playShot(weaponId) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const dur = weaponId === 3 ? 0.48 : (weaponId === 4 ? 0.32 : 0.14);
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.24));
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(weaponId === 4 ? 2900 : (weaponId === 3 ? 620 : 1950), now);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(weaponId === 1 ? 0.28 : (weaponId === 3 ? 0.36 : 0.19), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);

    // Punchy low-end transient kick
    const kick = ac.createOscillator();
    kick.type = "sine";
    kick.frequency.setValueAtTime(weaponId === 3 ? 120 : 185, now);
    kick.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    const kg = ac.createGain();
    kg.gain.setValueAtTime(weaponId === 3 ? 0.25 : 0.12, now);
    kg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    kick.connect(kg);
    kg.connect(ac.destination);
    kick.start(now);
    kick.stop(now + 0.11);
  }

  function playReload() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    [0, 0.22, 0.44].forEach((offset, i) => {
      const osc = ac.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(i === 1 ? 520 : (i === 2 ? 780 : 340), now + offset);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.07, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }

  function playSignalTick(on) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(on ? 920 : 680, now);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  function playImpact(strength) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const s = Math.max(0.2, Math.min(1, strength || 0.6));
    const osc = ac.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(110 * s + 40, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.26 * s, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  function playChime(freq) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.18);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  function playHit() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function setMuted(m) {
    muted = !!m;
    if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    if (sandGain && ctx) sandGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  }

  function isMuted() { return muted; }

  return {
    ensureContext,
    updateVehicle,
    playFootstep,
    playShot,
    playReload,
    playSignalTick,
    playImpact,
    playChime,
    playHit,
    setMuted,
    isMuted
  };
})();
