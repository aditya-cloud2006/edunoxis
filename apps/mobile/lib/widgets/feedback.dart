import 'package:flutter/material.dart';
import '../theme/tokens.dart';
import 'surfaces.dart';

/// Semantic status chip with icon + accessible text + tinted surface (never color-only).
class StatusChip extends StatelessWidget {
  final String label;
  final bool compact;

  const StatusChip(this.label, {super.key, this.compact = false});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final norm = label.trim().toUpperCase();
    final key = norm.contains(' ') ? norm.split(' ').last : norm;

    late final Color fg;
    late final Color bg;
    late final Color border;
    late final IconData icon;
    late final String display;

    switch (key) {
      case 'PAID':
      case 'PRESENT':
      case 'P':
      case 'SUBMITTED':
      case 'APPROVED':
      case 'RETURNED':
      case 'RESOLVED':
        fg = p.success;
        bg = p.successBg;
        border = p.successBorder;
        icon = Icons.check_circle_outline_rounded;
        display = norm.contains(' ') ? label.trim() : _titleCase(key == 'P' ? 'PRESENT' : key);
        break;
      case 'PARTIAL':
      case 'LATE':
      case 'L':
      case 'PENDING':
      case 'ISSUED':
      case 'OPEN':
      case 'PTM':
        fg = p.warning;
        bg = p.warningBg;
        border = p.warningBorder;
        icon = Icons.schedule_rounded;
        display = norm.contains(' ') ? label.trim() : _titleCase(key == 'L' ? 'LATE' : key);
        break;
      case 'OVERDUE':
      case 'DUE':
      case 'ABSENT':
      case 'A':
      case 'REJECTED':
        fg = p.danger;
        bg = p.dangerBg;
        border = p.dangerBorder;
        icon = key == 'DUE' || key == 'OVERDUE'
            ? Icons.error_outline_rounded
            : Icons.cancel_outlined;
        display = norm.contains(' ') ? label.trim() : _titleCase(key == 'A' ? 'ABSENT' : key);
        break;
      case 'HOLIDAY':
      case 'EXAM':
      case 'EVENT':
      case 'ALL':
      case 'PARENTS':
      case 'STAFF':
        fg = p.info;
        bg = p.infoBg;
        border = p.infoBorder;
        icon = Icons.info_outline_rounded;
        display = norm.contains(' ') ? label.trim() : _titleCase(key);
        break;
      default:
        fg = p.textSecondary;
        bg = p.surfaceAlt;
        border = p.border;
        icon = Icons.label_outline_rounded;
        display = label.isEmpty ? '—' : label;
    }

    return Semantics(
      label: 'Status: $display',
      child: Container(
        padding: EdgeInsets.symmetric(
          horizontal: compact ? AppSpacing.sm : AppSpacing.md,
          vertical: AppSpacing.xs,
        ),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: AppRadius.pill,
          border: Border.all(color: border, width: AppSizes.borderThin),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: AppSizes.chipIcon, color: fg),
            const SizedBox(width: AppSpacing.xs),
            Text(
              display,
              style: context.text.bodySmall?.copyWith(color: fg, fontWeight: FontWeight.w600),
            ),
          ],
        ),
      ),
    );
  }

  String _titleCase(String s) {
    if (s.isEmpty) return s;
    if (s == 'PTM') return 'PTM';
    return s[0] + s.substring(1).toLowerCase();
  }
}

/// Subject category pill using semantic accents deterministically by subject name.
class SubjectTag extends StatelessWidget {
  final String subject;

  const SubjectTag(this.subject, {super.key});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final palettePairs = [
      (p.brandText, p.brandSoft, p.dangerBorder),
      (p.info, p.infoBg, p.infoBorder),
      (p.success, p.successBg, p.successBorder),
      (p.warning, p.warningBg, p.warningBorder),
    ];
    final idx = subject.codeUnits.fold<int>(0, (a, b) => a + b) % palettePairs.length;
    final style = palettePairs[idx];

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
      decoration: BoxDecoration(
        color: style.$2,
        borderRadius: AppRadius.input,
        border: Border.all(color: style.$3, width: AppSizes.borderThin),
      ),
      child: Text(
        subject,
        style: context.text.bodySmall?.copyWith(color: style.$1, fontWeight: FontWeight.w600),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
    );
  }
}

/// Calm empty state with icon, title, concise description, and optional primary CTA.
class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? message;
  final String? actionLabel;
  final VoidCallback? onAction;

  const EmptyState({
    super.key,
    this.icon = Icons.inbox_outlined,
    required this.title,
    this.message,
    this.actionLabel,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.xxl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: AppSizes.avatarLg,
              height: AppSizes.avatarLg,
              decoration: BoxDecoration(
                color: p.surfaceAlt,
                borderRadius: AppRadius.pill,
                border: Border.all(color: p.border, width: AppSizes.borderThin),
              ),
              child: Icon(icon, size: AppSizes.emptyIcon, color: p.textSecondary),
            ),
            const SizedBox(height: AppSpacing.lg),
            Text(title, style: context.text.titleMedium, textAlign: TextAlign.center),
            if (message != null && message!.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.xs),
              Text(
                message!,
                style: context.text.bodyMedium?.copyWith(color: p.textSecondary),
                textAlign: TextAlign.center,
              ),
            ],
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: AppSpacing.lg),
              OutlinedButton(onPressed: onAction, child: Text(actionLabel!)),
            ],
          ],
        ),
      ),
    );
  }
}

/// Accessible error banner with Retry action.
class ErrorState extends StatelessWidget {
  final String title;
  final String message;
  final VoidCallback? onRetry;

  const ErrorState({
    super.key,
    this.title = 'Unable to load',
    required this.message,
    this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.xl),
        child: AppCard(
          color: p.dangerBg,
          border: BorderSide(color: p.dangerBorder, width: AppSizes.borderThin),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.error_outline_rounded, size: AppSizes.emptyIcon, color: p.danger),
              const SizedBox(height: AppSpacing.md),
              Text(title, style: context.text.titleMedium, textAlign: TextAlign.center),
              const SizedBox(height: AppSpacing.xs),
              Text(
                message,
                style: context.text.bodyMedium?.copyWith(color: p.textSecondary),
                textAlign: TextAlign.center,
              ),
              if (onRetry != null) ...[
                const SizedBox(height: AppSpacing.lg),
                FilledButton.icon(
                  onPressed: onRetry,
                  icon: const Icon(Icons.refresh_rounded, size: AppSizes.inlineIcon),
                  label: const Text('Retry'),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Self-contained lightweight animated shimmer placeholder (zero external dependency).
class SkeletonLoader extends StatefulWidget {
  final int itemCount;
  final bool showHero;
  final EdgeInsetsGeometry? padding;

  const SkeletonLoader({
    super.key,
    this.itemCount = 4,
    this.showHero = false,
    this.padding,
  });

  @override
  State<SkeletonLoader> createState() => _SkeletonLoaderState();
}

class _SkeletonLoaderState extends State<SkeletonLoader> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: AppDurations.shimmer)..repeat(reverse: true);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (context, _) {
        final tone = Color.lerp(p.surfaceAlt, p.border, _ctrl.value)!;
        return ListView(
          shrinkWrap: true,
          padding: widget.padding ?? AppSpacing.screenPadding(context),
          physics: const NeverScrollableScrollPhysics(),
          children: [
            if (widget.showHero) ...[
              Container(
                height: AppSizes.skeletonCardHeight + AppSpacing.xxxl,
                decoration: BoxDecoration(color: tone, borderRadius: AppRadius.sheet),
              ),
              const SizedBox(height: AppSpacing.lg),
            ],
            for (var i = 0; i < widget.itemCount; i++) ...[
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      height: AppSizes.skeletonLineLg,
                      width: double.infinity,
                      decoration: BoxDecoration(color: tone, borderRadius: AppRadius.input),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    FractionallySizedBox(
                      widthFactor: i.isEven ? 0.65 : 0.45,
                      child: Container(
                        height: AppSizes.skeletonLineMd,
                        decoration: BoxDecoration(color: tone, borderRadius: AppRadius.input),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),
            ],
          ],
        );
      },
    );
  }
}

/// Shared modal bottom sheet with drag handle and consistent horizontal padding.
Future<T?> showAppBottomSheet<T>({
  required BuildContext context,
  required String title,
  required WidgetBuilder builder,
}) {
  final p = context.palette;
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: AppSpacing.maxContentWidth),
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            AppSpacing.screenHorizontal(ctx),
            AppSpacing.md,
            AppSpacing.screenHorizontal(ctx),
            AppSpacing.xxl,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: AppSizes.sheetHandleWidth,
                  height: AppSizes.sheetHandleHeight,
                  decoration: BoxDecoration(color: p.border, borderRadius: AppRadius.pill),
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              Text(title, style: ctx.text.titleMedium),
              const SizedBox(height: AppSpacing.md),
              Flexible(child: SingleChildScrollView(child: builder(ctx))),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Accessible confirmation dialog for destructive or unsaved-changes prompts.
Future<bool> showConfirmDialog({
  required BuildContext context,
  required String title,
  required String message,
  String confirmLabel = 'Confirm',
  String cancelLabel = 'Cancel',
  bool destructive = false,
}) async {
  final p = context.palette;
  final result = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title, style: ctx.text.titleMedium),
      content: Text(message, style: ctx.text.bodyMedium?.copyWith(color: p.textSecondary)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(cancelLabel)),
        FilledButton(
          style: destructive ? FilledButton.styleFrom(backgroundColor: p.danger) : null,
          onPressed: () => Navigator.pop(ctx, true),
          child: Text(confirmLabel),
        ),
      ],
    ),
  );
  return result == true;
}

void showAppSnackBar(BuildContext context, String message, {bool isError = false}) {
  final p = context.palette;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(
          message,
          style: context.text.bodyMedium?.copyWith(color: p.onBrand, fontWeight: FontWeight.w600),
        ),
        backgroundColor: isError ? p.danger : p.heroStart,
        behavior: SnackBarBehavior.floating,
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.card),
        margin: const EdgeInsets.all(AppSpacing.lg),
      ),
    );
}
