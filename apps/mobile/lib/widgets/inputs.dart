import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../data/models.dart';
import '../theme/tokens.dart';
import 'feedback.dart';
import 'surfaces.dart';

/// Primary CTA button enforcing >=48dp height and integrated loading spinner.
class PrimaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final bool fullWidth;
  final IconData? icon;

  const PrimaryButton({
    super.key,
    required this.label,
    this.onPressed,
    this.loading = false,
    this.fullWidth = true,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final child = AnimatedSwitcher(
      duration: AppDurations.fast,
      child: loading
          ? SizedBox(
              key: const ValueKey('loading'),
              width: AppSizes.inlineIcon,
              height: AppSizes.inlineIcon,
              child: CircularProgressIndicator(strokeWidth: AppSizes.borderFocus, color: p.onBrand),
            )
          : Row(
              key: const ValueKey('label'),
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (icon != null) ...[
                  Icon(icon, size: AppSizes.inlineIcon),
                  const SizedBox(width: AppSpacing.sm),
                ],
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
    );

    final btn = FilledButton(
      onPressed: loading ? null : onPressed,
      child: child,
    );
    return fullWidth ? SizedBox(width: double.infinity, child: btn) : btn;
  }
}

/// Secondary outlined button (>=48dp height).
class SecondaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool fullWidth;
  final IconData? icon;

  const SecondaryButton({
    super.key,
    required this.label,
    this.onPressed,
    this.fullWidth = true,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final btn = icon != null
        ? OutlinedButton.icon(
            onPressed: onPressed,
            icon: Icon(icon, size: AppSizes.inlineIcon),
            label: Text(label),
          )
        : OutlinedButton(onPressed: onPressed, child: Text(label));
    return fullWidth ? SizedBox(width: double.infinity, child: btn) : btn;
  }
}

/// Styled input field with label, helper/error support, prefix icon, and password toggle.
class AppTextField extends StatefulWidget {
  final TextEditingController? controller;
  final String label;
  final String? hint;
  final String? helper;
  final String? errorText;
  final IconData? prefixIcon;
  final bool obscureText;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final TextCapitalization textCapitalization;
  final int maxLines;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final bool enabled;

  const AppTextField({
    super.key,
    this.controller,
    required this.label,
    this.hint,
    this.helper,
    this.errorText,
    this.prefixIcon,
    this.obscureText = false,
    this.keyboardType,
    this.textInputAction,
    this.textCapitalization = TextCapitalization.none,
    this.maxLines = 1,
    this.onChanged,
    this.onSubmitted,
    this.enabled = true,
  });

  @override
  State<AppTextField> createState() => _AppTextFieldState();
}

class _AppTextFieldState extends State<AppTextField> {
  late bool _obscured;

  @override
  void initState() {
    super.initState();
    _obscured = widget.obscureText;
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: widget.controller,
      obscureText: _obscured,
      keyboardType: widget.keyboardType,
      textInputAction: widget.textInputAction,
      textCapitalization: widget.textCapitalization,
      maxLines: widget.obscureText ? 1 : widget.maxLines,
      enabled: widget.enabled,
      onChanged: widget.onChanged,
      onSubmitted: widget.onSubmitted,
      decoration: InputDecoration(
        labelText: widget.label,
        hintText: widget.hint,
        helperText: widget.helper,
        errorText: widget.errorText,
        prefixIcon: widget.prefixIcon != null ? Icon(widget.prefixIcon, size: AppSizes.inlineIcon) : null,
        suffixIcon: widget.obscureText
            ? IconButton(
                tooltip: _obscured ? 'Show password' : 'Hide password',
                icon: Icon(
                  _obscured ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                  size: AppSizes.inlineIcon,
                ),
                onPressed: () => setState(() => _obscured = !_obscured),
              )
            : null,
      ),
    );
  }
}

/// 6-box numeric OTP input supporting keyboard advance, backspace navigation, and paste.
class OtpInput extends StatefulWidget {
  final int length;
  final String value;
  final ValueChanged<String> onChanged;
  final VoidCallback? onCompleted;

  const OtpInput({
    super.key,
    this.length = AppSizes.otpLength,
    this.value = '',
    required this.onChanged,
    this.onCompleted,
  });

  @override
  State<OtpInput> createState() => _OtpInputState();
}

class _OtpInputState extends State<OtpInput> {
  late final List<TextEditingController> _ctrls;
  late final List<FocusNode> _nodes;

  @override
  void initState() {
    super.initState();
    _ctrls = List.generate(widget.length, (i) {
      final initial = i < widget.value.length ? widget.value[i] : '';
      return TextEditingController(text: initial);
    });
    _nodes = List.generate(widget.length, (_) => FocusNode());
  }

  @override
  void didUpdateWidget(covariant OtpInput oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.value != oldWidget.value && widget.value != _combined()) {
      for (var i = 0; i < widget.length; i++) {
        _ctrls[i].text = i < widget.value.length ? widget.value[i] : '';
      }
    }
  }

  @override
  void dispose() {
    for (final c in _ctrls) {
      c.dispose();
    }
    for (final n in _nodes) {
      n.dispose();
    }
    super.dispose();
  }

  String _combined() => _ctrls.map((c) => c.text).join();

  void _handleDigit(int idx, String raw) {
    final digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.length > 1) {
      for (var i = 0; i < widget.length; i++) {
        _ctrls[i].text = i < digits.length ? digits[i] : '';
      }
      final nextFocus = digits.length.clamp(0, widget.length - 1);
      _nodes[nextFocus].requestFocus();
    } else {
      _ctrls[idx].text = digits;
      if (digits.isNotEmpty && idx + 1 < widget.length) {
        _nodes[idx + 1].requestFocus();
      } else if (digits.isEmpty && idx > 0) {
        _nodes[idx - 1].requestFocus();
      }
    }
    final code = _combined();
    widget.onChanged(code);
    if (code.length == widget.length) {
      widget.onCompleted?.call();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        for (var i = 0; i < widget.length; i++) ...[
          if (i > 0) const SizedBox(width: AppSpacing.xs),
          Expanded(
            child: Semantics(
              label: 'OTP digit ${i + 1}',
              child: SizedBox(
                height: AppSizes.otpBoxHeight,
                child: TextField(
                  controller: _ctrls[i],
                  focusNode: _nodes[i],
                  textAlign: TextAlign.center,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  maxLength: widget.length,
                  style: context.text.titleMedium,
                  decoration: const InputDecoration(
                    counterText: '',
                    contentPadding: EdgeInsets.symmetric(vertical: AppSpacing.md),
                  ),
                  onChanged: (v) => _handleDigit(i, v),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// Circular user/student avatar with clean initials fallback.
class Avatar extends StatelessWidget {
  final String name;
  final double size;
  final bool inverted;

  const Avatar({
    super.key,
    required this.name,
    this.size = AppSizes.avatarSm,
    this.inverted = false,
  });

  String _initials() {
    final parts = name.trim().split(RegExp(r'\s+')).where((e) => e.isNotEmpty).toList();
    if (parts.isEmpty) return 'E';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return (parts.first[0] + parts.last[0]).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Semantics(
      label: name,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: inverted ? p.surface : p.brandSoft,
          borderRadius: AppRadius.pill,
          border: Border.all(
            color: inverted ? p.border : p.brand.withValues(alpha: 0.25),
            width: AppSizes.borderThin,
          ),
        ),
        alignment: Alignment.center,
        child: Text(
          _initials(),
          style: (size >= AppSizes.avatarLg ? context.text.titleMedium : context.text.titleSmall)
              ?.copyWith(color: p.brandText),
        ),
      ),
    );
  }
}

/// Header chip allowing guardians with multiple children to switch via bottom sheet.
class ChildSwitcher extends StatelessWidget {
  final StudentProfile student;
  final List<SiblingSummary> children;
  final ValueChanged<String> onSelectChild;

  const ChildSwitcher({
    super.key,
    required this.student,
    required this.children,
    required this.onSelectChild,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final canSwitch = children.length > 1;
    return Semantics(
      button: canSwitch,
      label: canSwitch ? 'Switch active child, current ${student.name}' : student.name,
      child: InkWell(
        borderRadius: AppRadius.pill,
        onTap: !canSwitch
            ? null
            : () {
                showAppBottomSheet<void>(
                  context: context,
                  title: 'Switch Student',
                  builder: (ctx) => Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      for (final ch in children) ...[
                        AppCard(
                          color: ch.id == student.id ? p.brandSoft : p.surface,
                          border: ch.id == student.id
                              ? BorderSide(color: p.brand, width: AppSizes.borderThin)
                              : null,
                          onTap: () {
                            Navigator.pop(ctx);
                            if (ch.id != student.id) onSelectChild(ch.id);
                          },
                          child: Row(
                            children: [
                              Avatar(name: ch.name),
                              const SizedBox(width: AppSpacing.md),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(ch.name, style: ctx.text.titleSmall),
                                    Text(
                                      'Class ${ch.className} · Adm ${ch.admNo}',
                                      style: ctx.text.bodySmall,
                                    ),
                                  ],
                                ),
                              ),
                              if (ch.id == student.id)
                                Icon(Icons.check_circle_rounded, color: p.brandText, size: AppSizes.inlineIcon),
                            ],
                          ),
                        ),
                        const SizedBox(height: AppSpacing.sm),
                      ],
                    ],
                  ),
                );
              },
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.xs),
          decoration: BoxDecoration(
            color: p.surfaceAlt,
            borderRadius: AppRadius.pill,
            border: Border.all(color: p.border, width: AppSizes.borderThin),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Avatar(name: student.name, size: AppSizes.avatarSm - AppSpacing.sm),
              const SizedBox(width: AppSpacing.sm),
              Flexible(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      student.name,
                      style: context.text.titleSmall,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      'Class ${student.className} · Roll ${student.roll}',
                      style: context.text.bodySmall,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              if (canSwitch) ...[
                const SizedBox(width: AppSpacing.xs),
                Icon(Icons.keyboard_arrow_down_rounded, size: AppSizes.inlineIcon, color: p.textSecondary),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Horizontal scrollable pill strip used for Mon-Sat days and filter tabs.
class DateStrip extends StatelessWidget {
  final List<String> items;
  final int selectedIndex;
  final ValueChanged<int> onSelected;

  const DateStrip({
    super.key,
    required this.items,
    required this.selectedIndex,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return SizedBox(
      height: AppSizes.touchMin,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: items.length,
        separatorBuilder: (_, _) => const SizedBox(width: AppSpacing.sm),
        itemBuilder: (_, idx) {
          final selected = idx == selectedIndex;
          return Semantics(
            selected: selected,
            button: true,
            child: InkWell(
              borderRadius: AppRadius.pill,
              onTap: () => onSelected(idx),
              child: Container(
                alignment: Alignment.center,
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                decoration: BoxDecoration(
                  color: selected ? p.brand : p.surface,
                  borderRadius: AppRadius.pill,
                  border: Border.all(
                    color: selected ? p.brand : p.border,
                    width: AppSizes.borderThin,
                  ),
                ),
                child: Text(
                  items[idx],
                  style: context.text.labelLarge?.copyWith(
                    color: selected ? p.onBrand : p.textPrimary,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Interactive monthly attendance grid with colored cells + dots and semantic legend.
class MonthCalendarGrid extends StatelessWidget {
  final DateTime month;
  final Map<String, String> statusByDate;
  final VoidCallback onPrevMonth;
  final VoidCallback onNextMonth;

  const MonthCalendarGrid({
    super.key,
    required this.month,
    required this.statusByDate,
    required this.onPrevMonth,
    required this.onNextMonth,
  });

  static const _weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  static const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final firstDay = DateTime(month.year, month.month, 1);
    final leadingBlanks = (firstDay.weekday - 1) % 7;
    final daysInMonth = DateUtils.getDaysInMonth(month.year, month.month);
    final totalCells = leadingBlanks + daysInMonth;
    final rows = (totalCells / 7).ceil();

    return AppCard(
      child: Column(
        children: [
          Row(
            children: [
              IconButton(
                tooltip: 'Previous month',
                onPressed: onPrevMonth,
                icon: const Icon(Icons.chevron_left_rounded, size: AppSizes.inlineIcon),
              ),
              Expanded(
                child: Text(
                  '${_months[month.month - 1]} ${month.year}',
                  textAlign: TextAlign.center,
                  style: context.text.titleMedium,
                ),
              ),
              IconButton(
                tooltip: 'Next month',
                onPressed: onNextMonth,
                icon: const Icon(Icons.chevron_right_rounded, size: AppSizes.inlineIcon),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Row(
            children: [
              for (final w in _weekdays)
                Expanded(
                  child: Center(
                    child: Text(w, style: context.text.bodySmall?.copyWith(fontWeight: FontWeight.w600)),
                  ),
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          for (var r = 0; r < rows; r++)
            Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.xs),
              child: Row(
                children: [
                  for (var c = 0; c < 7; c++)
                    Expanded(child: _buildDayCell(context, p, r * 7 + c - leadingBlanks + 1, daysInMonth)),
                ],
              ),
            ),
          const SizedBox(height: AppSpacing.sm),
          const Divider(),
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: AppSpacing.lg,
            runSpacing: AppSpacing.xs,
            alignment: WrapAlignment.center,
            children: [
              _LegendItem(color: p.success, label: 'Present'),
              _LegendItem(color: p.danger, label: 'Absent'),
              _LegendItem(color: p.warning, label: 'Late'),
              _LegendItem(color: p.info, label: 'Holiday'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDayCell(BuildContext context, AppPalette p, int day, int daysInMonth) {
    if (day < 1 || day > daysInMonth) {
      return const SizedBox(height: AppSizes.calendarDayHeight);
    }
    final mm = month.month.toString().padLeft(2, '0');
    final dd = day.toString().padLeft(2, '0');
    final iso = '${month.year}-$mm-$dd';
    final raw = (statusByDate[iso] ?? '').toUpperCase();
    final isSunday = DateTime(month.year, month.month, day).weekday == DateTime.sunday;

    Color? fill;
    Color? dot;
    Color textColor = p.textPrimary;

    if (raw == 'PRESENT') {
      fill = p.successBg;
      dot = p.success;
      textColor = p.success;
    } else if (raw == 'ABSENT') {
      fill = p.dangerBg;
      dot = p.danger;
      textColor = p.danger;
    } else if (raw == 'LATE') {
      fill = p.warningBg;
      dot = p.warning;
      textColor = p.warning;
    } else if (raw == 'HOLIDAY' || isSunday) {
      fill = isSunday ? null : p.infoBg;
      dot = isSunday ? null : p.info;
      textColor = isSunday ? p.textSecondary : p.info;
    }

    return Container(
      height: AppSizes.calendarDayHeight,
      margin: const EdgeInsets.symmetric(horizontal: AppSpacing.xxs),
      decoration: BoxDecoration(
        color: fill,
        borderRadius: AppRadius.input,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text('$day', style: context.text.bodySmall?.copyWith(color: textColor, fontWeight: FontWeight.w600)),
          if (dot != null) ...[
            const SizedBox(height: AppSpacing.xxs),
            Container(
              width: AppSizes.calendarDot,
              height: AppSizes.calendarDot,
              decoration: BoxDecoration(color: dot, borderRadius: AppRadius.pill),
            ),
          ],
        ],
      ),
    );
  }
}

class _LegendItem extends StatelessWidget {
  final Color color;
  final String label;

  const _LegendItem({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: AppSizes.calendarDot + AppSpacing.xxs,
          height: AppSizes.calendarDot + AppSpacing.xxs,
          decoration: BoxDecoration(color: color, borderRadius: AppRadius.pill),
        ),
        const SizedBox(width: AppSpacing.xs),
        Text(label, style: context.text.bodySmall),
      ],
    );
  }
}
