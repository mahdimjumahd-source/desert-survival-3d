const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";
const EVE_UID = "eve_789";
const ROOM_CODE = "DSR3D1";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validRoomPayload(hostUid, overrides = {}) {
  const now = new Date(Date.now() - 1000);
  return {
    hostId: hostUid,
    memberUids: [hostUid],
    status: "WAITING",
    language: "ar",
    distanceKm: 5,
    difficulty: "MEDIUM",
    maxPlayers: 4,
    worldSeed: 123456,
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
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function validPlayerPayload(uid, overrides = {}) {
  return {
    userId: uid,
    displayName: "Mahdi",
    seatIndex: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    health: 100,
    weaponId: 0,
    shooting: false,
    speaking: false,
    muted: false,
    alive: true,
    kills: 0,
    updatedAt: new Date(Date.now() - 1000),
    ...overrides,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated users cannot access profiles or rooms", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(db.collection("users").doc(ALICE_UID).get());
  await assertFails(db.collection("rooms").doc(ROOM_CODE).get());
  await assertFails(db.collection("rooms").doc(ROOM_CODE).set(validRoomPayload(ALICE_UID)));
});

test("User profile is strictly isolated per owner", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 1000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice",
      language: "ar",
      bestDistanceMeters: 500,
      totalZombieKills: 12,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(
    bobDb.collection("users").doc(ALICE_UID).update({
      displayName: "Hijacked",
      updatedAt: now,
    })
  );
});

test("Host creates 6-char room, friend joins, players & signals sync, non-member blocked", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const eveDb = testEnv.authenticatedContext(EVE_UID).firestore();

  await assertSucceeds(aliceDb.collection("rooms").doc(ROOM_CODE).set(validRoomPayload(ALICE_UID)));

  // Reject invalid room code length
  await assertFails(aliceDb.collection("rooms").doc("BAD").set(validRoomPayload(ALICE_UID)));

  // Bob joins waiting room
  await assertSucceeds(
    bobDb.collection("rooms").doc(ROOM_CODE).update({
      memberUids: [ALICE_UID, BOB_UID],
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Scoped room list succeeds, unfiltered fails
  await assertSucceeds(
    aliceDb.collection("rooms").where("memberUids", "array-contains", ALICE_UID).get()
  );
  await assertFails(aliceDb.collection("rooms").get());

  // Players write own state
  await assertSucceeds(
    aliceDb.collection("rooms").doc(ROOM_CODE).collection("players").doc(ALICE_UID).set(validPlayerPayload(ALICE_UID))
  );
  await assertSucceeds(
    bobDb.collection("rooms").doc(ROOM_CODE).collection("players").doc(BOB_UID).set(validPlayerPayload(BOB_UID, { seatIndex: 1 }))
  );

  // Eve (non-member) cannot read room players
  await assertFails(eveDb.collection("rooms").doc(ROOM_CODE).collection("players").get());

  // Alice sends WebRTC offer to Bob
  await assertSucceeds(
    aliceDb.collection("rooms").doc(ROOM_CODE).collection("signals").doc("sig_1").set({
      fromUid: ALICE_UID,
      toUid: BOB_UID,
      kind: "offer",
      sdp: "v=0...",
      createdAt: new Date(Date.now() - 500),
    })
  );

  // Bob queries his incoming signals
  await assertSucceeds(
    bobDb.collection("rooms").doc(ROOM_CODE).collection("signals").where("toUid", "==", BOB_UID).get()
  );

  // Eve cannot read Bob's WebRTC signal
  await assertFails(
    eveDb.collection("rooms").doc(ROOM_CODE).collection("signals").doc("sig_1").get()
  );
});

test("Terminal state WON locks further room updates", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  await assertSucceeds(aliceDb.collection("rooms").doc(ROOM_CODE).set(validRoomPayload(ALICE_UID)));
  await assertSucceeds(
    aliceDb.collection("rooms").doc(ROOM_CODE).update({
      status: "WON",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    aliceDb.collection("rooms").doc(ROOM_CODE).update({
      carHealth: 50,
      updatedAt: new Date(Date.now() - 200),
    })
  );
});
