import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppTheme {
  static const Color primaryTeal = Color(0xFF0B7A75);
  static const Color primaryDark = Color(0xFF065A56);
  static const Color accentCoral = Color(0xFFE05A47);
  static const Color softMint = Color(0xFFE8F6F4);
  static const Color surfaceBg = Color(0xFFF7FAFA);
  static const Color warningAmber = Color(0xFFD97706);
  static const Color dangerRed = Color(0xFFDC2626);
  static const Color safeGreen = Color(0xFF15803D);

  static ThemeData buildTheme(String languageCode) {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: primaryTeal,
      primary: primaryTeal,
      secondary: const Color(0xFF1982C4),
      surface: surfaceBg,
    );

    TextTheme baseTextTheme = ThemeData.light().textTheme;
    if (languageCode == 'ur') {
      baseTextTheme = GoogleFonts.notoNastaliqUrduTextTheme(baseTextTheme).apply(
        bodyColor: const Color(0xFF112A28),
        displayColor: const Color(0xFF112A28),
      );
    } else if (languageCode == 'sd') {
      baseTextTheme = GoogleFonts.notoNaskhArabicTextTheme(baseTextTheme).apply(
        bodyColor: const Color(0xFF112A28),
        displayColor: const Color(0xFF112A28),
      );
    } else {
      baseTextTheme = GoogleFonts.plusJakartaSansTextTheme(baseTextTheme).apply(
        bodyColor: const Color(0xFF112A28),
        displayColor: const Color(0xFF112A28),
      );
    }

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: surfaceBg,
      textTheme: baseTextTheme,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.white,
        foregroundColor: Color(0xFF0D2E2B),
        elevation: 0,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        elevation: 1,
        shadowColor: Colors.black.withOpacity(0.06),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: Colors.teal.withOpacity(0.10)),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primaryTeal,
          foregroundColor: Colors.white,
          minimumSize: const Size(48, 52),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: Colors.teal.withOpacity(0.25)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: Colors.teal.withOpacity(0.20)),
        ),
      ),
    );
  }
}
