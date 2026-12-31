package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val DarkDesertScheme = darkColorScheme(
    primary = SunsetAmber,
    onPrimary = Color(0xFF1A1108),
    primaryContainer = Color(0xFF4A2E10),
    onPrimaryContainer = WarmGold,
    secondary = CopperFlame,
    onSecondary = Color.White,
    tertiary = TacticalSky,
    onTertiary = Color(0xFF062030),
    background = ObsidianBg,
    onBackground = DuneCream,
    surface = ObsidianSurface,
    onSurface = DuneCream,
    surfaceVariant = ObsidianCard,
    onSurfaceVariant = SandMuted,
    outline = ObsidianOutline,
    error = AlertRed,
    onError = Color.White
)

private val LightDesertScheme = lightColorScheme(
    primary = Color(0xFFB45309),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFFDE68A),
    onPrimaryContainer = Color(0xFF3E1F05),
    secondary = CopperFlame,
    onSecondary = Color.White,
    tertiary = Color(0xFF0284C7),
    onTertiary = Color.White,
    background = LightSandBg,
    onBackground = LightSandText,
    surface = LightSandSurface,
    onSurface = LightSandText,
    surfaceVariant = LightSandCard,
    onSurfaceVariant = Color(0xFF6B4C32),
    outline = LightSandOutline,
    error = AlertRed,
    onError = Color.White
)

val DesertShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(30.dp)
)

@Composable
fun DesertSurvivalTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkDesertScheme else LightDesertScheme,
        typography = Typography,
        shapes = DesertShapes,
        content = content
    )
}
