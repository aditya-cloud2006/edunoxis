import 'package:flutter/material.dart';
import 'tokens.dart';

export 'tokens.dart';

/// Temporary compatibility helper removed once all screens migrate to `context.palette`.
class ErpColors {
  final AppPalette _p;
  const ErpColors._(this._p);
  static ErpColors of(BuildContext context) => ErpColors._(context.palette);
  Color get muted => _p.textSecondary;
  Color get red => _p.brandText;
  Color get onRed => _p.onBrand;
  Color get panel => _p.surface;
  Color get border => _p.border;
}

ThemeData buildAppTheme(Brightness brightness) {
  final p = brightness == Brightness.dark ? AppPalette.dark : AppPalette.light;
  final textTheme = AppTypography.buildTextTheme(p);

  final scheme = ColorScheme(
    brightness: brightness,
    primary: p.brand,
    onPrimary: p.onBrand,
    primaryContainer: p.brandSoft,
    onPrimaryContainer: p.brandText,
    secondary: p.brandText,
    onSecondary: p.onBrand,
    secondaryContainer: p.surfaceAlt,
    onSecondaryContainer: p.textPrimary,
    error: p.danger,
    onError: p.onBrand,
    errorContainer: p.dangerBg,
    onErrorContainer: p.danger,
    surface: p.surface,
    onSurface: p.textPrimary,
    onSurfaceVariant: p.textSecondary,
    outline: p.border,
    outlineVariant: p.border,
    surfaceContainerHighest: p.surfaceAlt,
  );

  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    fontFamily: AppTypography.fontFamily,
    colorScheme: scheme,
    textTheme: textTheme,
    scaffoldBackgroundColor: p.background,
    extensions: [p],
    pageTransitionsTheme: const PageTransitionsTheme(
      builders: {
        TargetPlatform.android: CupertinoPageTransitionsBuilder(),
        TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
        TargetPlatform.windows: FadeUpwardsPageTransitionsBuilder(),
      },
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: p.surface,
      foregroundColor: p.textPrimary,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: AppTypography.subtitle.copyWith(color: p.textPrimary),
      shape: Border(bottom: BorderSide(color: p.border, width: AppSizes.borderThin)),
      iconTheme: IconThemeData(color: p.textPrimary, size: AppSizes.inlineIcon),
    ),
    cardTheme: CardThemeData(
      color: p.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadius.card,
        side: BorderSide(color: p.border, width: AppSizes.borderThin),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: p.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      indicatorColor: p.brandSoft,
      indicatorShape: const RoundedRectangleBorder(borderRadius: AppRadius.pill),
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return AppTypography.overline.copyWith(
          color: selected ? p.brandText : p.textSecondary,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          color: selected ? p.brandText : p.textSecondary,
          size: AppSizes.navIcon,
        );
      }),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: p.surfaceAlt,
      isDense: false,
      contentPadding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
      border: OutlineInputBorder(
        borderRadius: AppRadius.input,
        borderSide: BorderSide(color: p.border, width: AppSizes.borderThin),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: AppRadius.input,
        borderSide: BorderSide(color: p.border, width: AppSizes.borderThin),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: AppRadius.input,
        borderSide: BorderSide(color: p.brand, width: AppSizes.borderFocus),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: AppRadius.input,
        borderSide: BorderSide(color: p.danger, width: AppSizes.borderFocus),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: AppRadius.input,
        borderSide: BorderSide(color: p.danger, width: AppSizes.borderFocus),
      ),
      labelStyle: AppTypography.body.copyWith(color: p.textSecondary),
      hintStyle: AppTypography.body.copyWith(color: p.textSecondary),
      helperStyle: AppTypography.caption.copyWith(color: p.textSecondary),
      errorStyle: AppTypography.caption.copyWith(color: p.danger),
      prefixIconColor: p.textSecondary,
      suffixIconColor: p.textSecondary,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: p.brand,
        foregroundColor: p.onBrand,
        disabledBackgroundColor: p.surfaceAlt,
        disabledForegroundColor: p.textSecondary,
        minimumSize: const Size(0, AppSizes.buttonHeight),
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md),
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.card),
        textStyle: AppTypography.button,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: p.textPrimary,
        side: BorderSide(color: p.border, width: AppSizes.borderThin),
        minimumSize: const Size(0, AppSizes.buttonHeight),
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md),
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.card),
        textStyle: AppTypography.button,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: p.brandText,
        minimumSize: const Size(AppSizes.touchMin, AppSizes.buttonHeight),
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.card),
        textStyle: AppTypography.button,
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, AppSizes.buttonHeight)),
        textStyle: const WidgetStatePropertyAll(AppTypography.button),
        foregroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected) ? p.brandText : p.textSecondary,
        ),
        backgroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected) ? p.brandSoft : p.surfaceAlt,
        ),
        side: WidgetStatePropertyAll(BorderSide(color: p.border, width: AppSizes.borderThin)),
        shape: const WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: AppRadius.card)),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: p.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadius.sheet,
        side: BorderSide(color: p.border, width: AppSizes.borderThin),
      ),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: p.surface,
      surfaceTintColor: Colors.transparent,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadius.lg)),
      ),
    ),
    dividerTheme: DividerThemeData(color: p.border, thickness: AppSizes.borderThin, space: AppSizes.borderThin),
  );
}
