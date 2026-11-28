import 'package:flutter/material.dart';

/// Canonical spacing scale (dp). Screens and widgets must only reference these tokens.
abstract final class AppSpacing {
  static const double zero = 0;
  static const double xxs = 2;
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double xxl = 24;
  static const double xxxl = 32;

  static const double touchMin = 48;
  static const double maxContentWidth = 600;
  static const double tabletBreakpoint = 600;

  static double screenHorizontal(BuildContext context) =>
      MediaQuery.sizeOf(context).width >= tabletBreakpoint ? xl : lg;

  static EdgeInsets screenPadding(BuildContext context) {
    final h = screenHorizontal(context);
    return EdgeInsets.fromLTRB(h, lg, h, xxl);
  }
}

/// Canonical corner radii (dp).
abstract final class AppRadius {
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double full = 999;

  static const BorderRadius card = BorderRadius.all(Radius.circular(md));
  static const BorderRadius sheet = BorderRadius.all(Radius.circular(lg));
  static const BorderRadius input = BorderRadius.all(Radius.circular(sm));
  static const BorderRadius pill = BorderRadius.all(Radius.circular(full));
}

/// Canonical sizing constants for icons, avatars, borders, and controls.
abstract final class AppSizes {
  static const double touchMin = AppSpacing.touchMin;
  static const double borderThin = 1;
  static const double borderFocus = 1.5;

  static const double navIcon = 24;
  static const double inlineIcon = 20;
  static const double chipIcon = 14;
  static const double emptyIcon = 40;
  static const double tileIconBox = 40;
  static const double quickTileIconBox = 44;

  static const double avatarSm = 36;
  static const double avatarMd = 44;
  static const double avatarLg = 64;

  static const double buttonHeight = 48;
  static const double compactButtonHeight = 40;
  static const double otpBoxWidth = 42;
  static const double otpBoxHeight = 52;
  static const double otpSlotGap = 6;
  static const int otpLength = 6;

  static const double progressRingSm = 56;
  static const double progressRingLg = 84;
  static const double progressStroke = 6;
  static const double progressBarHeight = 6;

  static const double calendarDayHeight = 40;
  static const double calendarDot = 6;
  static const double dateBlockSize = 52;
  static const double quickGridCompactWidth = 340;
  static const double quickGridAspectRatio = 0.95;
  static const double sheetHandleWidth = 36;
  static const double sheetHandleHeight = 4;

  static const double skeletonLineLg = 20;
  static const double skeletonLineMd = 14;
  static const double skeletonLineSm = 11;
  static const double skeletonCardHeight = 88;
}

/// Canonical motion timings.
abstract final class AppDurations {
  static const Duration fast = Duration(milliseconds: 150);
  static const Duration normal = Duration(milliseconds: 220);
  static const Duration shimmer = Duration(milliseconds: 1200);
}

/// Canonical Inter typography tokens.
abstract final class AppTypography {
  static const String fontFamily = 'Inter';

  static const TextStyle display = TextStyle(
    fontFamily: fontFamily,
    fontSize: 28,
    fontWeight: FontWeight.w700,
    height: 1.3,
    letterSpacing: -0.4,
  );

  static const TextStyle title = TextStyle(
    fontFamily: fontFamily,
    fontSize: 20,
    fontWeight: FontWeight.w600,
    height: 1.35,
    letterSpacing: -0.2,
  );

  static const TextStyle subtitle = TextStyle(
    fontFamily: fontFamily,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    height: 1.4,
  );

  static const TextStyle body = TextStyle(
    fontFamily: fontFamily,
    fontSize: 14,
    fontWeight: FontWeight.w400,
    height: 1.5,
  );

  static const TextStyle bodyStrong = TextStyle(
    fontFamily: fontFamily,
    fontSize: 14,
    fontWeight: FontWeight.w600,
    height: 1.45,
  );

  static const TextStyle caption = TextStyle(
    fontFamily: fontFamily,
    fontSize: 12,
    fontWeight: FontWeight.w500,
    height: 1.35,
  );

  static const TextStyle button = TextStyle(
    fontFamily: fontFamily,
    fontSize: 14,
    fontWeight: FontWeight.w600,
    height: 1.25,
  );

  static const TextStyle overline = TextStyle(
    fontFamily: fontFamily,
    fontSize: 11,
    fontWeight: FontWeight.w600,
    height: 1.3,
    letterSpacing: 0.6,
  );

  static TextTheme buildTextTheme(AppPalette p) => TextTheme(
        displaySmall: display.copyWith(color: p.textPrimary),
        headlineSmall: title.copyWith(color: p.textPrimary),
        titleMedium: subtitle.copyWith(color: p.textPrimary),
        titleSmall: bodyStrong.copyWith(color: p.textPrimary),
        bodyMedium: body.copyWith(color: p.textPrimary),
        bodySmall: caption.copyWith(color: p.textSecondary),
        labelLarge: button.copyWith(color: p.textPrimary),
        labelSmall: overline.copyWith(color: p.textSecondary),
      );
}

/// Brand, surface, text, and semantic status color tokens.
@immutable
class AppPalette extends ThemeExtension<AppPalette> {
  static const String razorpayBrandHex = '#E11D2E';
  static const String appVersionLabel = 'v1.0.0+1';

  final Color background;
  final Color surface;
  final Color surfaceAlt;
  final Color surfaceElevated;
  final Color border;
  final Color textPrimary;
  final Color textSecondary;
  final Color brand;
  final Color brandText;
  final Color brandSoft;
  final Color onBrand;
  final Color heroStart;
  final Color heroEnd;
  final Color heroText;
  final Color heroMuted;
  final Color success;
  final Color successBg;
  final Color successBorder;
  final Color warning;
  final Color warningBg;
  final Color warningBorder;
  final Color danger;
  final Color dangerBg;
  final Color dangerBorder;
  final Color info;
  final Color infoBg;
  final Color infoBorder;
  final Color shadowTint;

  const AppPalette({
    required this.background,
    required this.surface,
    required this.surfaceAlt,
    required this.surfaceElevated,
    required this.border,
    required this.textPrimary,
    required this.textSecondary,
    required this.brand,
    required this.brandText,
    required this.brandSoft,
    required this.onBrand,
    required this.heroStart,
    required this.heroEnd,
    required this.heroText,
    required this.heroMuted,
    required this.success,
    required this.successBg,
    required this.successBorder,
    required this.warning,
    required this.warningBg,
    required this.warningBorder,
    required this.danger,
    required this.dangerBg,
    required this.dangerBorder,
    required this.info,
    required this.infoBg,
    required this.infoBorder,
    required this.shadowTint,
  });

  static const light = AppPalette(
    background: Color(0xFFF8F6F7),
    surface: Color(0xFFFFFFFF),
    surfaceAlt: Color(0xFFF3EFF1),
    surfaceElevated: Color(0xFFFFFFFF),
    border: Color(0xFFE4DFE1),
    textPrimary: Color(0xFF141112),
    textSecondary: Color(0xFF5D5559),
    brand: Color(0xFFE11D2E),
    brandText: Color(0xFFC41424),
    brandSoft: Color(0xFFFDECEF),
    onBrand: Color(0xFFFFFFFF),
    heroStart: Color(0xFF171314),
    heroEnd: Color(0xFFB91525),
    heroText: Color(0xFFFFFFFF),
    heroMuted: Color(0xFFD9CFD2),
    success: Color(0xFF047857),
    successBg: Color(0xFFECFDF5),
    successBorder: Color(0xFFA7F3D0),
    warning: Color(0xFFB45309),
    warningBg: Color(0xFFFFFBEB),
    warningBorder: Color(0xFFFDE68A),
    danger: Color(0xFFB91C1C),
    dangerBg: Color(0xFFFEF2F2),
    dangerBorder: Color(0xFFFECACA),
    info: Color(0xFF1D4ED8),
    infoBg: Color(0xFFEFF6FF),
    infoBorder: Color(0xFFBFDBFE),
    shadowTint: Color(0x140F172A),
  );

  static const dark = AppPalette(
    background: Color(0xFF0A090A),
    surface: Color(0xFF141213),
    surfaceAlt: Color(0xFF1D191B),
    surfaceElevated: Color(0xFF252023),
    border: Color(0xFF2E272A),
    textPrimary: Color(0xFFF7F4F5),
    textSecondary: Color(0xFFA89EA3),
    brand: Color(0xFFE11D2E),
    brandText: Color(0xFFFB7185),
    brandSoft: Color(0xFF2C1317),
    onBrand: Color(0xFFFFFFFF),
    heroStart: Color(0xFF1B1416),
    heroEnd: Color(0xFF7F121D),
    heroText: Color(0xFFFFFFFF),
    heroMuted: Color(0xFFD5C8CC),
    success: Color(0xFF34D399),
    successBg: Color(0xFF0F261E),
    successBorder: Color(0xFF1C4E3C),
    warning: Color(0xFFFBBF24),
    warningBg: Color(0xFF2A200B),
    warningBorder: Color(0xFF574214),
    danger: Color(0xFFF87171),
    dangerBg: Color(0xFF2B1316),
    dangerBorder: Color(0xFF5E2228),
    info: Color(0xFF60A5FA),
    infoBg: Color(0xFF102036),
    infoBorder: Color(0xFF1F3C6B),
    shadowTint: Color(0x00000000),
  );

  AppPalette withBrand(Color? accent, Brightness brightness) {
    if (accent == null) return this;
    final isDark = brightness == Brightness.dark;
    return copyWith(
      brand: accent,
      brandText: isDark ? Color.lerp(accent, Colors.white, 0.36)! : accent,
      brandSoft: isDark ? accent.withValues(alpha: 0.20) : accent.withValues(alpha: 0.11),
      heroEnd: Color.lerp(accent, Colors.black, isDark ? 0.42 : 0.22)!,
    );
  }

  @override
  AppPalette copyWith({
    Color? background,
    Color? surface,
    Color? surfaceAlt,
    Color? surfaceElevated,
    Color? border,
    Color? textPrimary,
    Color? textSecondary,
    Color? brand,
    Color? brandText,
    Color? brandSoft,
    Color? onBrand,
    Color? heroStart,
    Color? heroEnd,
    Color? heroText,
    Color? heroMuted,
    Color? success,
    Color? successBg,
    Color? successBorder,
    Color? warning,
    Color? warningBg,
    Color? warningBorder,
    Color? danger,
    Color? dangerBg,
    Color? dangerBorder,
    Color? info,
    Color? infoBg,
    Color? infoBorder,
    Color? shadowTint,
  }) =>
      AppPalette(
        background: background ?? this.background,
        surface: surface ?? this.surface,
        surfaceAlt: surfaceAlt ?? this.surfaceAlt,
        surfaceElevated: surfaceElevated ?? this.surfaceElevated,
        border: border ?? this.border,
        textPrimary: textPrimary ?? this.textPrimary,
        textSecondary: textSecondary ?? this.textSecondary,
        brand: brand ?? this.brand,
        brandText: brandText ?? this.brandText,
        brandSoft: brandSoft ?? this.brandSoft,
        onBrand: onBrand ?? this.onBrand,
        heroStart: heroStart ?? this.heroStart,
        heroEnd: heroEnd ?? this.heroEnd,
        heroText: heroText ?? this.heroText,
        heroMuted: heroMuted ?? this.heroMuted,
        success: success ?? this.success,
        successBg: successBg ?? this.successBg,
        successBorder: successBorder ?? this.successBorder,
        warning: warning ?? this.warning,
        warningBg: warningBg ?? this.warningBg,
        warningBorder: warningBorder ?? this.warningBorder,
        danger: danger ?? this.danger,
        dangerBg: dangerBg ?? this.dangerBg,
        dangerBorder: dangerBorder ?? this.dangerBorder,
        info: info ?? this.info,
        infoBg: infoBg ?? this.infoBg,
        infoBorder: infoBorder ?? this.infoBorder,
        shadowTint: shadowTint ?? this.shadowTint,
      );

  @override
  AppPalette lerp(covariant ThemeExtension<AppPalette>? other, double t) {
    if (other is! AppPalette) return this;
    return AppPalette(
      background: Color.lerp(background, other.background, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surfaceAlt: Color.lerp(surfaceAlt, other.surfaceAlt, t)!,
      surfaceElevated: Color.lerp(surfaceElevated, other.surfaceElevated, t)!,
      border: Color.lerp(border, other.border, t)!,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t)!,
      textSecondary: Color.lerp(textSecondary, other.textSecondary, t)!,
      brand: Color.lerp(brand, other.brand, t)!,
      brandText: Color.lerp(brandText, other.brandText, t)!,
      brandSoft: Color.lerp(brandSoft, other.brandSoft, t)!,
      onBrand: Color.lerp(onBrand, other.onBrand, t)!,
      heroStart: Color.lerp(heroStart, other.heroStart, t)!,
      heroEnd: Color.lerp(heroEnd, other.heroEnd, t)!,
      heroText: Color.lerp(heroText, other.heroText, t)!,
      heroMuted: Color.lerp(heroMuted, other.heroMuted, t)!,
      success: Color.lerp(success, other.success, t)!,
      successBg: Color.lerp(successBg, other.successBg, t)!,
      successBorder: Color.lerp(successBorder, other.successBorder, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      warningBg: Color.lerp(warningBg, other.warningBg, t)!,
      warningBorder: Color.lerp(warningBorder, other.warningBorder, t)!,
      danger: Color.lerp(danger, other.danger, t)!,
      dangerBg: Color.lerp(dangerBg, other.dangerBg, t)!,
      dangerBorder: Color.lerp(dangerBorder, other.dangerBorder, t)!,
      info: Color.lerp(info, other.info, t)!,
      infoBg: Color.lerp(infoBg, other.infoBg, t)!,
      infoBorder: Color.lerp(infoBorder, other.infoBorder, t)!,
      shadowTint: Color.lerp(shadowTint, other.shadowTint, t)!,
    );
  }
}

extension AppThemeContext on BuildContext {
  AppPalette get palette =>
      Theme.of(this).extension<AppPalette>() ??
      (Theme.of(this).brightness == Brightness.dark ? AppPalette.dark : AppPalette.light);

  TextTheme get text => Theme.of(this).textTheme;
}
