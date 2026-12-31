package com.example.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.desertPrefs by preferencesDataStore(name = "desert_survival_prefs")

data class AppSettings(
    val language: String = "ar",
    val darkTheme: Boolean = true,
    val sandQuality: String = "medium",
    val controlMode: String = "touch",
    val soundEnabled: Boolean = true,
    val companionsCount: Int = 3,
    val bestDistanceMeters: Int = 0,
    val totalZombieKills: Int = 0,
    val hasResumeSave: Boolean = false
)

class SettingsStore(private val context: Context) {
    private object Keys {
        val LANG = stringPreferencesKey("language")
        val DARK = booleanPreferencesKey("dark_theme")
        val SAND = stringPreferencesKey("sand_quality")
        val CTRL = stringPreferencesKey("control_mode")
        val SOUND = booleanPreferencesKey("sound_enabled")
        val COMP = intPreferencesKey("companions_count")
        val BEST_DIST = intPreferencesKey("best_dist")
        val KILLS = intPreferencesKey("total_kills")
        val HAS_SAVE = booleanPreferencesKey("has_save")
    }

    val settingsFlow: Flow<AppSettings> = context.desertPrefs.data.map { p ->
        AppSettings(
            language = p[Keys.LANG] ?: "ar",
            darkTheme = p[Keys.DARK] ?: true,
            sandQuality = p[Keys.SAND] ?: "medium",
            controlMode = p[Keys.CTRL] ?: "touch",
            soundEnabled = p[Keys.SOUND] ?: true,
            companionsCount = p[Keys.COMP] ?: 3,
            bestDistanceMeters = p[Keys.BEST_DIST] ?: 0,
            totalZombieKills = p[Keys.KILLS] ?: 0,
            hasResumeSave = p[Keys.HAS_SAVE] ?: false
        )
    }

    suspend fun setLanguage(lang: String) {
        context.desertPrefs.edit { it[Keys.LANG] = lang }
    }

    suspend fun setDarkTheme(dark: Boolean) {
        context.desertPrefs.edit { it[Keys.DARK] = dark }
    }

    suspend fun setSandQuality(q: String) {
        context.desertPrefs.edit { it[Keys.SAND] = q }
    }

    suspend fun setControlMode(mode: String) {
        context.desertPrefs.edit { it[Keys.CTRL] = mode }
    }

    suspend fun setSoundEnabled(enabled: Boolean) {
        context.desertPrefs.edit { it[Keys.SOUND] = enabled }
    }

    suspend fun setCompanionsCount(count: Int) {
        context.desertPrefs.edit { it[Keys.COMP] = count }
    }

    suspend fun recordSinglePlayerResult(distance: Int, kills: Int, hasSave: Boolean) {
        context.desertPrefs.edit { p ->
            val prev = p[Keys.BEST_DIST] ?: 0
            if (distance > prev) p[Keys.BEST_DIST] = distance
            p[Keys.KILLS] = (p[Keys.KILLS] ?: 0) + kills
            p[Keys.HAS_SAVE] = hasSave
        }
    }
}
