import 'package:flutter/material.dart';
import '../state/erp_store.dart';
import '../theme/tokens.dart';
import 'feedback.dart';
import 'surfaces.dart';

export 'surfaces.dart';
export 'feedback.dart';
export 'inputs.dart';

/// Backward-compatible alias for earlier references while preserving semantic InfoRow.
typedef KeyValueRow = InfoRow;
typedef StatusBadge = StatusChip;
typedef HeroBanner = HeroSurface;

String formatRupee(int amount) {
  final negative = amount < 0;
  final str = amount.abs().toString();
  String formatted;
  if (str.length <= 3) {
    formatted = str;
  } else {
    final last3 = str.substring(str.length - 3);
    final rest = str.substring(0, str.length - 3);
    final buf = StringBuffer();
    for (var i = 0; i < rest.length; i++) {
      if (i > 0 && (rest.length - i) % 2 == 0) buf.write(',');
      buf.write(rest[i]);
    }
    formatted = '$buf,$last3';
  }
  return negative ? '-₹$formatted' : '₹$formatted';
}

/// Formats YYYY-MM-DD ISO string into Indian standard `dd MMM yyyy`.
String formatIndianDate(String iso) {
  final clean = iso.trim();
  if (clean.length < 10) return clean;
  final parsed = DateTime.tryParse(clean.substring(0, 10));
  if (parsed == null) return clean;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  final dd = parsed.day.toString().padLeft(2, '0');
  return '$dd ${months[parsed.month - 1]} ${parsed.year}';
}

class ThemeToggleIcon extends StatelessWidget {
  const ThemeToggleIcon({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return IconButton(
      tooltip: isDark ? 'Switch to Light mode' : 'Switch to Dark mode',
      icon: Icon(
        isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
        size: AppSizes.inlineIcon,
      ),
      onPressed: store.toggleTheme,
    );
  }
}

void showToast(BuildContext context, String message, {bool isError = false}) =>
    showAppSnackBar(context, message, isError: isError);
