package com.example

import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.auth.attemptAutoSignIn
import com.example.auth.authStateFlow
import com.example.auth.signOut
import com.example.data.AppSettings
import com.example.data.GameLaunchConfig
import com.example.data.MultiplayerRepository
import com.example.data.SettingsStore
import com.example.i18n.stringsFor
import com.example.ui.GameWebViewScreen
import com.example.ui.MainMenuScreen
import com.example.ui.MultiplayerViewModel
import com.example.ui.OnlineAuthGateScreen
import com.example.ui.OnlineLobbyScreen
import com.example.ui.SettingsAboutDialog
import com.example.ui.theme.DesertSurvivalTheme
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.launch

enum class AppScreen { MENU, ONLINE_LOBBY, GAME_SINGLE, GAME_MULTI }

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            DesertSurvivalApp()
        }
    }
}

@Composable
fun DesertSurvivalApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val settingsStore = remember { SettingsStore(context.applicationContext) }
    val settings by settingsStore.settingsFlow.collectAsState(initial = AppSettings())
    val txt = stringsFor(settings.language)
    val layoutDirection = if (txt.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr

    var currentScreen by remember { mutableStateOf(AppScreen.MENU) }
    var showSettings by remember { mutableStateOf(false) }
    var singleConfig by remember { mutableStateOf(GameLaunchConfig()) }

    val auth = remember { Firebase.auth }
    val currentUser by auth.authStateFlow().collectAsStateWithLifecycle(initialValue = auth.currentUser)

    DesertSurvivalTheme(darkTheme = settings.darkTheme) {
        CompositionLocalProvider(LocalLayoutDirection provides layoutDirection) {
            when (currentScreen) {
                AppScreen.MENU -> {
                    MainMenuScreen(
                        txt = txt,
                        settings = settings,
                        onStartSingle = { distanceKm, difficulty, companions, resume ->
                            singleConfig = GameLaunchConfig(
                                mode = "single",
                                distanceKm = distanceKm,
                                difficulty = difficulty,
                                companions = companions,
                                language = settings.language,
                                sandQuality = settings.sandQuality,
                                controlMode = settings.controlMode,
                                themeMode = if (settings.darkTheme) "dark" else "light",
                                resume = resume
                            )
                            currentScreen = AppScreen.GAME_SINGLE
                        },
                        onOpenOnline = {
                            currentScreen = AppScreen.ONLINE_LOBBY
                        },
                        onOpenSettings = { showSettings = true },
                        onQuickLanguageChange = { lang ->
                            scope.launch { settingsStore.setLanguage(lang) }
                        }
                    )
                }

                AppScreen.GAME_SINGLE -> {
                    GameWebViewScreen(
                        config = singleConfig,
                        roomState = null,
                        remotePlayers = emptyList(),
                        latestEvent = null,
                        latestSignal = null,
                        connectionState = com.example.ui.ConnectionState.CONNECTED,
                        onSyncState = {},
                        onSendEvent = {},
                        onSendVoiceSignal = {},
                        onMatchEnded = { _, distance, kills, _, _ ->
                            scope.launch {
                                settingsStore.recordSinglePlayerResult(distance, kills, hasSave = true)
                            }
                        },
                        onExitToMenu = {
                            scope.launch { settingsStore.recordSinglePlayerResult(0, 0, hasSave = true) }
                            currentScreen = AppScreen.MENU
                        },
                        onMicDenied = {
                            Toast.makeText(context, txt.micPermissionDenied, Toast.LENGTH_LONG).show()
                        }
                    )
                }

                AppScreen.ONLINE_LOBBY, AppScreen.GAME_MULTI -> {
                    val user = currentUser
                    if (user == null) {
                        val credentialManager = remember { CredentialManager.create(context) }
                        LaunchedEffect(Unit) {
                            attemptAutoSignIn(
                                context = context,
                                credentialManager = credentialManager,
                                onAuthSuccess = {},
                                onUnauthenticated = {},
                                scope = scope
                            )
                        }
                        OnlineAuthGateScreen(
                            txt = txt,
                            onBack = { currentScreen = AppScreen.MENU },
                            onAuthSuccess = {}
                        )
                    } else {
                        val uid = user.uid
                        val displayName = user.displayName ?: user.email?.substringBefore("@") ?: "Player"
                        val credentialManager = remember { CredentialManager.create(context) }
                        key(uid) {
                            val mpVm: MultiplayerViewModel = viewModel(
                                key = uid,
                                factory = viewModelFactory {
                                    initializer {
                                        val app = checkNotNull(this[APPLICATION_KEY])
                                        val db = FirebaseFirestore.getInstance(
                                            app.getString(R.string.firestore_database_id)
                                        )
                                        MultiplayerViewModel(
                                            repo = MultiplayerRepository(db),
                                            currentUserId = uid,
                                            displayName = displayName
                                        )
                                    }
                                }
                            )
                            val mpState by mpVm.state.collectAsStateWithLifecycle()

                            LaunchedEffect(uid, settings.language) {
                                mpVm.ensureProfile(settings.language)
                            }

                            // Auto transition all room members into 3D match when host starts!
                            LaunchedEffect(mpState.room?.status, currentScreen) {
                                if (mpState.room?.status == "PLAYING" && currentScreen == AppScreen.ONLINE_LOBBY) {
                                    currentScreen = AppScreen.GAME_MULTI
                                }
                            }

                            if (currentScreen == AppScreen.ONLINE_LOBBY) {
                                OnlineLobbyScreen(
                                    txt = txt,
                                    settings = settings,
                                    uiState = mpState,
                                    currentUserId = uid,
                                    displayName = displayName,
                                    onCreateRoom = { lang, distKm, diff, maxP ->
                                        mpVm.createRoom(lang, distKm, diff, maxP)
                                    },
                                    onJoinRoom = { code -> mpVm.joinRoom(code) },
                                    onStartMatch = { mpVm.startMatch() },
                                    onLeaveRoom = { mpVm.leaveRoom() },
                                    onSignOut = {
                                        mpVm.leaveRoom()
                                        signOut(credentialManager, scope) {
                                            currentScreen = AppScreen.MENU
                                        }
                                    },
                                    onBack = { currentScreen = AppScreen.MENU }
                                )
                            } else {
                                val room = mpState.room
                                val launchConfig = remember(mpState.activeRoomCode, room?.worldSeed) {
                                    GameLaunchConfig(
                                        mode = "multi",
                                        roomCode = mpState.activeRoomCode,
                                        selfUid = uid,
                                        selfName = displayName,
                                        hostFlag = room?.hostId == uid,
                                        worldSeed = room?.worldSeed ?: 1337L,
                                        distanceKm = (room?.distanceKm ?: 5L).toInt(),
                                        difficulty = room?.difficulty ?: "MEDIUM",
                                        language = room?.language ?: settings.language,
                                        sandQuality = settings.sandQuality,
                                        controlMode = settings.controlMode,
                                        themeMode = if (settings.darkTheme) "dark" else "light",
                                        companions = 0,
                                        resume = false
                                    )
                                }
                                GameWebViewScreen(
                                    config = launchConfig,
                                    roomState = room,
                                    remotePlayers = mpState.players,
                                    latestEvent = mpState.latestEvent,
                                    latestSignal = mpState.latestSignal,
                                    connectionState = mpState.connection,
                                    onSyncState = { mpVm.syncFromGameBridge(it) },
                                    onSendEvent = { mpVm.sendGameEventFromBridge(it) },
                                    onSendVoiceSignal = { mpVm.sendVoiceSignalFromBridge(it) },
                                    onMatchEnded = { won, _, _, _, _ -> mpVm.finishMatch(won) },
                                    onExitToMenu = {
                                        mpVm.leaveRoom()
                                        currentScreen = AppScreen.MENU
                                    },
                                    onMicDenied = {
                                        Toast.makeText(context, txt.micPermissionDenied, Toast.LENGTH_LONG).show()
                                    }
                                )
                            }
                        }
                    }
                }
            }

            if (showSettings) {
                SettingsAboutDialog(
                    txt = txt,
                    settings = settings,
                    onLanguageChange = { scope.launch { settingsStore.setLanguage(it) } },
                    onDarkThemeChange = { scope.launch { settingsStore.setDarkTheme(it) } },
                    onSandQualityChange = { scope.launch { settingsStore.setSandQuality(it) } },
                    onControlModeChange = { scope.launch { settingsStore.setControlMode(it) } },
                    onSoundChange = { scope.launch { settingsStore.setSoundEnabled(it) } },
                    onDismiss = { showSettings = false }
                )
            }
        }
    }
}
