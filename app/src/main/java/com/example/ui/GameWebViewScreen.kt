package com.example.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.example.data.GameLaunchConfig
import com.example.data.GameRoom
import com.example.data.RoomEvent
import com.example.data.RoomPlayer
import com.example.data.VoiceSignal
import org.json.JSONArray
import org.json.JSONObject

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun GameWebViewScreen(
    config: GameLaunchConfig,
    roomState: GameRoom?,
    remotePlayers: List<RoomPlayer>,
    latestEvent: RoomEvent?,
    latestSignal: VoiceSignal?,
    connectionState: ConnectionState,
    onSyncState: (String) -> Unit,
    onSendEvent: (String) -> Unit,
    onSendVoiceSignal: (String) -> Unit,
    onMatchEnded: (won: Boolean, distance: Int, kills: Int, score: Int, mode: String) -> Unit,
    onExitToMenu: () -> Unit,
    onMicDenied: () -> Unit
) {
    val context = LocalContext.current
    val mainHandler = remember { Handler(Looper.getMainLooper()) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var engineReady by remember { mutableStateOf(false) }
    var pendingWebPermission by remember { mutableStateOf<PermissionRequest?>(null) }

    val micLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val req = pendingWebPermission
        pendingWebPermission = null
        if (granted) {
            req?.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
        } else {
            req?.deny()
            onMicDenied()
        }
    }

    BackHandler { onExitToMenu() }

    // Helper to safely push JSON payload into JS
    fun evalJs(script: String) {
        val wv = webViewRef ?: return
        mainHandler.post { wv.evaluateJavascript(script, null) }
    }

    // Launch match once WebView engine reports ready
    LaunchedEffect(engineReady, config) {
        if (!engineReady) return@LaunchedEffect
        val cfgJson = JSONObject().apply {
            put("mode", config.mode)
            put("roomCode", config.roomCode)
            put("selfUid", config.selfUid)
            put("selfName", config.selfName)
            put("isHost", config.hostFlag)
            put("worldSeed", config.worldSeed)
            put("distanceKm", config.distanceKm)
            put("difficulty", config.difficulty)
            put("language", config.language)
            put("sandQuality", config.sandQuality)
            put("controlMode", config.controlMode)
            put("themeMode", config.themeMode)
            put("companions", config.companions)
            put("resume", config.resume)
        }
        evalJs("window.DesertGameAPI && window.DesertGameAPI.start($cfgJson);")
    }

    // Push connection state indicator to HUD
    LaunchedEffect(engineReady, connectionState) {
        if (!engineReady || config.mode != "multi") return@LaunchedEffect
        val s = when (connectionState) {
            ConnectionState.CONNECTED -> "connected"
            ConnectionState.RECONNECTING -> "reconnecting"
            ConnectionState.FAILED -> "failed"
        }
        evalJs("window.DesertGameAPI && window.DesertGameAPI.setConnectionState('$s');")
    }

    // Push synced room transform
    LaunchedEffect(engineReady, roomState) {
        if (!engineReady || config.mode != "multi" || roomState == null) return@LaunchedEffect
        val j = JSONObject().apply {
            put("status", roomState.status)
            put("carX", roomState.carX)
            put("carY", roomState.carY)
            put("carZ", roomState.carZ)
            put("carYaw", roomState.carYaw)
            put("carSpeed", roomState.carSpeed)
            put("carHealth", roomState.carHealth)
            put("carFuel", roomState.carFuel)
            put("headlightsOn", roomState.headlightsOn)
        }
        evalJs("window.DesertGameAPI && window.DesertGameAPI.applyRemoteRoom($j);")
    }

    // Push synced real players & speaking badges
    LaunchedEffect(engineReady, remotePlayers) {
        if (!engineReady || config.mode != "multi") return@LaunchedEffect
        val arr = JSONArray()
        remotePlayers.forEach { rp ->
            arr.put(JSONObject().apply {
                put("userId", rp.userId)
                put("displayName", rp.displayName)
                put("seatIndex", rp.seatIndex)
                put("x", rp.x)
                put("y", rp.y)
                put("z", rp.z)
                put("yaw", rp.yaw)
                put("health", rp.health)
                put("weaponId", rp.weaponId)
                put("shooting", rp.shooting)
                put("speaking", rp.speaking)
                put("muted", rp.muted)
                put("alive", rp.alive)
                put("kills", rp.kills)
            })
        }
        evalJs("window.DesertGameAPI && window.DesertGameAPI.applyRemotePlayers($arr);")
    }

    // Push gameplay events
    LaunchedEffect(engineReady, latestEvent?.id) {
        val ev = latestEvent ?: return@LaunchedEffect
        if (!engineReady || config.mode != "multi" || ev.actorUid == config.selfUid) return@LaunchedEffect
        val j = JSONObject().apply {
            put("eventType", ev.eventType)
            put("targetId", ev.targetId)
            put("value", ev.value)
            put("x", ev.x)
            put("z", ev.z)
        }
        evalJs("window.DesertGameAPI && window.DesertGameAPI.applyRemoteEvent($j);")
    }

    // Push WebRTC voice signaling messages
    LaunchedEffect(engineReady, latestSignal?.id) {
        val sig = latestSignal ?: return@LaunchedEffect
        if (!engineReady || config.mode != "multi") return@LaunchedEffect
        val j = JSONObject().apply {
            put("fromUid", sig.fromUid)
            put("toUid", sig.toUid)
            put("kind", sig.kind)
            if (sig.sdp != null) put("sdp", sig.sdp)
            if (sig.candidate != null) put("candidate", sig.candidate)
            if (sig.sdpMid != null) put("sdpMid", sig.sdpMid)
            if (sig.sdpMLineIndex != null) put("sdpMLineIndex", sig.sdpMLineIndex)
        }
        evalJs("window.DesertGameAPI && window.DesertGameAPI.applyVoiceSignal($j);")
    }

    DisposableEffect(Unit) {
        onDispose {
            webViewRef?.apply {
                stopLoading()
                destroy()
            }
            webViewRef = null
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .testTag("game_webview_container")
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.databaseEnabled = true
                    settings.mediaPlaybackRequiresUserGesture = false
                    settings.allowFileAccess = true
                    settings.allowContentAccess = true
                    settings.cacheMode = WebSettings.LOAD_DEFAULT
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                    setLayerType(WebView.LAYER_TYPE_HARDWARE, null)

                    webViewClient = object : WebViewClient() {}
                    webChromeClient = object : WebChromeClient() {
                        override fun onPermissionRequest(request: PermissionRequest?) {
                            if (request == null) return
                            val wantsAudio = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                            if (!wantsAudio) {
                                request.deny()
                                return
                            }
                            val hasMic = ContextCompat.checkSelfPermission(
                                context,
                                Manifest.permission.RECORD_AUDIO
                            ) == PackageManager.PERMISSION_GRANTED
                            if (hasMic) {
                                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                            } else {
                                pendingWebPermission = request
                                micLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        }
                    }

                    addJavascriptInterface(
                        object {
                            @JavascriptInterface
                            fun onEngineReady() {
                                mainHandler.post { engineReady = true }
                            }

                            @JavascriptInterface
                            fun syncState(json: String) {
                                mainHandler.post { onSyncState(json) }
                            }

                            @JavascriptInterface
                            fun sendGameEvent(json: String) {
                                mainHandler.post { onSendEvent(json) }
                            }

                            @JavascriptInterface
                            fun sendVoiceSignal(json: String) {
                                mainHandler.post { onSendVoiceSignal(json) }
                            }

                            @JavascriptInterface
                            fun requestMicPermission() {
                                mainHandler.post {
                                    val hasMic = ContextCompat.checkSelfPermission(
                                        context,
                                        Manifest.permission.RECORD_AUDIO
                                    ) == PackageManager.PERMISSION_GRANTED
                                    if (!hasMic) micLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                }
                            }

                            @JavascriptInterface
                            fun onMatchEnded(json: String) {
                                mainHandler.post {
                                    try {
                                        val obj = JSONObject(json)
                                        onMatchEnded(
                                            obj.optBoolean("won", false),
                                            obj.optInt("distance", 0),
                                            obj.optInt("kills", 0),
                                            obj.optInt("score", 0),
                                            obj.optString("mode", "single")
                                        )
                                    } catch (_: Exception) {
                                    }
                                }
                            }

                            @JavascriptInterface
                            fun exitToMenu() {
                                mainHandler.post { onExitToMenu() }
                            }
                        },
                        "DesertBridge"
                    )

                    webViewRef = this
                    loadUrl("file:///android_asset/game/index.html")
                }
            }
        )
    }
}
