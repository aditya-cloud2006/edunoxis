import 'package:flutter/material.dart';

/// Application palette tokens matching the School ERP Apple Liquid Glass + Crimson/Rose-Red theme.
class ErpColors {
  final Color bg;
  final Color panel;
  final Color panel2;
  final Color border;
  final Color text;
  final Color muted;
  final Color red;
  final Color accent2;
  final Color onRed;
  final Color okBg;
  final Color okText;
  final Color okBorder;
  final Color warnBg;
  final Color warnText;
  final Color warnBorder;

  const ErpColors({
    required this.bg,
    required this.panel,
    required this.panel2,
    required this.border,
    required this.text,
    required this.muted,
    required this.red,
    required this.accent2,
    required this.onRed,
    required this.okBg,
    required this.okText,
    required this.okBorder,
    required this.warnBg,
    required this.warnText,
    required this.warnBorder,
  });

  static const dark = ErpColors(
    bg: Color(0xFF0C090A),
    panel: Color(0xE6181113),
    panel2: Color(0xFF22171A),
    border: Color(0x1FFFFFFF),
    text: Color(0xFFF9F6F7),
    muted: Color(0xFFA6999E),
    red: Color(0xFFE11D2E),
    accent2: Color(0xFFFB7185),
    onRed: Colors.white,
    okBg: Color(0x2410B981),
    okText: Color(0xFF34D399),
    okBorder: Color(0x5934D399),
    warnBg: Color(0x24F59E0B),
    warnText: Color(0xFFFBBF24),
    warnBorder: Color(0x61FBBF24),
  );

  static const light = ErpColors(
    bg: Color(0xFFFAF7F8),
    panel: Color(0xEBFDFCFC),
    panel2: Color(0xFFFDF4F5),
    border: Color(0x180F172A),
    text: Color(0xFF141417),
    muted: Color(0xFF645B60),
    red: Color(0xFFE11D2E),
    accent2: Color(0xFFF43F5E),
    onRed: Colors.white,
    okBg: Color(0x1F10B981),
    okText: Color(0xFF047857),
    okBorder: Color(0x5910B981),
    warnBg: Color(0x1FD97706),
    warnText: Color(0xFFB45309),
    warnBorder: Color(0x59D97706),
  );

  static ErpColors of(BuildContext context) {
    return Theme.of(context).brightness == Brightness.dark ? dark : light;
  }
}

ThemeData buildAppTheme(Brightness brightness) {
  final c = brightness == Brightness.dark ? ErpColors.dark : ErpColors.light;
  final scheme = ColorScheme(
    brightness: brightness,
    primary: c.red,
    onPrimary: c.onRed,
    secondary: c.accent2,
    onSecondary: c.onRed,
    error: c.red,
    onError: c.onRed,
    surface: c.panel,
    onSurface: c.text,
  );

  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: scheme,
    scaffoldBackgroundColor: c.bg,
    appBarTheme: AppBarTheme(
      backgroundColor: c.panel,
      foregroundColor: c.text,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      shape: Border(bottom: BorderSide(color: c.border)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: c.panel,
      indicatorColor: c.red.withValues(alpha: 0.14),
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontSize: 11,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          color: selected ? c.red : c.muted,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(color: selected ? c.red : c.muted, size: 22);
      }),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: c.panel2,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: c.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: c.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: c.red, width: 1.5),
      ),
      labelStyle: TextStyle(color: c.muted, fontSize: 13),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: c.red,
        foregroundColor: c.onRed,
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: c.text,
        side: BorderSide(color: c.border),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
      ),
    ),
    dividerTheme: DividerThemeData(color: c.border, thickness: 1, space: 1),
  );
}
