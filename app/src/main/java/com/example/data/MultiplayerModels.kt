package com.example.data

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "Survivor",
    val language: String = "ar",
    val bestDistanceMeters: Long = 0L,
    val totalZombieKills: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class GameRoom(
    @DocumentId val code: String = "",
    val hostId: String = "",
    val memberUids: List<String> = emptyList(),
    val status: String = "WAITING",
    val language: String = "ar",
    val distanceKm: Long = 5L,
    val difficulty: String = "MEDIUM",
    val maxPlayers: Long = 4L,
    val worldSeed: Long = 1337L,
    val carX: Double = 0.0,
    val carY: Double = 0.0,
    val carZ: Double = 0.0,
    val carYaw: Double = 0.0,
    val carSpeed: Double = 0.0,
    val carHealth: Double = 100.0,
    val carFuel: Double = 100.0,
    val distanceTraveled: Double = 0.0,
    val nightFactor: Double = 0.0,
    val headlightsOn: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class RoomPlayer(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "Player",
    val seatIndex: Long = 0L,
    val x: Double = 0.0,
    val y: Double = 0.0,
    val z: Double = 0.0,
    val yaw: Double = 0.0,
    val health: Double = 100.0,
    val weaponId: Long = 0L,
    val shooting: Boolean = false,
    val speaking: Boolean = false,
    val muted: Boolean = true,
    val alive: Boolean = true,
    val kills: Long = 0L,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class RoomEvent(
    @DocumentId val id: String = "",
    val actorUid: String = "",
    val eventType: String = "ZOMBIE_KILL",
    val targetId: String = "",
    val value: Double = 0.0,
    val x: Double = 0.0,
    val z: Double = 0.0,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class VoiceSignal(
    @DocumentId val id: String = "",
    val fromUid: String = "",
    val toUid: String = "",
    val kind: String = "offer",
    val sdp: String? = null,
    val candidate: String? = null,
    val sdpMid: String? = null,
    val sdpMLineIndex: Long? = null,
    @ServerTimestamp val createdAt: Timestamp? = null
)

data class GameLaunchConfig(
    val mode: String = "single", // "single" | "multi"
    val roomCode: String = "",
    val selfUid: String = "local_player",
    val selfName: String = "Survivor",
    val hostFlag: Boolean = true,
    val worldSeed: Long = 1337L,
    val distanceKm: Int = 5,
    val difficulty: String = "MEDIUM",
    val language: String = "ar",
    val sandQuality: String = "high",
    val controlMode: String = "touch",
    val themeMode: String = "dark",
    val companions: Int = 3,
    val resume: Boolean = false
)
