import 'package:flutter/material.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';

String formatRupee(int amount) {
  final str = amount.toString();
  if (str.length <= 3) return '₹$str';
  final last3 = str.substring(str.length - 3);
  final rest = str.substring(0, str.length - 3);
  final buf = StringBuffer();
  for (var i = 0; i < rest.length; i++) {
    if (i > 0 && (rest.length - i) % 2 == 0) buf.write(',');
    buf.write(rest[i]);
  }
  return '₹$buf,$last3';
}

class ThemeToggleIcon extends StatelessWidget {
  const ThemeToggleIcon({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return IconButton(
      tooltip: store.isDark ? 'Switch to Light mode' : 'Switch to Dark mode',
      icon: Icon(
        store.isDark ? Icons.wb_sunny_outlined : Icons.dark_mode_outlined,
      ),
      onPressed: store.toggleTheme,
    );
  }
}

class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;

  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    final box = Container(
      decoration: BoxDecoration(
        color: c.panel,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: c.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      padding: padding,
      child: child,
    );
    if (onTap == null) return box;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: box,
      ),
    );
  }
}

class HeroBanner extends StatelessWidget {
  final Widget child;

  const HeroBanner({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [c.red, c.accent2],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: c.red.withValues(alpha: 0.28),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: DefaultTextStyle(
        style: TextStyle(color: c.onRed),
        child: child,
      ),
    );
  }
}

class StatusBadge extends StatelessWidget {
  final String label;

  const StatusBadge(this.label, {super.key});

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    Color bg = c.panel2;
    Color fg = c.muted;
    Color border = c.border;

    switch (label.toUpperCase()) {
      case 'PAID':
      case 'PRESENT':
      case 'SUBMITTED':
      case 'APPROVED':
      case 'RETURNED':
      case 'RESOLVED':
        bg = c.okBg;
        fg = c.okText;
        border = c.okBorder;
        break;
      case 'PARTIAL':
      case 'DUE':
      case 'PENDING':
      case 'ISSUED':
      case 'OPEN':
        bg = c.warnBg;
        fg = c.warnText;
        border = c.warnBorder;
        break;
      case 'OVERDUE':
      case 'ABSENT':
      case 'REJECTED':
        bg = c.red;
        fg = c.onRed;
        border = c.red;
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: border),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: fg),
      ),
    );
  }
}

class KeyValueRow extends StatelessWidget {
  final String label;
  final String value;
  final bool showDivider;

  const KeyValueRow({
    super.key,
    required this.label,
    required this.value,
    this.showDivider = true,
  });

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(color: c.muted, fontSize: 13),
                ),
              ),
              Text(
                value,
                style: TextStyle(fontWeight: FontWeight.w600, color: c.text),
              ),
            ],
          ),
        ),
        if (showDivider) Divider(color: c.border, height: 1),
      ],
    );
  }
}

void showToast(BuildContext context, String message) {
  final c = ErpColors.of(context);
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(
          message,
          style: TextStyle(color: c.onRed, fontWeight: FontWeight.w600),
        ),
        backgroundColor: c.red,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
}
