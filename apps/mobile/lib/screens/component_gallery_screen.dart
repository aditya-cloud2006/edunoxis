import 'package:flutter/material.dart';
import '../state/erp_store.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Debug-only design system showcase for inspecting every token and component in light and dark mode.
class ComponentGalleryScreen extends StatefulWidget {
  const ComponentGalleryScreen({super.key});

  @override
  State<ComponentGalleryScreen> createState() => _ComponentGalleryScreenState();
}

class _ComponentGalleryScreenState extends State<ComponentGalleryScreen> {
  String _otp = '482910';
  bool _loadingBtn = false;
  int _stripIdx = 0;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final now = DateTime.now();

    return AppScaffold(
      title: 'Design System Gallery',
      subtitle: 'Tokens & reusable components',
      actions: const [ThemeToggleIcon()],
      body: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          const SectionHeader(title: 'Typography & Hero'),
          const SizedBox(height: AppSpacing.sm),
          HeroSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('EDUNOXIS DESIGN SYSTEM', style: context.text.labelSmall?.copyWith(color: p.heroMuted)),
                const SizedBox(height: AppSpacing.xs),
                Text('Inter Display 28/700', style: context.text.displaySmall?.copyWith(color: p.heroText)),
                const SizedBox(height: AppSpacing.xs),
                Text('Black & Crimson Red Palette · Light / Dark', style: context.text.bodySmall?.copyWith(color: p.heroMuted)),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Title 20/600', style: context.text.headlineSmall),
                const SizedBox(height: AppSpacing.xs),
                Text('Subtitle 16/600', style: context.text.titleMedium),
                const SizedBox(height: AppSpacing.xs),
                Text('Body 14/400 — Calm school-first typography with 1.5 line height.', style: context.text.bodyMedium),
                const SizedBox(height: AppSpacing.xs),
                Text('Caption 12/500 · ${formatRupee(123456)} · ${formatIndianDate('2026-11-27')}', style: context.text.bodySmall),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xxl),
          const SectionHeader(title: 'Buttons & Inputs'),
          const SizedBox(height: AppSpacing.sm),
          PrimaryButton(
            label: _loadingBtn ? 'Submitting...' : 'Primary Action Button',
            loading: _loadingBtn,
            icon: Icons.check_rounded,
            onPressed: () => setState(() => _loadingBtn = !_loadingBtn),
          ),
          const SizedBox(height: AppSpacing.sm),
          SecondaryButton(
            label: 'Secondary Action',
            icon: Icons.download_rounded,
            onPressed: () => showAppSnackBar(context, 'Secondary action tapped'),
          ),
          const SizedBox(height: AppSpacing.md),
          const AppTextField(
            label: 'School Code',
            hint: 'e.g. SVM-1001',
            prefixIcon: Icons.apartment_rounded,
          ),
          const SizedBox(height: AppSpacing.md),
          const AppTextField(
            label: 'Password',
            obscureText: true,
            prefixIcon: Icons.lock_outline_rounded,
          ),
          const SizedBox(height: AppSpacing.md),
          OtpInput(value: _otp, onChanged: (v) => setState(() => _otp = v)),
          const SizedBox(height: AppSpacing.xxl),
          const SectionHeader(title: 'Status Chips & Progress'),
          const SizedBox(height: AppSpacing.sm),
          const Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              StatusChip('PAID'),
              StatusChip('DUE'),
              StatusChip('OVERDUE'),
              StatusChip('PRESENT'),
              StatusChip('ABSENT'),
              StatusChip('LATE'),
              StatusChip('PENDING'),
              StatusChip('HOLIDAY'),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          const Row(
            children: [
              Expanded(child: StatTile(label: 'Attendance', value: '94%', trend: 'This month', icon: Icons.calendar_today_rounded)),
              SizedBox(width: AppSpacing.md),
              Expanded(child: StatTile(label: 'Homework', value: '2', trend: 'Due today', icon: Icons.assignment_rounded)),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          AppCard(
            child: Row(
              children: [
                const ProgressRing(progress: 0.92, label: '92%'),
                const SizedBox(width: AppSpacing.lg),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Term Progress', style: context.text.titleSmall),
                      const SizedBox(height: AppSpacing.sm),
                      const LinearProgressMeter(progress: 0.84),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xxl),
          const SectionHeader(title: 'Strips & Calendar'),
          const SizedBox(height: AppSpacing.sm),
          DateStrip(
            items: const ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
            selectedIndex: _stripIdx,
            onSelected: (i) => setState(() => _stripIdx = i),
          ),
          const SizedBox(height: AppSpacing.md),
          MonthCalendarGrid(
            month: now,
            statusByDate: {
              '${now.year}-${now.month.toString().padLeft(2, '0')}-02': 'PRESENT',
              '${now.year}-${now.month.toString().padLeft(2, '0')}-03': 'ABSENT',
              '${now.year}-${now.month.toString().padLeft(2, '0')}-04': 'LATE',
              '${now.year}-${now.month.toString().padLeft(2, '0')}-05': 'HOLIDAY',
            },
            onPrevMonth: () {},
            onNextMonth: () {},
          ),
          const SizedBox(height: AppSpacing.xxl),
          const SectionHeader(title: 'Empty & Error States'),
          const SizedBox(height: AppSpacing.sm),
          const AppCard(
            child: EmptyState(
              title: 'No upcoming exams',
              message: 'Published schedules will appear here.',
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          ErrorState(
            message: 'Connection timed out while fetching timetable.',
            onRetry: () => ErpScope.of(context).toggleTheme(),
          ),
        ],
      ),
    );
  }
}
