package com.example.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.VideoLibrary
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.credentials.CredentialManager
import coil.compose.AsyncImage
import com.example.R
import com.example.auth.onGoogleSignInClicked
import com.example.data.AppSettings
import com.example.i18n.AppText
import com.example.i18n.SupportedLanguages

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MainMenuScreen(
    txt: AppText,
    settings: AppSettings,
    onStartSingle: (distanceKm: Int, difficulty: String, companions: Int, resume: Boolean) -> Unit,
    onOpenOnline: () -> Unit,
    onOpenSettings: () -> Unit,
    onQuickLanguageChange: (String) -> Unit
) {
    var distanceKm by remember { mutableIntStateOf(5) }
    var difficulty by remember { mutableStateOf("MEDIUM") }
    var companions by remember { mutableIntStateOf(settings.companionsCount) }
    val previewPainter = if (LocalInspectionMode.current) painterResource(R.drawable.img_desert_hero_1798728463359) else null

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.safeDrawing)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 620.dp)
                .align(Alignment.Center)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Top Header with Quick Language & Settings
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Surface(
                    shape = RoundedCornerShape(99.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.85f),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.DirectionsCar,
                            contentDescription = txt.appTitle,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = txt.appTitle,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    IconButton(
                        onClick = {
                            val idx = SupportedLanguages.indexOfFirst { it.first == settings.language }
                            val next = SupportedLanguages[(idx + 1) % SupportedLanguages.size].first
                            onQuickLanguageChange(next)
                        },
                        modifier = Modifier.testTag("quick_language_button")
                    ) {
                        Icon(Icons.Default.Language, contentDescription = txt.language)
                    }
                    IconButton(
                        onClick = onOpenSettings,
                        modifier = Modifier.testTag("open_settings_button")
                    ) {
                        Icon(Icons.Default.Settings, contentDescription = txt.settings)
                    }
                }
            }

            // Hero Artwork Card
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .clip(RoundedCornerShape(26.dp))
            ) {
                AsyncImage(
                    model = R.drawable.img_desert_hero_1798728463359,
                    contentDescription = txt.appTitle,
                    placeholder = previewPainter,
                    error = previewPainter,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(Color.Transparent, Color.Black.copy(alpha = 0.78f))
                            )
                        )
                )
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(18.dp)
                ) {
                    Text(
                        text = txt.appTitle,
                        style = MaterialTheme.typography.displaySmall,
                        color = Color(0xFFFFF5E6)
                    )
                    Text(
                        text = txt.subtitle,
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color(0xFFFDE68A)
                    )
                }
            }

            // Best Progress Strip
            if (settings.bestDistanceMeters > 0 || settings.totalZombieKills > 0) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.72f),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(txt.bestStats, style = MaterialTheme.typography.labelLarge)
                        Text(
                            "${settings.bestDistanceMeters} ${txt.meters}  •  ${settings.totalZombieKills} ${txt.kills}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }

            // Single Player Config Card
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.85f)),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.45f))
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Default.Person, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Text(txt.singlePlayer, style = MaterialTheme.typography.titleMedium)
                    }

                    Text(txt.distance, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(5, 10, 20).forEach { km ->
                            FilterChip(
                                selected = distanceKm == km,
                                onClick = { distanceKm = km },
                                label = { Text("$km km") },
                                modifier = Modifier.testTag("dist_chip_$km")
                            )
                        }
                    }

                    Text(txt.difficulty, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("EASY" to txt.easy, "MEDIUM" to txt.medium, "HARD" to txt.hard).forEach { (id, label) ->
                            FilterChip(
                                selected = difficulty == id,
                                onClick = { difficulty = id },
                                label = { Text(label) },
                                modifier = Modifier.testTag("diff_chip_$id")
                            )
                        }
                    }

                    Text(txt.companions, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(3, 0).forEach { count ->
                            FilterChip(
                                selected = companions == count,
                                onClick = { companions = count },
                                label = { Text(if (count == 3) "3 AI" else "0 (Solo)") },
                                modifier = Modifier.testTag("comp_chip_$count")
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = { onStartSingle(distanceKm, difficulty, companions, false) },
                            modifier = Modifier
                                .weight(1f)
                                .height(52.dp)
                                .testTag("start_single_button"),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Icon(Icons.Default.PlayArrow, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text(txt.startGame)
                        }
                        if (settings.hasResumeSave) {
                            OutlinedButton(
                                onClick = { onStartSingle(distanceKm, difficulty, companions, true) },
                                modifier = Modifier
                                    .height(52.dp)
                                    .testTag("resume_single_button"),
                                shape = RoundedCornerShape(16.dp)
                            ) {
                                Text(txt.resume)
                            }
                        }
                    }
                }
            }

            // Online Real Multiplayer Entry Card
            Button(
                onClick = onOpenOnline,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(58.dp)
                    .testTag("open_online_button"),
                shape = RoundedCornerShape(20.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.secondary,
                    contentColor = Color.White
                )
            ) {
                Icon(Icons.Default.Groups, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text(txt.onlineMultiplayer, style = MaterialTheme.typography.titleMedium)
            }

            // Footer Credit
            Text(
                text = txt.madeBy,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp)
            )
        }
    }
}

@Composable
fun OnlineAuthGateScreen(
    txt: AppText,
    onBack: () -> Unit,
    onAuthSuccess: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember { CredentialManager.create(context) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    BackHandler { onBack() }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(20.dp)
    ) {
        IconButton(
            onClick = onBack,
            modifier = Modifier
                .align(Alignment.TopStart)
                .testTag("auth_back_button")
        ) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = txt.back)
        }

        Card(
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 460.dp)
                .align(Alignment.Center),
            shape = RoundedCornerShape(28.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.primary.copy(alpha = 0.16f),
                    modifier = Modifier.size(64.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            Icons.Default.Groups,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(34.dp)
                        )
                    }
                }
                Text(txt.onlineMultiplayer, style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
                Text(
                    txt.authRequired,
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )
                Text(
                    txt.noBotsNotice,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.primary,
                    textAlign = TextAlign.Center
                )
                if (errorMsg != null) {
                    Text(errorMsg!!, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                }
                Button(
                    onClick = {
                        isLoading = true
                        errorMsg = null
                        onGoogleSignInClicked(
                            context = context,
                            credentialManager = credentialManager,
                            onAuthSuccess = {
                                isLoading = false
                                onAuthSuccess()
                            },
                            onAuthError = { msg ->
                                isLoading = false
                                errorMsg = msg
                            },
                            scope = scope,
                            onAuthCancelled = { isLoading = false }
                        )
                    },
                    enabled = !isLoading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .testTag("google_sign_in_button"),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(22.dp),
                            color = MaterialTheme.colorScheme.onPrimary,
                            strokeWidth = 2.dp
                        )
                    } else {
                        Text(txt.signInGoogle)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OnlineLobbyScreen(
    txt: AppText,
    settings: AppSettings,
    uiState: MultiplayerUiState,
    currentUserId: String,
    displayName: String,
    onCreateRoom: (language: String, distanceKm: Int, difficulty: String, maxPlayers: Int) -> Unit,
    onJoinRoom: (String) -> Unit,
    onStartMatch: () -> Unit,
    onLeaveRoom: () -> Unit,
    onSignOut: () -> Unit,
    onBack: () -> Unit
) {
    var joinCode by remember { mutableStateOf("") }
    var distanceKm by remember { mutableIntStateOf(5) }
    var difficulty by remember { mutableStateOf("MEDIUM") }
    var maxPlayers by remember { mutableIntStateOf(4) }
    var roomLang by remember { mutableStateOf(settings.language) }

    BackHandler {
        if (uiState.activeRoomCode.isNotBlank()) onLeaveRoom() else onBack()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.safeDrawing)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 600.dp)
                .align(Alignment.Center)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = { if (uiState.activeRoomCode.isNotBlank()) onLeaveRoom() else onBack() },
                        modifier = Modifier.testTag("lobby_back_button")
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = txt.back)
                    }
                    Text(txt.onlineMultiplayer, style = MaterialTheme.typography.headlineSmall)
                }
                TextButton(onClick = onSignOut, modifier = Modifier.testTag("sign_out_button")) {
                    Text(txt.signOut)
                }
            }

            if (uiState.error != null) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.error.copy(alpha = 0.16f)
                ) {
                    Text(
                        uiState.error,
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.padding(12.dp),
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
            }

            if (uiState.activeRoomCode.isBlank()) {
                // Create Room Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(txt.createRoom, style = MaterialTheme.typography.titleMedium)
                        Text(txt.noBotsNotice, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)

                        Text(txt.language, style = MaterialTheme.typography.bodyMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            SupportedLanguages.forEach { (code, name) ->
                                FilterChip(
                                    selected = roomLang == code,
                                    onClick = { roomLang = code },
                                    label = { Text(name) },
                                    modifier = Modifier.testTag("room_lang_$code")
                                )
                            }
                        }

                        Text(txt.distance, style = MaterialTheme.typography.bodyMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(5, 10, 20).forEach { km ->
                                FilterChip(selected = distanceKm == km, onClick = { distanceKm = km }, label = { Text("$km km") })
                            }
                        }

                        Text(txt.difficulty, style = MaterialTheme.typography.bodyMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("EASY" to txt.easy, "MEDIUM" to txt.medium, "HARD" to txt.hard).forEach { (id, lbl) ->
                                FilterChip(selected = difficulty == id, onClick = { difficulty = id }, label = { Text(lbl) })
                            }
                        }

                        Text(txt.maxPlayers, style = MaterialTheme.typography.bodyMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            (1..4).forEach { n ->
                                FilterChip(selected = maxPlayers == n, onClick = { maxPlayers = n }, label = { Text("$n") })
                            }
                        }

                        Button(
                            onClick = { onCreateRoom(roomLang, distanceKm, difficulty, maxPlayers) },
                            enabled = !uiState.busy,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp)
                                .testTag("create_room_button"),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            if (uiState.busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
                            else Text(txt.createRoom)
                        }
                    }
                }

                // Join Room Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(txt.joinRoom, style = MaterialTheme.typography.titleMedium)
                        OutlinedTextField(
                            value = joinCode,
                            onValueChange = { if (it.length <= 6) joinCode = it.uppercase() },
                            label = { Text(txt.roomCodeHint) },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("join_code_input")
                        )
                        Button(
                            onClick = { onJoinRoom(joinCode) },
                            enabled = joinCode.length == 6 && !uiState.busy,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp)
                                .testTag("join_room_button"),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Text(txt.joinRoom)
                        }
                    }
                }
            } else {
                // Active Waiting Room
                val room = uiState.room
                val isHost = room?.hostId == currentUserId
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(txt.shareCode, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            uiState.activeRoomCode,
                            fontSize = 34.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 6.sp,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            "${room?.distanceKm ?: 5} km • ${room?.difficulty ?: "MEDIUM"} • ${uiState.players.size}/${room?.maxPlayers ?: 4}",
                            style = MaterialTheme.typography.bodyMedium
                        )
                        Text(txt.waitingPlayers, style = MaterialTheme.typography.titleMedium)
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            uiState.players.forEach { rp ->
                                Surface(
                                    shape = RoundedCornerShape(14.dp),
                                    color = MaterialTheme.colorScheme.surface
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 14.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Icon(Icons.Default.Mic, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                                            Text(rp.displayName.ifBlank { displayName }, style = MaterialTheme.typography.bodyLarge)
                                        }
                                        if (rp.userId == room?.hostId) {
                                            Text(txt.hostBadge, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelLarge)
                                        }
                                    }
                                }
                            }
                        }
                        if (isHost) {
                            Button(
                                onClick = onStartMatch,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                                    .testTag("start_multi_match_button"),
                                shape = RoundedCornerShape(16.dp)
                            ) {
                                Icon(Icons.Default.PlayArrow, contentDescription = null)
                                Spacer(Modifier.width(6.dp))
                                Text(txt.startMatch)
                            }
                        }
                        OutlinedButton(
                            onClick = onLeaveRoom,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("leave_room_button"),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Text(txt.leaveRoom)
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsAboutDialog(
    txt: AppText,
    settings: AppSettings,
    onLanguageChange: (String) -> Unit,
    onDarkThemeChange: (Boolean) -> Unit,
    onSandQualityChange: (String) -> Unit,
    onControlModeChange: (String) -> Unit,
    onSoundChange: (Boolean) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var founderQuestion by remember { mutableStateOf("") }
    var founderReply by remember { mutableStateOf<String?>(null) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(26.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(txt.settings, style = MaterialTheme.typography.headlineSmall)

                Text(txt.language, style = MaterialTheme.typography.titleMedium)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    SupportedLanguages.forEach { (code, name) ->
                        FilterChip(
                            selected = settings.language == code,
                            onClick = { onLanguageChange(code) },
                            label = { Text(name) },
                            modifier = Modifier.testTag("settings_lang_$code")
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("${txt.theme}: ${if (settings.darkTheme) txt.dark else txt.light}", style = MaterialTheme.typography.bodyLarge)
                    Switch(checked = settings.darkTheme, onCheckedChange = onDarkThemeChange)
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(txt.sound, style = MaterialTheme.typography.bodyLarge)
                    Switch(checked = settings.soundEnabled, onCheckedChange = onSoundChange)
                }

                Text(txt.sandQuality, style = MaterialTheme.typography.titleMedium)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("low" to txt.low, "medium" to txt.mediumQ, "high" to txt.high).forEach { (q, lbl) ->
                        FilterChip(
                            selected = settings.sandQuality == q,
                            onClick = { onSandQualityChange(q) },
                            label = { Text(lbl) }
                        )
                    }
                }

                Text(txt.controls, style = MaterialTheme.typography.titleMedium)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("touch" to txt.touch, "keyboard" to txt.keyboard).forEach { (m, lbl) ->
                        FilterChip(
                            selected = settings.controlMode == m,
                            onClick = { onControlModeChange(m) },
                            label = { Text(lbl) }
                        )
                    }
                }

                HorizontalDivider()

                // About Section + Fixed Identity ("أسسني مهدي.")
                Text(txt.about, style = MaterialTheme.typography.titleMedium)
                Text(txt.madeBy, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                OutlinedButton(
                    onClick = {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/@mhdy_m7006"))
                        context.startActivity(intent)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("youtube_link_button")
                ) {
                    Icon(Icons.Default.VideoLibrary, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("${txt.youtubeBtn} (@mhdy_m7006)")
                }

                OutlinedTextField(
                    value = founderQuestion,
                    onValueChange = { founderQuestion = it },
                    label = { Text(txt.founderQuestionHint) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Button(
                        onClick = {
                            // Fixed identity response: "أسسني مهدي."
                            founderReply = txt.founderAnswer
                        },
                        modifier = Modifier.testTag("ask_founder_button")
                    ) {
                        Text(txt.askBtn)
                    }
                    if (founderReply != null) {
                        Text(founderReply!!, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                    }
                }

                Spacer(Modifier.height(4.dp))
                Button(
                    onClick = onDismiss,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("close_settings_button")
                ) {
                    Text(txt.close)
                }
            }
        }
    }
}
