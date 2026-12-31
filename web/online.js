// Real Online Multiplayer + WebRTC Voice Signaling adapter for Desert Survival 3D (Web)
// Uses Firebase JS SDK v10 (Google Sign-In + Cloud Firestore) — NO bots, real friends only.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  where,
  onSnapshot,
  arrayUnion,
  arrayRemove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const cfg = window.DESERT_FIREBASE_CONFIG || {};
const VALID_LANGS = new Set(["ar", "en", "zh", "es", "ru", "fr", "tr"]);
const VALID_DIFFS = new Set(["EASY", "MEDIUM", "HARD"]);
const VALID_DISTS = new Set([5, 10, 20]);
const VALID_EVENTS = new Set(["ZOMBIE_HIT", "ZOMBIE_KILL", "CAR_REPAIR", "CAR_REFUEL", "PICKUP", "SHOT"]);
const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let app = null;
let auth = null;
let db = null;
let initError = "";

try {
  if (cfg.apiKey && cfg.projectId) {
    app = initializeApp({
      apiKey: cfg.apiKey,
      authDomain: cfg.authDomain,
      projectId: cfg.projectId,
      storageBucket: cfg.storageBucket,
      messagingSenderId: cfg.messagingSenderId
    });
    auth = getAuth(app);
    db = cfg.databaseId ? getFirestore(app, cfg.databaseId) : getFirestore(app);
  } else {
    initError = "Missing Firebase config";
  }
} catch (err) {
  initError = String(err && err.message ? err.message : err);
}

// State
let currentUser = null;
let activeRoomCode = "";
let activeRoomData = null;
let activePlayers = [];
let unsubRoom = null;
let unsubPlayers = null;
let unsubEvents = null;
let unsubSignals = null;
let matchStartedInGame = false;
let isSyncing = false;
let seenEvents = new Set();
let seenSignals = new Set();

function clampNum(v, min, max, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeStr(v, maxLen, fallback = "") {
  const s = String(v == null ? fallback : v).trim();
  return s.length > 0 ? s.slice(0, maxLen) : fallback;
}

function safeLang(lang) {
  return VALID_LANGS.has(lang) ? lang : "ar";
}

function generateRoomCode() {
  let code = "";
  const arr = new Uint8Array(6);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < 6; i++) code += ROOM_ALPHABET[arr[i] % ROOM_ALPHABET.length];
  } else {
    for (let i = 0; i < 6; i++) code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

function t(k) {
  return typeof window.t === "function" ? window.t(k) : k;
}

function setStatusMsg(msg, isErr = false) {
  const el = document.getElementById("onlineStatus");
  if (!el) return;
  el.textContent = msg || "";
  el.classList.toggle("error", !!isErr);
}

function setConn(state) {
  if (window.DesertGameAPI && typeof window.DesertGameAPI.setConnectionState === "function") {
    window.DesertGameAPI.setConnectionState(state);
  }
}

function checkResumeButton() {
  const btn = document.getElementById("btnWebResume");
  if (!btn) return;
  try {
    btn.classList.toggle("hidden", !localStorage.getItem("desert_survival_save_v1"));
  } catch (_) {}
}

function stopRoomListeners() {
  if (unsubRoom) { try { unsubRoom(); } catch (_) {} unsubRoom = null; }
  if (unsubPlayers) { try { unsubPlayers(); } catch (_) {} unsubPlayers = null; }
  if (unsubEvents) { try { unsubEvents(); } catch (_) {} unsubEvents = null; }
  if (unsubSignals) { try { unsubSignals(); } catch (_) {} unsubSignals = null; }
  seenEvents.clear();
  seenSignals.clear();
}

function renderAuthUI() {
  const signedOutBox = document.getElementById("onlineSignedOut");
  const signedInBox = document.getElementById("onlineSignedIn");
  const userNameEl = document.getElementById("onlineUserName");
  const lobbyBox = document.getElementById("onlineLobby");
  const roomFormBox = document.getElementById("onlineRoomForms");

  if (signedOutBox) signedOutBox.classList.toggle("hidden", !!currentUser);
  if (signedInBox) signedInBox.classList.toggle("hidden", !currentUser);
  if (userNameEl && currentUser) {
    userNameEl.textContent = safeStr(currentUser.displayName || currentUser.email, 40, "Survivor");
  }
  const inRoom = !!activeRoomCode;
  if (roomFormBox) roomFormBox.classList.toggle("hidden", !currentUser || inRoom);
  if (lobbyBox) lobbyBox.classList.toggle("hidden", !currentUser || !inRoom);
}

function renderLobbyUI() {
  renderAuthUI();
  if (!activeRoomCode || !activeRoomData) return;

  const codeEl = document.getElementById("lobbyRoomCode");
  if (codeEl) codeEl.textContent = activeRoomCode;

  const metaEl = document.getElementById("lobbyRoomMeta");
  if (metaEl) {
    metaEl.textContent = `${activeRoomData.distanceKm || 5} km • ${activeRoomData.difficulty || "MEDIUM"} • ${activePlayers.length}/${activeRoomData.maxPlayers || 4}`;
  }

  const listEl = document.getElementById("lobbyPlayersList");
  if (listEl) {
    listEl.textContent = "";
    activePlayers.forEach((p) => {
      const chip = document.createElement("div");
      chip.className = "lobby-player-chip";
      const isHostBadge = p.userId === activeRoomData.hostId ? "👑 " : "👤 ";
      chip.textContent = isHostBadge + safeStr(p.displayName, 40, "Player");
      listEl.appendChild(chip);
    });
  }

  const isHost = currentUser && activeRoomData.hostId === currentUser.uid;
  const startBtn = document.getElementById("btnStartOnlineMatch");
  const waitMsg = document.getElementById("lobbyWaitingHint");
  if (startBtn) startBtn.classList.toggle("hidden", !isHost);
  if (waitMsg) waitMsg.classList.toggle("hidden", !!isHost);
}

function launchOnlineMatch() {
  if (!activeRoomCode || !activeRoomData || !currentUser || matchStartedInGame) return;
  matchStartedInGame = true;
  document.getElementById("webMenu").classList.add("hidden");
  const wq = document.getElementById("webQuality");
  const langSel = document.getElementById("webLang");
  window.DesertGameAPI.start({
    mode: "multi",
    roomCode: activeRoomCode,
    selfUid: currentUser.uid,
    selfName: safeStr(currentUser.displayName, 40, "Survivor"),
    isHost: activeRoomData.hostId === currentUser.uid,
    worldSeed: activeRoomData.worldSeed || 1337,
    language: langSel ? langSel.value : (activeRoomData.language || "ar"),
    sandQuality: wq ? wq.value : "medium",
    distanceKm: Number(activeRoomData.distanceKm || 5),
    difficulty: activeRoomData.difficulty || "MEDIUM",
    companions: 0, // Strictly NO bots in Online Multiplayer!
    resume: false
  });
  setConn("connected");
}

function attachRoomListeners(code) {
  stopRoomListeners();
  if (!db || !currentUser) return;

  const roomRef = doc(db, "rooms", code);
  unsubRoom = onSnapshot(roomRef, (snap) => {
    if (!snap.exists()) {
      setStatusMsg(t("room_closed"), true);
      activeRoomCode = "";
      activeRoomData = null;
      activePlayers = [];
      matchStartedInGame = false;
      stopRoomListeners();
      renderLobbyUI();
      return;
    }
    activeRoomData = snap.data();
    setConn("connected");
    if (matchStartedInGame) {
      window.DesertGameAPI.applyRemoteRoom(activeRoomData);
    } else {
      renderLobbyUI();
      if (activeRoomData.status === "PLAYING") {
        launchOnlineMatch();
      }
    }
  }, () => {
    setConn("reconnecting");
  });

  const playersRef = collection(db, "rooms", code, "players");
  unsubPlayers = onSnapshot(playersRef, (snap) => {
    activePlayers = snap.docs.map((d) => d.data());
    if (matchStartedInGame) {
      window.DesertGameAPI.applyRemotePlayers(activePlayers);
    } else {
      renderLobbyUI();
    }
  }, () => {
    setConn("reconnecting");
  });

  const eventsRef = collection(db, "rooms", code, "events");
  let eventsInitialized = false;
  unsubEvents = onSnapshot(eventsRef, (snap) => {
    if (!eventsInitialized) {
      snap.docs.forEach((d) => seenEvents.add(d.id));
      eventsInitialized = true;
      return;
    }
    snap.docChanges().forEach((chg) => {
      if (chg.type !== "added" || seenEvents.has(chg.doc.id)) return;
      seenEvents.add(chg.doc.id);
      const ev = chg.doc.data();
      if (ev && ev.actorUid !== currentUser.uid && matchStartedInGame) {
        window.DesertGameAPI.applyRemoteEvent(ev);
      }
    });
  }, () => {});

  const sigQ = query(collection(db, "rooms", code, "signals"), where("toUid", "==", currentUser.uid));
  unsubSignals = onSnapshot(sigQ, (snap) => {
    snap.docChanges().forEach((chg) => {
      if (chg.type !== "added" || seenSignals.has(chg.doc.id)) return;
      seenSignals.add(chg.doc.id);
      const sig = chg.doc.data();
      if (sig && window.DesertGameAPI && typeof window.DesertGameAPI.applyVoiceSignal === "function") {
        window.DesertGameAPI.applyVoiceSignal(sig);
      }
      // Best-effort cleanup of consumed signaling document
      deleteDoc(doc(db, "rooms", code, "signals", chg.doc.id)).catch(() => {});
    });
  }, () => {});
}

async function ensureUserProfile(user) {
  if (!db || !user) return;
  const uid = user.uid;
  const displayName = safeStr(user.displayName || user.email, 40, "Survivor");
  const langSel = document.getElementById("webLang");
  const language = safeLang(langSel ? langSel.value : window.currentLang);
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(userRef, {
      userId: uid,
      displayName,
      language,
      bestDistanceMeters: 0,
      totalZombieKills: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } else {
    await updateDoc(userRef, {
      displayName,
      language,
      updatedAt: serverTimestamp()
    });
  }
}

async function upsertMyPlayerDoc(code, patch = {}) {
  if (!db || !currentUser || !code) return;
  const playerRef = doc(db, "rooms", code, "players", currentUser.uid);
  const base = {
    userId: currentUser.uid,
    displayName: safeStr(currentUser.displayName, 40, "Survivor"),
    seatIndex: Math.floor(clampNum(patch.seatIndex, -1, 3, 0)),
    x: clampNum(patch.x, -50000, 50000, 0),
    y: clampNum(patch.y, -500, 500, 0),
    z: clampNum(patch.z, -50000, 50000, 0),
    yaw: clampNum(patch.yaw, -1000, 1000, 0),
    health: clampNum(patch.health, 0, 100, 100),
    weaponId: Math.floor(clampNum(patch.weaponId, 0, 4, 0)),
    shooting: !!patch.shooting,
    speaking: !!patch.speaking,
    muted: patch.muted !== false,
    alive: patch.alive !== false,
    kills: Math.floor(clampNum(patch.kills, 0, 100000, 0)),
    updatedAt: serverTimestamp()
  };
  await setDoc(playerRef, base);
}

async function handleSignIn() {
  if (!auth) {
    setStatusMsg(initError || t("online_unavailable"), true);
    return;
  }
  if (location.protocol === "file:") {
    setStatusMsg(t("online_http_note"), true);
    return;
  }
  setStatusMsg(t("signing_in"));
  try {
    const provider = new GoogleAuthProvider();
    const res = await signInWithPopup(auth, provider);
    await ensureUserProfile(res.user);
    setStatusMsg("");
  } catch (err) {
    const code = err && err.code ? err.code : "";
    if (code === "auth/popup-closed-by-user") {
      setStatusMsg("");
    } else if (code === "auth/unauthorized-domain") {
      setStatusMsg(t("online_domain_note"), true);
    } else {
      setStatusMsg(t("online_signin_err"), true);
    }
  }
}

async function handleCreateRoom() {
  if (!db || !currentUser) return;
  const langEl = document.getElementById("webLang");
  const distEl = document.getElementById("webDist");
  const diffEl = document.getElementById("webDiff");
  const maxEl = document.getElementById("webMaxPlayers");

  const language = safeLang(langEl ? langEl.value : "ar");
  const distNum = Number(distEl ? distEl.value : 5);
  const distanceKm = VALID_DISTS.has(distNum) ? distNum : 5;
  const diffRaw = diffEl ? diffEl.value : "MEDIUM";
  const difficulty = VALID_DIFFS.has(diffRaw) ? diffRaw : "MEDIUM";
  const maxPlayers = Math.floor(clampNum(maxEl ? maxEl.value : 4, 1, 4, 4));
  const worldSeed = Math.floor(1000 + Math.random() * 998999);
  const code = generateRoomCode();

  setStatusMsg(t("creating_room"));
  try {
    const roomRef = doc(db, "rooms", code);
    await setDoc(roomRef, {
      hostId: currentUser.uid,
      memberUids: [currentUser.uid],
      status: "WAITING",
      language,
      distanceKm,
      difficulty,
      maxPlayers,
      worldSeed,
      carX: 0,
      carY: 0,
      carZ: 0,
      carYaw: 0,
      carSpeed: 0,
      carHealth: 100,
      carFuel: 100,
      distanceTraveled: 0,
      nightFactor: 0,
      headlightsOn: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await upsertMyPlayerDoc(code, { seatIndex: 0 });
    activeRoomCode = code;
    activeRoomData = { hostId: currentUser.uid, memberUids: [currentUser.uid], status: "WAITING", language, distanceKm, difficulty, maxPlayers, worldSeed };
    matchStartedInGame = false;
    attachRoomListeners(code);
    renderLobbyUI();
    setStatusMsg("");
  } catch (err) {
    setStatusMsg(t("online_room_err"), true);
  }
}

async function handleJoinRoom() {
  if (!db || !currentUser) return;
  const inp = document.getElementById("inpJoinCode");
  const code = String(inp ? inp.value : "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) {
    setStatusMsg(t("invalid_room_code"), true);
    return;
  }
  setStatusMsg(t("joining_room"));
  try {
    const roomRef = doc(db, "rooms", code);
    const snap = await getDoc(roomRef);
    if (!snap.exists()) {
      setStatusMsg(t("room_not_found"), true);
      return;
    }
    const r = snap.data();
    const members = Array.isArray(r.memberUids) ? r.memberUids : [];
    if (r.status !== "WAITING" && !members.includes(currentUser.uid)) {
      setStatusMsg(t("room_already_started"), true);
      return;
    }
    if (!members.includes(currentUser.uid)) {
      if (members.length >= (r.maxPlayers || 4)) {
        setStatusMsg(t("room_full"), true);
        return;
      }
      await updateDoc(roomRef, {
        memberUids: arrayUnion(currentUser.uid),
        updatedAt: serverTimestamp()
      });
    }
    const seat = Math.min(3, Math.max(0, members.indexOf(currentUser.uid) >= 0 ? members.indexOf(currentUser.uid) : members.length));
    await upsertMyPlayerDoc(code, { seatIndex: seat });
    activeRoomCode = code;
    activeRoomData = r;
    matchStartedInGame = false;
    attachRoomListeners(code);
    renderLobbyUI();
    setStatusMsg("");
    if (r.status === "PLAYING") launchOnlineMatch();
  } catch (err) {
    setStatusMsg(t("online_room_err"), true);
  }
}

async function handleStartOnlineMatch() {
  if (!db || !currentUser || !activeRoomCode || !activeRoomData) return;
  if (activeRoomData.hostId !== currentUser.uid) return;
  try {
    await updateDoc(doc(db, "rooms", activeRoomCode), {
      status: "PLAYING",
      updatedAt: serverTimestamp()
    });
    launchOnlineMatch();
  } catch (_) {
    setStatusMsg(t("online_room_err"), true);
  }
}

async function handleLeaveRoom() {
  const code = activeRoomCode;
  const rData = activeRoomData;
  stopRoomListeners();
  activeRoomCode = "";
  activeRoomData = null;
  activePlayers = [];
  matchStartedInGame = false;
  if (window.DesertVoice) window.DesertVoice.cleanup();
  renderLobbyUI();

  if (!db || !currentUser || !code) return;
  try {
    const pRef = doc(db, "rooms", code, "players", currentUser.uid);
    await deleteDoc(pRef).catch(() => {});
    const roomRef = doc(db, "rooms", code);
    const members = rData && Array.isArray(rData.memberUids) ? rData.memberUids : [];
    if (rData && rData.hostId === currentUser.uid && members.length <= 1) {
      await deleteDoc(roomRef).catch(() => {});
    } else if (members.includes(currentUser.uid)) {
      await updateDoc(roomRef, {
        memberUids: arrayRemove(currentUser.uid),
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }
  } catch (_) {}
}

// Implement window.DesertBridge for Web multiplayer + standalone menu lifecycle
window.DesertBridge = {
  onEngineReady() {
    document.getElementById("loadingOverlay").classList.add("hidden");
    document.getElementById("webMenu").classList.remove("hidden");
    checkResumeButton();
    renderLobbyUI();
  },

  syncState(jsonStr) {
    if (!db || !currentUser || !activeRoomCode || !matchStartedInGame || isSyncing) return;
    let s;
    try { s = JSON.parse(jsonStr); } catch (_) { return; }
    isSyncing = true;
    const pRef = doc(db, "rooms", activeRoomCode, "players", currentUser.uid);
    const roomRef = doc(db, "rooms", activeRoomCode);

    const pWrite = setDoc(pRef, {
      userId: currentUser.uid,
      displayName: safeStr(currentUser.displayName, 40, "Survivor"),
      seatIndex: Math.floor(clampNum(s.seatIndex, -1, 3, 0)),
      x: clampNum(s.x, -50000, 50000, 0),
      y: clampNum(s.y, -500, 500, 0),
      z: clampNum(s.z, -50000, 50000, 0),
      yaw: clampNum(s.yaw, -1000, 1000, 0),
      health: clampNum(s.health, 0, 100, 100),
      weaponId: Math.floor(clampNum(s.weaponId, 0, 4, 0)),
      shooting: !!s.shooting,
      speaking: !!s.speaking,
      muted: !!s.muted,
      alive: s.alive !== false,
      kills: Math.floor(clampNum(s.kills, 0, 100000, 0)),
      updatedAt: serverTimestamp()
    });

    const isDriverOrHost = !!s.isHost || s.seatIndex === 0;
    const rWrite = isDriverOrHost ? updateDoc(roomRef, {
      carX: clampNum(s.carX, -50000, 50000, 0),
      carY: clampNum(s.carY, -500, 500, 0),
      carZ: clampNum(s.carZ, -50000, 50000, 0),
      carYaw: clampNum(s.carYaw, -1000, 1000, 0),
      carSpeed: clampNum(s.carSpeed, -100, 200, 0),
      carHealth: clampNum(s.carHealth, 0, 100, 100),
      carFuel: clampNum(s.carFuel, 0, 100, 100),
      distanceTraveled: clampNum(s.distanceTraveled, 0, 50000, 0),
      nightFactor: clampNum(s.nightFactor, 0, 1, 0),
      headlightsOn: !!s.headlightsOn,
      updatedAt: serverTimestamp()
    }) : Promise.resolve();

    Promise.allSettled([pWrite, rWrite]).then((res) => {
      const anyErr = res.some((r) => r.status === "rejected");
      setConn(anyErr ? "reconnecting" : "connected");
      isSyncing = false;
    });
  },

  sendGameEvent(jsonStr) {
    if (!db || !currentUser || !activeRoomCode) return;
    let ev;
    try { ev = JSON.parse(jsonStr); } catch (_) { return; }
    if (!VALID_EVENTS.has(ev.eventType)) return;
    addDoc(collection(db, "rooms", activeRoomCode, "events"), {
      actorUid: currentUser.uid,
      eventType: ev.eventType,
      targetId: safeStr(ev.targetId, 64, "target"),
      value: clampNum(ev.value, -1000, 10000, 0),
      x: clampNum(ev.x, -50000, 50000, 0),
      z: clampNum(ev.z, -50000, 50000, 0),
      createdAt: serverTimestamp()
    }).catch(() => {});
  },

  sendVoiceSignal(jsonStr) {
    if (!db || !currentUser || !activeRoomCode) return;
    let sig;
    try { sig = JSON.parse(jsonStr); } catch (_) { return; }
    if (!sig.toUid || sig.toUid === currentUser.uid) return;
    if (!["offer", "answer", "ice"].includes(sig.kind)) return;
    const payload = {
      fromUid: currentUser.uid,
      toUid: safeStr(sig.toUid, 128),
      kind: sig.kind,
      createdAt: serverTimestamp()
    };
    if (sig.sdp) payload.sdp = String(sig.sdp).slice(0, 16000);
    if (sig.candidate) payload.candidate = String(sig.candidate).slice(0, 2000);
    if (sig.sdpMid != null) payload.sdpMid = String(sig.sdpMid).slice(0, 64);
    if (sig.sdpMLineIndex != null) payload.sdpMLineIndex = Math.floor(clampNum(sig.sdpMLineIndex, 0, 32, 0));
    addDoc(collection(db, "rooms", activeRoomCode, "signals"), payload).catch(() => {});
  },

  onMatchEnded(jsonStr) {
    let info;
    try { info = JSON.parse(jsonStr); } catch (_) { return; }
    if (db && currentUser && activeRoomCode && info.mode === "multi" && activeRoomData && activeRoomData.hostId === currentUser.uid) {
      updateDoc(doc(db, "rooms", activeRoomCode), {
        status: info.won ? "WON" : "LOST",
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }
    if (db && currentUser) {
      const userRef = doc(db, "users", currentUser.uid);
      getDoc(userRef).then((snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const nextBest = Math.max(Number(d.bestDistanceMeters || 0), Math.floor(clampNum(info.distance, 0, 1000000, 0)));
        const nextKills = Math.min(10000000, Number(d.totalZombieKills || 0) + Math.floor(clampNum(info.kills, 0, 100000, 0)));
        updateDoc(userRef, {
          bestDistanceMeters: nextBest,
          totalZombieKills: nextKills,
          updatedAt: serverTimestamp()
        }).catch(() => {});
      }).catch(() => {});
    }
  },

  exitToMenu() {
    document.getElementById("hud").classList.add("hidden");
    document.getElementById("pauseModal").classList.add("hidden");
    document.getElementById("endModal").classList.add("hidden");
    document.getElementById("webMenu").classList.remove("hidden");
    if (activeRoomCode) handleLeaveRoom();
    checkResumeButton();
    renderLobbyUI();
  },

  requestMicPermission() {
    // Web browsers request mic permission automatically inside getUserMedia().
  }
};

// Wire Web Menu tabs & online buttons once DOM is ready
function wireWebMenuUI() {
  const tabSingle = document.getElementById("tabSingle");
  const tabOnline = document.getElementById("tabOnline");
  const panelSingle = document.getElementById("panelSingle");
  const panelOnline = document.getElementById("panelOnline");
  const rowCompanions = document.getElementById("rowCompanions");
  const rowMaxPlayers = document.getElementById("rowMaxPlayers");

  const setTab = (which) => {
    const isOnline = which === "online";
    if (tabSingle) tabSingle.classList.toggle("active", !isOnline);
    if (tabOnline) tabOnline.classList.toggle("active", isOnline);
    if (panelSingle) panelSingle.classList.toggle("hidden", isOnline);
    if (panelOnline) panelOnline.classList.toggle("hidden", !isOnline);
    if (rowCompanions) rowCompanions.classList.toggle("hidden", isOnline);
    if (rowMaxPlayers) rowMaxPlayers.classList.toggle("hidden", !isOnline);
    setStatusMsg("");
  };

  if (tabSingle) tabSingle.addEventListener("click", () => setTab("single"));
  if (tabOnline) tabOnline.addEventListener("click", () => setTab("online"));

  const btnSignIn = document.getElementById("btnGoogleSignIn");
  if (btnSignIn) btnSignIn.addEventListener("click", handleSignIn);

  const btnSignOut = document.getElementById("btnGoogleSignOut");
  if (btnSignOut) {
    btnSignOut.addEventListener("click", async () => {
      if (activeRoomCode) await handleLeaveRoom();
      if (auth) await signOut(auth).catch(() => {});
    });
  }

  const btnCreate = document.getElementById("btnCreateRoom");
  if (btnCreate) btnCreate.addEventListener("click", handleCreateRoom);

  const btnJoin = document.getElementById("btnJoinRoom");
  if (btnJoin) btnJoin.addEventListener("click", handleJoinRoom);

  const inpCode = document.getElementById("inpJoinCode");
  if (inpCode) {
    inpCode.addEventListener("input", () => {
      inpCode.value = inpCode.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    });
  }

  const btnCopy = document.getElementById("btnCopyRoomCode");
  if (btnCopy) {
    btnCopy.addEventListener("click", async () => {
      if (!activeRoomCode) return;
      try {
        await navigator.clipboard.writeText(activeRoomCode);
        setStatusMsg(t("room_copied"));
      } catch (_) {
        setStatusMsg(activeRoomCode);
      }
    });
  }

  const btnStart = document.getElementById("btnStartOnlineMatch");
  if (btnStart) btnStart.addEventListener("click", handleStartOnlineMatch);

  const btnLeave = document.getElementById("btnLeaveRoom");
  if (btnLeave) btnLeave.addEventListener("click", handleLeaveRoom);

  window.addEventListener("online", () => { if (matchStartedInGame) setConn("connected"); });
  window.addEventListener("offline", () => { if (matchStartedInGame) setConn("failed"); });

  if (auth) {
    onAuthStateChanged(auth, (user) => {
      currentUser = user || null;
      renderLobbyUI();
    });
  } else {
    renderLobbyUI();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", wireWebMenuUI);
} else {
  wireWebMenuUI();
}
