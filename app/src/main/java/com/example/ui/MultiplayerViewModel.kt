package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.GameRoom
import com.example.data.MultiplayerRepository
import com.example.data.RoomEvent
import com.example.data.RoomPlayer
import com.example.data.VoiceSignal
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch
import org.json.JSONObject

enum class ConnectionState { CONNECTED, RECONNECTING, FAILED }

data class MultiplayerUiState(
    val activeRoomCode: String = "",
    val room: GameRoom? = null,
    val players: List<RoomPlayer> = emptyList(),
    val latestEvent: RoomEvent? = null,
    val latestSignal: VoiceSignal? = null,
    val connection: ConnectionState = ConnectionState.CONNECTED,
    val busy: Boolean = false,
    val error: String? = null
)

class MultiplayerViewModel(
    private val repo: MultiplayerRepository,
    val currentUserId: String,
    val displayName: String
) : ViewModel() {
    private val _state = MutableStateFlow(MultiplayerUiState())
    val state: StateFlow<MultiplayerUiState> = _state.asStateFlow()

    private var roomJob: Job? = null
    private var playersJob: Job? = null
    private var eventsJob: Job? = null
    private var signalsJob: Job? = null
    private val handledSignalIds = mutableSetOf<String>()

    fun ensureProfile(language: String) {
        viewModelScope.launch { repo.ensureUserProfile(displayName, language) }
    }

    fun clearError() {
        _state.value = _state.value.copy(error = null)
    }

    fun createRoom(language: String, distanceKm: Int, difficulty: String, maxPlayers: Int) {
        viewModelScope.launch {
            _state.value = _state.value.copy(busy = true, error = null)
            val res = repo.createRoom(displayName, language, distanceKm, difficulty, maxPlayers)
            res.onSuccess { code ->
                attachRoomListeners(code)
                _state.value = _state.value.copy(busy = false, activeRoomCode = code, connection = ConnectionState.CONNECTED)
            }.onFailure { err ->
                _state.value = _state.value.copy(busy = false, error = err.message ?: "Failed to create room", connection = ConnectionState.FAILED)
            }
        }
    }

    fun joinRoom(code: String) {
        viewModelScope.launch {
            _state.value = _state.value.copy(busy = true, error = null)
            val normalized = code.trim().uppercase()
            val res = repo.joinRoom(normalized, displayName)
            res.onSuccess { room ->
                attachRoomListeners(normalized)
                _state.value = _state.value.copy(busy = false, activeRoomCode = normalized, room = room, connection = ConnectionState.CONNECTED)
            }.onFailure { err ->
                _state.value = _state.value.copy(busy = false, error = err.message ?: "Could not join room", connection = ConnectionState.FAILED)
            }
        }
    }

    fun startMatch() {
        val code = _state.value.activeRoomCode
        if (code.isBlank()) return
        viewModelScope.launch {
            val res = repo.startMatch(code)
            res.onFailure { _state.value = _state.value.copy(error = it.message) }
        }
    }

    fun leaveRoom() {
        val code = _state.value.activeRoomCode
        stopListeners()
        _state.value = MultiplayerUiState()
        if (code.isNotBlank()) {
            viewModelScope.launch { repo.leaveRoom(code) }
        }
    }

    fun syncFromGameBridge(jsonStr: String) {
        val code = _state.value.activeRoomCode
        if (code.isBlank()) return
        viewModelScope.launch {
            try {
                val obj = JSONObject(jsonStr)
                val isHostOrDriver = obj.optBoolean("isHost", false) || obj.optInt("seatIndex", -1) == 0
                if (isHostOrDriver) {
                    repo.syncCarState(
                        roomCode = code,
                        carX = obj.optDouble("carX", 0.0),
                        carY = obj.optDouble("carY", 0.0),
                        carZ = obj.optDouble("carZ", 0.0),
                        carYaw = obj.optDouble("carYaw", 0.0),
                        carSpeed = obj.optDouble("carSpeed", 0.0),
                        carHealth = obj.optDouble("carHealth", 100.0),
                        carFuel = obj.optDouble("carFuel", 100.0),
                        distanceTraveled = obj.optDouble("distanceTraveled", 0.0),
                        nightFactor = obj.optDouble("nightFactor", 0.0),
                        headlightsOn = obj.optBoolean("headlightsOn", false)
                    )
                }
                repo.upsertPlayerState(
                    roomCode = code,
                    displayName = displayName,
                    seatIndex = obj.optInt("seatIndex", 0),
                    x = obj.optDouble("x", 0.0),
                    y = obj.optDouble("y", 0.0),
                    z = obj.optDouble("z", 0.0),
                    yaw = obj.optDouble("yaw", 0.0),
                    health = obj.optDouble("health", 100.0),
                    weaponId = obj.optInt("weaponId", 0),
                    shooting = obj.optBoolean("shooting", false),
                    speaking = obj.optBoolean("speaking", false),
                    muted = obj.optBoolean("muted", true),
                    alive = obj.optBoolean("alive", true),
                    kills = obj.optInt("kills", 0)
                )
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w("MPVM", "Sync parse failed", e)
            }
        }
    }

    fun sendGameEventFromBridge(jsonStr: String) {
        val code = _state.value.activeRoomCode
        if (code.isBlank()) return
        viewModelScope.launch {
            try {
                val obj = JSONObject(jsonStr)
                repo.postEvent(
                    roomCode = code,
                    eventType = obj.optString("eventType", "ZOMBIE_KILL"),
                    targetId = obj.optString("targetId", ""),
                    value = obj.optDouble("value", 0.0),
                    x = obj.optDouble("x", 0.0),
                    z = obj.optDouble("z", 0.0)
                )
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
            }
        }
    }

    fun sendVoiceSignalFromBridge(jsonStr: String) {
        val code = _state.value.activeRoomCode
        if (code.isBlank()) return
        viewModelScope.launch {
            try {
                val obj = JSONObject(jsonStr)
                val toUid = obj.optString("toUid", "")
                val kind = obj.optString("kind", "")
                if (toUid.isBlank() || kind.isBlank()) return@launch
                repo.sendVoiceSignal(
                    roomCode = code,
                    toUid = toUid,
                    kind = kind,
                    sdp = obj.optString("sdp", "").takeIf { it.isNotEmpty() },
                    candidate = obj.optString("candidate", "").takeIf { it.isNotEmpty() },
                    sdpMid = obj.optString("sdpMid", "").takeIf { it.isNotEmpty() },
                    sdpMLineIndex = if (obj.has("sdpMLineIndex")) obj.optInt("sdpMLineIndex", 0) else null
                )
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
            }
        }
    }

    fun finishMatch(won: Boolean) {
        val code = _state.value.activeRoomCode
        if (code.isBlank()) return
        viewModelScope.launch { repo.finishRoom(code, won) }
    }

    private fun attachRoomListeners(code: String) {
        stopListeners()
        handledSignalIds.clear()

        roomJob = viewModelScope.launch {
            repo.observeRoom(code)
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                    _state.value = _state.value.copy(connection = ConnectionState.RECONNECTING, error = (fe ?: error).message)
                }
                .collect { room ->
                    _state.value = _state.value.copy(room = room, connection = ConnectionState.CONNECTED)
                }
        }

        playersJob = viewModelScope.launch {
            repo.observePlayers(code)
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                    _state.value = _state.value.copy(connection = ConnectionState.RECONNECTING)
                }
                .collect { list ->
                    _state.value = _state.value.copy(players = list)
                }
        }

        eventsJob = viewModelScope.launch {
            repo.observeEvents(code)
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                }
                .collect { list ->
                    val latest = list.maxByOrNull { it.createdAt?.seconds ?: 0L }
                    if (latest != null) _state.value = _state.value.copy(latestEvent = latest)
                }
        }

        signalsJob = viewModelScope.launch {
            repo.observeVoiceSignals(code)
                .catch { error ->
                    val fe = generateSequence(error) { it.cause }.filterIsInstance<FirebaseFirestoreException>().firstOrNull()
                    if (fe == null && error is CancellationException) throw error
                }
                .collect { list ->
                    list.forEach { sig ->
                        if (sig.id.isNotBlank() && handledSignalIds.add(sig.id)) {
                            _state.value = _state.value.copy(latestSignal = sig)
                            repo.deleteSignal(code, sig.id)
                        }
                    }
                }
        }
    }

    private fun stopListeners() {
        roomJob?.cancel()
        playersJob?.cancel()
        eventsJob?.cancel()
        signalsJob?.cancel()
        roomJob = null
        playersJob = null
        eventsJob = null
        signalsJob = null
    }

    override fun onCleared() {
        stopListeners()
        super.onCleared()
    }
}
