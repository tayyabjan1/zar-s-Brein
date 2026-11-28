import 'package:flutter/material.dart';

class AppleColors {
  final bool isDark;
  const AppleColors(this.isDark);

  Color get bg => isDark ? const Color(0xFF000000) : const Color(0xFFF2F2F7);
  Color get cell => isDark ? const Color(0xFF1C1C1E) : const Color(0xFFFFFFFF);
  Color get cell2 => isDark ? const Color(0xFF2C2C2E) : const Color(0xFFE9E9EE);
  Color get ink => isDark ? const Color(0xFFFFFFFF) : const Color(0xFF000000);
  Color get sub => isDark ? const Color(0xFF8E8E93) : const Color(0xFF6E6E73);
  Color get sep => isDark ? const Color(0x52545458) : const Color(0x2E3C3C43);
  Color get tint => isDark ? const Color(0xFF0A84FF) : const Color(0xFF007AFF);
  Color get green => isDark ? const Color(0xFF30D158) : const Color(0xFF34C759);
  Color get orange => isDark ? const Color(0xFFFF9F0A) : const Color(0xFFFF9500);
  Color get red => isDark ? const Color(0xFFFF453A) : const Color(0xFFFF3B30);
  Color get purple => isDark ? const Color(0xFFBF5AF2) : const Color(0xFFAF52DE);
  Color get indigo => const Color(0xFF5856D6);
  Color get teal => const Color(0xFF30B0C7);
  Color get pink => const Color(0xFFFF2D55);

  static AppleColors of(BuildContext context) {
    return AppleColors(Theme.of(context).brightness == Brightness.dark);
  }
}

Color parseHexColor(String hex, {Color fallback = const Color(0xFF007AFF)}) {
  final clean = hex.replaceAll('#', '').trim();
  if (clean.length == 6) {
    final val = int.tryParse('FF$clean', radix: 16);
    if (val != null) return Color(val);
  } else if (clean.length == 8) {
    final val = int.tryParse(clean, radix: 16);
    if (val != null) return Color(val);
  }
  return fallback;
}

ThemeData buildAppleTheme(Brightness brightness) {
  final c = AppleColors(brightness == Brightness.dark);
  final base = brightness == Brightness.dark ? ThemeData.dark(useMaterial3: true) : ThemeData.light(useMaterial3: true);
  return base.copyWith(
    brightness: brightness,
    scaffoldBackgroundColor: c.bg,
    primaryColor: c.tint,
    colorScheme: ColorScheme.fromSeed(
      seedColor: c.tint,
      brightness: brightness,
      primary: c.tint,
      surface: c.cell,
    ),
    dividerColor: c.sep,
    appBarTheme: AppBarTheme(
      backgroundColor: c.bg.withValues(alpha: 0.92),
      foregroundColor: c.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: TextStyle(
        color: c.ink,
        fontSize: 18,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.3,
      ),
    ),
    cardTheme: CardThemeData(
      color: c.cell,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      margin: EdgeInsets.zero,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: c.cell2.withValues(alpha: 0.55),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide.none,
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: c.tint, width: 1.5),
      ),
      labelStyle: TextStyle(color: c.sub, fontSize: 14),
      hintStyle: TextStyle(color: c.sub, fontSize: 14),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: c.bg,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
    ),
  );
}
