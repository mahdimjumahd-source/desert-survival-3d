package com.example.data

import android.content.Context
import com.example.R
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import kotlin.random.Random

class MultiplayerRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String =
        auth.currentUser?.uid
            ?: throw IllegalStateException("User must be signed in with Google before accessing Firestore.")

    private fun generateRoomCode(): String {
        val alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        return buildString {
            repeat(6) { append(alphabet[Random.nextInt(alphabet.length)]) }
        }
    }

    suspend fun ensureUserProfile(displayName: String, language: String): Result<Unit> {
        var docPath = "users/${auth.currentUser?.uid ?: "unauth"}"
        return try {
            val uid = requireUserId()
            val safeName = displayName.trim().ifBlank { "Survivor" }.take(40)
            val safeLang = if (language in setOf("ar", "en", "zh", "es", "ru", "fr", "tr")) language else "ar"
            val docRef = db.collection("users").document(uid)
            docPath = docRef.path
            val snap = docRef.get().await()
            if (!snap.exists()) {
                docRef.set(
                    mapOf(
                        "userId" to uid,
                        "displayName" to safeName,
                        "language" to safeLang,
                        "bestDistanceMeters" to 0L,
                        "totalZombieKills" to 0L,
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                docRef.update(
                    mapOf(
                        "displayName" to safeName,
                        "language" to safeLang,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun createRoom(
        displayName: String,
        language: String,
        distanceKm: Int,
        difficulty: String,
        maxPlayers: Int
    ): Result<String> {
        var docPath = "rooms"
        return try {
            val uid = requireUserId()
            val code = generateRoomCode()
            val safeDist = if (distanceKm in listOf(5, 10, 20)) distanceKm else 5
            val safeDiff = if (difficulty in listOf("EASY", "MEDIUM", "HARD")) difficulty else "MEDIUM"
            val safeMax = maxPlayers.coerceIn(1, 4)
            val safeLang = if (language in setOf("ar", "en", "zh", "es", "ru", "fr", "tr")) language else "ar"
            val seed = Random.nextInt(1000, 999999)

            val roomRef = db.collection("rooms").document(code)
            docPath = roomRef.path
            roomRef.set(
                mapOf(
                    "hostId" to uid,
                    "memberUids" to listOf(uid),
                    "status" to "WAITING",
                    "language" to safeLang,
                    "distanceKm" to safeDist.toLong(),
                    "difficulty" to safeDiff,
                    "maxPlayers" to safeMax.toLong(),
                    "worldSeed" to seed.toLong(),
                    "carX" to 0.0,
                    "carY" to 0.0,
                    "carZ" to 0.0,
                    "carYaw" to 0.0,
                    "carSpeed" to 0.0,
                    "carHealth" to 100.0,
                    "carFuel" to 100.0,
                    "distanceTraveled" to 0.0,
                    "nightFactor" to 0.0,
                    "headlightsOn" to false,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            upsertPlayerState(
                roomCode = code,
                displayName = displayName,
                seatIndex = 0,
                x = 0.0, y = 0.0, z = 0.0, yaw = 0.0,
                health = 100.0, weaponId = 0,
                shooting = false, speaking = false, muted = true,
                alive = true, kills = 0
            )
            Result.success(code)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun joinRoom(rawCode: String, displayName: String): Result<GameRoom> {
        val code = rawCode.trim().uppercase()
        var docPath = "rooms/$code"
        return try {
            val uid = requireUserId()
            require(code.length == 6 && code.all { it in 'A'..'Z' || it in '0'..'9' }) {
                "Invalid 6-character room code."
            }
            val roomRef = db.collection("rooms").document(code)
            docPath = roomRef.path
            val snap = roomRef.get().await()
            val room = snap.toObject(GameRoom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                ?: throw IllegalStateException("Room not found.")
            if (room.status != "WAITING" && uid !in room.memberUids) {
                throw IllegalStateException("Room already started.")
            }
            if (uid !in room.memberUids) {
                if (room.memberUids.size >= room.maxPlayers.toInt()) {
                    throw IllegalStateException("Room is full.")
                }
                roomRef.update(
                    mapOf(
                        "memberUids" to (room.memberUids + uid).distinct(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            val seat = room.memberUids.indexOf(uid).let { if (it >= 0) it else room.memberUids.size.coerceAtMost(3) }
            upsertPlayerState(
                roomCode = code,
                displayName = displayName,
                seatIndex = seat,
                x = room.carX, y = room.carY, z = room.carZ, yaw = room.carYaw,
                health = 100.0, weaponId = 0,
                shooting = false, speaking = false, muted = true,
                alive = true, kills = 0
            )
            val updated = roomRef.get().await()
                .toObject(GameRoom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: room
            Result.success(updated)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun startMatch(roomCode: String): Result<Unit> {
        val docPath = "rooms/$roomCode"
        return try {
            requireUserId()
            db.collection("rooms").document(roomCode).update(
                mapOf(
                    "status" to "PLAYING",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun leaveRoom(roomCode: String): Result<Unit> {
        val docPath = "rooms/$roomCode"
        return try {
            val uid = requireUserId()
            val roomRef = db.collection("rooms").document(roomCode)
            val snap = roomRef.get().await()
            val room = snap.toObject(GameRoom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            if (room != null) {
                val remaining = room.memberUids.filter { it != uid }
                if (remaining.isEmpty() && room.hostId == uid) {
                    roomRef.delete().await()
                } else if (remaining.isNotEmpty() && uid in room.memberUids) {
                    roomRef.update(
                        mapOf(
                            "memberUids" to remaining,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docPath)
            Result.failure(e)
        }
    }

    fun observeRoom(roomCode: String): Flow<GameRoom?> = flow {
        val uid = requireUserId()
        val path = "rooms/$roomCode"
        emitAll(
            db.collection("rooms").document(roomCode).snapshots()
                .map { it.toObject(GameRoom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                    if (auth.currentUser?.uid == uid) handleFirestoreError(fe ?: error, OperationType.GET, path)
                    throw error
                }
        )
    }

    fun observePlayers(roomCode: String): Flow<List<RoomPlayer>> = flow {
        val uid = requireUserId()
        val path = "rooms/$roomCode/players"
        emitAll(
            db.collection("rooms").document(roomCode).collection("players").snapshots()
                .map { it.toObjects(RoomPlayer::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                    if (auth.currentUser?.uid == uid) handleFirestoreError(fe ?: error, OperationType.LIST, path)
                    throw error
                }
        )
    }

    fun observeEvents(roomCode: String): Flow<List<RoomEvent>> = flow {
        val uid = requireUserId()
        val path = "rooms/$roomCode/events"
        emitAll(
            db.collection("rooms").document(roomCode).collection("events").snapshots()
                .map { it.toObjects(RoomEvent::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                    if (auth.currentUser?.uid == uid) handleFirestoreError(fe ?: error, OperationType.LIST, path)
                    throw error
                }
        )
    }

    fun observeVoiceSignals(roomCode: String): Flow<List<VoiceSignal>> = flow {
        val uid = requireUserId()
        val path = "rooms/$roomCode/signals"
        emitAll(
            db.collection("rooms").document(roomCode).collection("signals")
                .whereEqualTo("toUid", uid)
                .snapshots()
                .map { it.toObjects(VoiceSignal::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                    if (auth.currentUser?.uid == uid) handleFirestoreError(fe ?: error, OperationType.LIST, path)
                    throw error
                }
        )
    }

    suspend fun syncCarState(
        roomCode: String,
        carX: Double, carY: Double, carZ: Double,
        carYaw: Double, carSpeed: Double,
        carHealth: Double, carFuel: Double,
        distanceTraveled: Double, nightFactor: Double,
        headlightsOn: Boolean
    ): Result<Unit> {
        val path = "rooms/$roomCode"
        return try {
            requireUserId()
            db.collection("rooms").document(roomCode).update(
                mapOf(
                    "carX" to carX.coerceIn(-50000.0, 50000.0),
                    "carY" to carY.coerceIn(-500.0, 500.0),
                    "carZ" to carZ.coerceIn(-50000.0, 50000.0),
                    "carYaw" to carYaw.coerceIn(-1000.0, 1000.0),
                    "carSpeed" to carSpeed.coerceIn(-100.0, 200.0),
                    "carHealth" to carHealth.coerceIn(0.0, 100.0),
                    "carFuel" to carFuel.coerceIn(0.0, 100.0),
                    "distanceTraveled" to distanceTraveled.coerceIn(0.0, 50000.0),
                    "nightFactor" to nightFactor.coerceIn(0.0, 1.0),
                    "headlightsOn" to headlightsOn,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun upsertPlayerState(
        roomCode: String,
        displayName: String,
        seatIndex: Int,
        x: Double, y: Double, z: Double, yaw: Double,
        health: Double, weaponId: Int,
        shooting: Boolean, speaking: Boolean, muted: Boolean,
        alive: Boolean, kills: Int
    ): Result<Unit> {
        val uid = auth.currentUser?.uid ?: return Result.failure(IllegalStateException("Unauthenticated"))
        val path = "rooms/$roomCode/players/$uid"
        return try {
            val payload = mapOf(
                "userId" to uid,
                "displayName" to displayName.trim().ifBlank { "Player" }.take(40),
                "seatIndex" to seatIndex.coerceIn(-1, 3).toLong(),
                "x" to x.coerceIn(-50000.0, 50000.0),
                "y" to y.coerceIn(-500.0, 500.0),
                "z" to z.coerceIn(-50000.0, 50000.0),
                "yaw" to yaw.coerceIn(-1000.0, 1000.0),
                "health" to health.coerceIn(0.0, 100.0),
                "weaponId" to weaponId.coerceIn(0, 4).toLong(),
                "shooting" to shooting,
                "speaking" to speaking,
                "muted" to muted,
                "alive" to alive,
                "kills" to kills.coerceIn(0, 100000).toLong(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("rooms").document(roomCode).collection("players").document(uid)
                .set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun postEvent(
        roomCode: String,
        eventType: String,
        targetId: String,
        value: Double,
        x: Double,
        z: Double
    ): Result<Unit> {
        val path = "rooms/$roomCode/events"
        return try {
            val uid = requireUserId()
            db.collection("rooms").document(roomCode).collection("events").document().set(
                mapOf(
                    "actorUid" to uid,
                    "eventType" to eventType,
                    "targetId" to targetId.take(64),
                    "value" to value.coerceIn(-1000.0, 10000.0),
                    "x" to x.coerceIn(-50000.0, 50000.0),
                    "z" to z.coerceIn(-50000.0, 50000.0),
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun sendVoiceSignal(
        roomCode: String,
        toUid: String,
        kind: String,
        sdp: String? = null,
        candidate: String? = null,
        sdpMid: String? = null,
        sdpMLineIndex: Int? = null
    ): Result<Unit> {
        val path = "rooms/$roomCode/signals"
        return try {
            val uid = requireUserId()
            val payload = mapOf(
                "fromUid" to uid,
                "toUid" to toUid,
                "kind" to kind,
                "sdp" to sdp?.take(16000),
                "candidate" to candidate?.take(2000),
                "sdpMid" to sdpMid?.take(64),
                "sdpMLineIndex" to sdpMLineIndex?.coerceIn(0, 32)?.toLong(),
                "createdAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }
            db.collection("rooms").document(roomCode).collection("signals").document().set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun finishRoom(roomCode: String, won: Boolean): Result<Unit> {
        val path = "rooms/$roomCode"
        return try {
            requireUserId()
            db.collection("rooms").document(roomCode).update(
                mapOf(
                    "status" to if (won) "WON" else "LOST",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteSignal(roomCode: String, signalId: String) {
        if (signalId.isBlank()) return
        try {
            db.collection("rooms").document(roomCode).collection("signals").document(signalId).delete().await()
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }
}
