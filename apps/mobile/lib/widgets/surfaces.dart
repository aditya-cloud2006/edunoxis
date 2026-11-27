import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/tokens.dart';

/// Standard screen shell handling safe-areas, responsive centered max width,
/// optional custom AppBar, sticky bottom bar, and navigation drawer/bar.
class AppScaffold extends StatelessWidget {
  final String? title;
  final String? subtitle;
  final Widget? titleWidget;
  final PreferredSizeWidget? appBar;
  final List<Widget>? actions;
  final Widget? leading;
  final bool showBack;
  final Widget body;
  final Widget? bottomBar;
  final Widget? bottomNavigationBar;
  final Color? backgroundColor;

  const AppScaffold({
    super.key,
    this.title,
    this.subtitle,
    this.titleWidget,
    this.appBar,
    this.actions,
    this.leading,
    this.showBack = true,
    required this.body,
    this.bottomBar,
    this.bottomNavigationBar,
    this.backgroundColor,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final resolvedBar = appBar ??
        (title != null || titleWidget != null
            ? AppBar(
                automaticallyImplyLeading: showBack,
                leading: leading,
                title: titleWidget ??
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          title!,
                          style: context.text.titleMedium,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        if (subtitle != null && subtitle!.isNotEmpty)
                          Text(
                            subtitle!,
                            style: context.text.bodySmall,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                      ],
                    ),
                actions: actions,
              )
            : null);

    return Scaffold(
      backgroundColor: backgroundColor ?? p.background,
      appBar: resolvedBar,
      body: SafeArea(
        bottom: bottomBar == null && bottomNavigationBar == null,
        child: Column(
          children: [
            Expanded(
              child: Align(
                alignment: Alignment.topCenter,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: AppSpacing.maxContentWidth),
                  child: body,
                ),
              ),
            ),
            if (bottomBar != null)
              Container(
                width: double.infinity,
                decoration: BoxDecoration(
                  color: p.surface,
                  border: Border(top: BorderSide(color: p.border, width: AppSizes.borderThin)),
                ),
                child: SafeArea(
                  top: false,
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: AppSpacing.maxContentWidth),
                      child: Padding(
                        padding: EdgeInsets.symmetric(
                          horizontal: AppSpacing.screenHorizontal(context),
                          vertical: AppSpacing.md,
                        ),
                        child: bottomBar,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
      bottomNavigationBar: bottomNavigationBar,
    );
  }
}

/// Flat card container with 1px subtle border, optional surface tone, and ripple tap.
class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final VoidCallback? onTap;
  final Color? color;
  final BorderSide? border;
  final double radius;
  final bool elevated;

  const AppCard({
    super.key,
    required this.child,
    this.padding,
    this.onTap,
    this.color,
    this.border,
    this.radius = AppRadius.md,
    this.elevated = false,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final br = BorderRadius.circular(radius);
    final bg = color ?? (elevated ? p.surfaceElevated : p.surface);
    final side = border ?? BorderSide(color: p.border, width: AppSizes.borderThin);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: br,
        border: Border.fromBorderSide(side),
        boxShadow: elevated && Theme.of(context).brightness == Brightness.light
            ? [
                BoxShadow(
                  color: p.shadowTint,
                  blurRadius: AppSpacing.lg,
                  offset: const Offset(AppSpacing.zero, AppSpacing.xs),
                ),
              ]
            : null,
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: br,
        clipBehavior: Clip.antiAlias,
        child: onTap == null
            ? Padding(padding: padding ?? const EdgeInsets.all(AppSpacing.lg), child: child)
            : InkWell(
                onTap: onTap,
                child: Padding(padding: padding ?? const EdgeInsets.all(AppSpacing.lg), child: child),
              ),
      ),
    );
  }
}

/// Brand dark-to-red header banner card with guaranteed contrast foreground text.
class HeroSurface extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;

  const HeroSurface({super.key, required this.child, this.padding});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Container(
      width: double.infinity,
      padding: padding ?? const EdgeInsets.all(AppSpacing.xl),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [p.heroStart, p.heroEnd],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: AppRadius.sheet,
        border: Border.all(color: p.border, width: AppSizes.borderThin),
      ),
      child: DefaultTextStyle.merge(
        style: context.text.bodyMedium?.copyWith(color: p.heroText),
        child: IconTheme(
          data: IconThemeData(color: p.heroText, size: AppSizes.inlineIcon),
          child: child,
        ),
      ),
    );
  }
}

/// Section title row with optional "See all" action button (>=48dp target).
class SectionHeader extends StatelessWidget {
  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  const SectionHeader({
    super.key,
    required this.title,
    this.actionLabel,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: context.text.titleMedium,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
        if (actionLabel != null && onAction != null)
          TextButton(
            onPressed: onAction,
            child: Text(actionLabel!),
          ),
      ],
    );
  }
}

/// Key-value row that wraps cleanly on compact 320dp displays without overflow.
class InfoRow extends StatelessWidget {
  final String label;
  final String value;
  final Widget? trailing;
  final bool showDivider;
  final IconData? icon;

  const InfoRow({
    super.key,
    required this.label,
    this.value = '',
    this.trailing,
    this.showDivider = true,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (icon != null) ...[
                Icon(icon, size: AppSizes.inlineIcon, color: p.textSecondary),
                const SizedBox(width: AppSpacing.sm),
              ],
              Expanded(
                flex: 4,
                child: Text(
                  label,
                  style: context.text.bodyMedium?.copyWith(color: p.textSecondary),
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              if (trailing != null)
                Flexible(flex: 5, child: trailing!)
              else
                Expanded(
                  flex: 5,
                  child: Text(
                    value,
                    textAlign: TextAlign.end,
                    style: context.text.titleSmall,
                  ),
                ),
            ],
          ),
        ),
        if (showDivider) const Divider(),
      ],
    );
  }
}

/// Compact KPI tile with large tabular figure, concise label, and optional trend/icon.
class StatTile extends StatelessWidget {
  final String label;
  final String value;
  final String? trend;
  final IconData? icon;
  final Color? accentColor;
  final VoidCallback? onTap;

  const StatTile({
    super.key,
    required this.label,
    required this.value,
    this.trend,
    this.icon,
    this.accentColor,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final tone = accentColor ?? p.brandText;
    return AppCard(
      padding: const EdgeInsets.all(AppSpacing.md),
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              if (icon != null) ...[
                Icon(icon, size: AppSizes.inlineIcon, color: tone),
                const SizedBox(width: AppSpacing.xs),
              ],
              Expanded(
                child: Text(
                  label,
                  style: context.text.bodySmall,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            value,
            style: context.text.headlineSmall,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          if (trend != null && trend!.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xxs),
            Text(
              trend!,
              style: context.text.bodySmall?.copyWith(color: tone),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ],
      ),
    );
  }
}

/// Circular progress ring used for attendance percentages and term scores.
class ProgressRing extends StatelessWidget {
  final double progress;
  final String label;
  final double size;
  final Color? color;

  const ProgressRing({
    super.key,
    required this.progress,
    required this.label,
    this.size = AppSizes.progressRingSm,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final clamped = progress.clamp(0.0, 1.0);
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(
        painter: _RingPainter(
          progress: clamped,
          trackColor: p.surfaceAlt,
          arcColor: color ?? p.brand,
          strokeWidth: AppSizes.progressStroke,
        ),
        child: Center(
          child: Text(
            label,
            style: size >= AppSizes.progressRingLg
                ? context.text.titleMedium
                : context.text.titleSmall,
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  final double progress;
  final Color trackColor;
  final Color arcColor;
  final double strokeWidth;

  const _RingPainter({
    required this.progress,
    required this.trackColor,
    required this.arcColor,
    required this.strokeWidth,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (math.min(size.width, size.height) - strokeWidth) / 2;
    final rect = Rect.fromCircle(center: center, radius: radius);

    final trackPaint = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawArc(rect, 0, math.pi * 2, false, trackPaint);

    if (progress > 0) {
      final arcPaint = Paint()
        ..color = arcColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.round;
      canvas.drawArc(rect, -math.pi / 2, math.pi * 2 * progress, false, arcPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.trackColor != trackColor ||
      oldDelegate.arcColor != arcColor;
}

/// Thin horizontal progress bar for subject marks and analytics.
class LinearProgressMeter extends StatelessWidget {
  final double progress;
  final Color? color;

  const LinearProgressMeter({super.key, required this.progress, this.color});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final clamped = progress.clamp(0.0, 1.0);
    return ClipRRect(
      borderRadius: AppRadius.pill,
      child: LinearProgressIndicator(
        value: clamped,
        minHeight: AppSizes.progressBarHeight,
        backgroundColor: p.surfaceAlt,
        valueColor: AlwaysStoppedAnimation<Color>(color ?? p.brand),
      ),
    );
  }
}

/// Consistent ListTile inside an AppCard with leading icon badge and trailing control.
class AppListTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;
  final Color? iconColor;

  const AppListTile({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.trailing,
    this.onTap,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final fg = iconColor ?? p.brandText;
    return AppCard(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: AppSizes.touchMin - AppSpacing.lg),
        child: Row(
          children: [
            Container(
              width: AppSizes.tileIconBox,
              height: AppSizes.tileIconBox,
              decoration: BoxDecoration(
                color: p.surfaceAlt,
                borderRadius: AppRadius.input,
              ),
              child: Icon(icon, size: AppSizes.inlineIcon, color: fg),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(title, style: context.text.titleSmall),
                  if (subtitle != null && subtitle!.isNotEmpty) ...[
                    const SizedBox(height: AppSpacing.xxs),
                    Text(subtitle!, style: context.text.bodySmall),
                  ],
                ],
              ),
            ),
            if (trailing != null) ...[
              const SizedBox(width: AppSpacing.sm),
              trailing!,
            ] else if (onTap != null) ...[
              const SizedBox(width: AppSpacing.sm),
              Icon(Icons.chevron_right_rounded, size: AppSizes.inlineIcon, color: p.textSecondary),
            ],
          ],
        ),
      ),
    );
  }
}
