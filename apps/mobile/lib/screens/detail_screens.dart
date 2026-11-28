import 'package:flutter/material.dart';
import '../data/models.dart';
import '../state/erp_store.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

class ResultsScreen extends StatefulWidget {
  const ResultsScreen({super.key});

  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen> {
  bool _loading = true;
  String? _error;
  int _selectedIdx = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadStudentResults();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _gradeForPct(int pct) {
    if (pct >= 90) return 'A+';
    if (pct >= 80) return 'A';
    if (pct >= 70) return 'B+';
    if (pct >= 60) return 'B';
    if (pct >= 50) return 'C';
    return 'D';
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    return AppScaffold(
      title: 'Exam Results',
      body: _loading
          ? const SkeletonLoader(itemCount: 4, showHero: true)
          : _error != null
              ? ErrorState(message: _error!, onRetry: _load)
              : store.results.isEmpty
                  ? EmptyState(
                      icon: Icons.bar_chart_rounded,
                      title: 'No exam results yet',
                      message: 'Published marks and grades will appear here after exams conclude.',
                      actionLabel: 'Refresh',
                      onAction: _load,
                    )
                  : _buildContent(context, store, p),
    );
  }

  Widget _buildContent(BuildContext context, ErpStore store, AppPalette p) {
    final safeIdx = _selectedIdx.clamp(0, store.results.length - 1);
    final ex = store.results[safeIdx];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          if (store.results.length > 1) ...[
            DateStrip(
              items: [for (final r in store.results) r.examName],
              selectedIndex: safeIdx,
              onSelected: (i) => setState(() => _selectedIdx = i),
            ),
            const SizedBox(height: AppSpacing.lg),
          ],
          AppCard(
            child: Row(
              children: [
                ProgressRing(
                  progress: ex.pct / 100,
                  label: '${ex.pct}%',
                  size: AppSizes.progressRingLg,
                  color: ex.pct >= 75 ? p.success : (ex.pct >= 50 ? p.warning : p.danger),
                ),
                const SizedBox(width: AppSpacing.lg),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(ex.examName, style: context.text.titleMedium),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        'Total: ${ex.total} / ${ex.max} · Grade ${_gradeForPct(ex.pct)}',
                        style: context.text.titleSmall,
                      ),
                      const SizedBox(height: AppSpacing.xxs),
                      Text('Academic Year ${ex.academicYear}', style: context.text.bodySmall),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xxl),
          const SectionHeader(title: 'Subject Breakdown'),
          const SizedBox(height: AppSpacing.sm),
          for (final sb in ex.subjects) ...[
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text(sb.subject, style: context.text.titleSmall)),
                      Text('${sb.score} / ${sb.maxScore}', style: context.text.titleSmall),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  LinearProgressMeter(
                    progress: sb.maxScore > 0 ? sb.score / sb.maxScore : 0,
                    color: sb.maxScore > 0 && (sb.score / sb.maxScore) >= 0.75 ? p.success : p.brand,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
        ],
      ),
    );
  }
}

class TimetableScreen extends StatefulWidget {
  const TimetableScreen({super.key});

  @override
  State<TimetableScreen> createState() => _TimetableScreenState();
}

class _TimetableScreenState extends State<TimetableScreen> {
  static const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  late int _dayIdx;

  @override
  void initState() {
    super.initState();
    _dayIdx = (DateTime.now().weekday - 1).clamp(0, _days.length - 1);
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;
    final dayLabel = _days[_dayIdx];
    final periods = store.studentTimetable
        .where((s) => s.day.toLowerCase().startsWith(dayLabel.toLowerCase()))
        .toList();

    return AppScaffold(
      title: 'Timetable',
      subtitle: store.currentStudent != null ? 'Class ${store.currentStudent!.className}' : null,
      body: store.studentTimetable.isEmpty
          ? const EmptyState(
              icon: Icons.schedule_rounded,
              title: 'No timetable published',
              message: 'Weekly periods assigned by your school office will appear here.',
            )
          : ListView(
              padding: AppSpacing.screenPadding(context),
              children: [
                DateStrip(
                  items: _days,
                  selectedIndex: _dayIdx,
                  onSelected: (i) => setState(() => _dayIdx = i),
                ),
                const SizedBox(height: AppSpacing.lg),
                if (periods.isEmpty)
                  EmptyState(
                    icon: Icons.weekend_outlined,
                    title: 'No periods on $dayLabel',
                    message: 'Select another weekday above to view its schedule.',
                  )
                else
                  for (var i = 0; i < periods.length; i++) ...[
                    AppCard(
                      color: i == 0 ? p.brandSoft : p.surface,
                      border: i == 0 ? BorderSide(color: p.brand, width: AppSizes.borderThin) : null,
                      child: Row(
                        children: [
                          Container(
                            width: AppSizes.dateBlockSize,
                            padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
                            decoration: BoxDecoration(
                              color: i == 0 ? p.brand : p.surfaceAlt,
                              borderRadius: AppRadius.input,
                            ),
                            child: Column(
                              children: [
                                Text(
                                  'P${i + 1}',
                                  style: context.text.bodySmall?.copyWith(
                                    color: i == 0 ? p.onBrand : p.textSecondary,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                Text(
                                  periods[i].time,
                                  style: context.text.labelSmall?.copyWith(
                                    color: i == 0 ? p.onBrand : p.textSecondary,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: AppSpacing.md),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(periods[i].subject, style: context.text.titleSmall),
                                if (periods[i].subtitle.isNotEmpty) ...[
                                  const SizedBox(height: AppSpacing.xxs),
                                  Text(periods[i].subtitle, style: context.text.bodySmall),
                                ],
                              ],
                            ),
                          ),
                          if (i == 0) const StatusChip('Next', compact: true),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                  ],
              ],
            ),
    );
  }
}

class HomeworkDetailScreen extends StatefulWidget {
  final HomeworkItem item;

  const HomeworkDetailScreen({super.key, required this.item});

  @override
  State<HomeworkDetailScreen> createState() => _HomeworkDetailScreenState();
}

class _HomeworkDetailScreenState extends State<HomeworkDetailScreen> {
  bool _submitting = false;
  late bool _submitted;

  @override
  void initState() {
    super.initState();
    _submitted = widget.item.submittedByMe;
  }

  Future<void> _submit() async {
    if (_submitting || _submitted) return;
    setState(() => _submitting = true);
    try {
      await ErpScope.of(context).submitHomework(widget.item.id);
      if (!mounted) return;
      setState(() {
        _submitted = true;
        _submitting = false;
      });
      showAppSnackBar(context, 'Homework marked as submitted');
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      showAppSnackBar(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final hw = widget.item;
    final p = context.palette;

    return AppScaffold(
      title: 'Assignment Detail',
      bottomBar: _submitted
          ? null
          : PrimaryButton(
              label: 'Mark as Submitted',
              loading: _submitting,
              icon: Icons.check_circle_outline_rounded,
              onPressed: _submit,
            ),
      body: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    SubjectTag(hw.subject),
                    const Spacer(),
                    StatusChip(_submitted ? 'SUBMITTED' : 'PENDING'),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                Text(hw.title, style: context.text.headlineSmall),
                const SizedBox(height: AppSpacing.md),
                InfoRow(label: 'Due Date', value: formatIndianDate(hw.dueDate), icon: Icons.event_rounded),
                if (hw.teacherName.isNotEmpty)
                  InfoRow(label: 'Assigned By', value: hw.teacherName, icon: Icons.person_outline_rounded),
                InfoRow(
                  label: 'Class',
                  value: hw.className.isNotEmpty ? hw.className : (ErpScope.of(context).currentStudent?.className ?? '—'),
                  showDivider: false,
                  icon: Icons.school_outlined,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Instructions & Attachments', style: context.text.titleMedium),
                const SizedBox(height: AppSpacing.sm),
                Text(
                  'Complete "${hw.title}" for ${hw.subject} and submit before ${formatIndianDate(hw.dueDate)}.',
                  style: context.text.bodyMedium?.copyWith(color: p.textSecondary),
                ),
                const SizedBox(height: AppSpacing.md),
                AppListTile(
                  icon: Icons.attach_file_rounded,
                  title: 'No attachments uploaded',
                  subtitle: 'Submit offline in notebook or mark completed below',
                  iconColor: p.textSecondary,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class DiaryScreen extends StatefulWidget {
  const DiaryScreen({super.key});

  @override
  State<DiaryScreen> createState() => _DiaryScreenState();
}

class _DiaryScreenState extends State<DiaryScreen> {
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadStudentDiary();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    return AppScaffold(
      title: 'Class Diary',
      body: _loading
          ? const SkeletonLoader(itemCount: 4)
          : _error != null
              ? ErrorState(message: _error!, onRetry: _load)
              : store.diary.isEmpty
                  ? EmptyState(
                      icon: Icons.menu_book_rounded,
                      title: 'No diary notes yet',
                      message: 'Daily classroom remarks from teachers will appear here.',
                      actionLabel: 'Refresh',
                      onAction: _load,
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: AppSpacing.screenPadding(context),
                        itemCount: store.diary.length,
                        separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
                        itemBuilder: (_, idx) {
                          final d = store.diary[idx];
                          return AppCard(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    SubjectTag(d.subject),
                                    const SizedBox(width: AppSpacing.sm),
                                    Expanded(
                                      child: Text(
                                        d.toLabel,
                                        style: context.text.bodySmall,
                                        textAlign: TextAlign.end,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: AppSpacing.md),
                                Text(d.text, style: context.text.bodyMedium),
                                if (d.authorName.isNotEmpty) ...[
                                  const SizedBox(height: AppSpacing.sm),
                                  Text(
                                    '— ${d.authorName}',
                                    style: context.text.bodySmall?.copyWith(color: p.textSecondary),
                                  ),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}

class LeaveScreen extends StatefulWidget {
  const LeaveScreen({super.key});

  @override
  State<LeaveScreen> createState() => _LeaveScreenState();
}

class _LeaveScreenState extends State<LeaveScreen> {
  final _reasonCtrl = TextEditingController();
  DateTimeRange _range = DateTimeRange(start: DateTime.now(), end: DateTime.now());
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  String? _reasonErr;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadStudentLeaves();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _iso(DateTime d) => d.toIso8601String().substring(0, 10);

  Future<void> _pickRange() async {
    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime.now().subtract(const Duration(days: 30)),
      lastDate: DateTime.now().add(const Duration(days: 180)),
      initialDateRange: _range,
    );
    if (picked != null) setState(() => _range = picked);
  }

  Future<void> _submit() async {
    if (_submitting) return;
    final reason = _reasonCtrl.text.trim();
    if (reason.length < 3) {
      setState(() => _reasonErr = 'Enter a short reason for leave (min 3 characters).');
      return;
    }
    setState(() {
      _submitting = true;
      _reasonErr = null;
    });
    try {
      await ErpScope.of(context).applyStudentLeave(
        fromDate: _iso(_range.start),
        toDate: _iso(_range.end),
        reason: reason,
      );
      _reasonCtrl.clear();
      if (mounted) showAppSnackBar(context, 'Leave request submitted');
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return AppScaffold(
      title: 'Leave Requests',
      body: _loading
          ? const SkeletonLoader(itemCount: 4)
          : _error != null
              ? ErrorState(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: AppSpacing.screenPadding(context),
                    children: [
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text('Apply for Leave', style: context.text.titleMedium),
                            const SizedBox(height: AppSpacing.md),
                            AppListTile(
                              icon: Icons.date_range_rounded,
                              title: 'Leave Dates',
                              subtitle: '${formatIndianDate(_iso(_range.start))} → ${formatIndianDate(_iso(_range.end))}',
                              onTap: _pickRange,
                            ),
                            const SizedBox(height: AppSpacing.md),
                            AppTextField(
                              controller: _reasonCtrl,
                              label: 'Reason',
                              hint: 'e.g. Family function or medical checkup',
                              errorText: _reasonErr,
                              maxLines: 2,
                              textInputAction: TextInputAction.done,
                            ),
                            const SizedBox(height: AppSpacing.md),
                            PrimaryButton(
                              label: 'Submit Leave Request',
                              loading: _submitting,
                              onPressed: _submit,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xxl),
                      const SectionHeader(title: 'History'),
                      const SizedBox(height: AppSpacing.sm),
                      if (store.leaves.isEmpty)
                        const AppCard(
                          child: EmptyState(
                            icon: Icons.event_available_rounded,
                            title: 'No leave requests yet',
                            message: 'Submitted leave applications will show their approval status here.',
                          ),
                        )
                      else
                        for (final l in store.leaves) ...[
                          AppCard(
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '${formatIndianDate(l.fromDate)} → ${formatIndianDate(l.toDate)}',
                                        style: context.text.titleSmall,
                                      ),
                                      const SizedBox(height: AppSpacing.xs),
                                      Text(l.reason, style: context.text.bodySmall),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: AppSpacing.sm),
                                StatusChip(l.status),
                              ],
                            ),
                          ),
                          const SizedBox(height: AppSpacing.sm),
                        ],
                    ],
                  ),
                ),
    );
  }
}

class TransportScreen extends StatelessWidget {
  const TransportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final route = ErpScope.of(context).currentStudent?.route;
    final p = context.palette;

    return AppScaffold(
      title: 'School Transport',
      body: route == null
          ? const EmptyState(
              icon: Icons.directions_bus_outlined,
              title: 'No bus route assigned',
              message: 'Contact your school transport desk if bus service is required.',
            )
          : ListView(
              padding: AppSpacing.screenPadding(context),
              children: [
                HeroSurface(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('ASSIGNED ROUTE', style: context.text.labelSmall?.copyWith(color: p.heroMuted)),
                      const SizedBox(height: AppSpacing.xs),
                      Text(route.name, style: context.text.headlineSmall?.copyWith(color: p.heroText)),
                      const SizedBox(height: AppSpacing.xs),
                      Text('Bus No. ${route.busNumber}', style: context.text.bodySmall?.copyWith(color: p.heroMuted)),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                AppCard(
                  child: Column(
                    children: [
                      InfoRow(label: 'Driver Name', value: route.driverName, icon: Icons.person_outline_rounded),
                      InfoRow(label: 'Driver Phone', value: route.driverPhone, icon: Icons.phone_outlined),
                      InfoRow(
                        label: 'Pickup / Drop',
                        value: '${route.pickupTime} / ${route.dropTime}',
                        showDivider: false,
                        icon: Icons.schedule_rounded,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.xxl),
                const SectionHeader(title: 'Route Stops'),
                const SizedBox(height: AppSpacing.sm),
                if (route.stops.isEmpty)
                  const AppCard(child: EmptyState(icon: Icons.pin_drop_outlined, title: 'Stops not listed'))
                else
                  AppCard(
                    child: Column(
                      children: [
                        for (var i = 0; i < route.stops.length; i++)
                          InfoRow(
                            label: 'Stop ${i + 1}',
                            value: route.stops[i],
                            icon: Icons.location_on_outlined,
                            showDivider: i != route.stops.length - 1,
                          ),
                      ],
                    ),
                  ),
              ],
            ),
    );
  }
}

class LibraryScreen extends StatefulWidget {
  const LibraryScreen({super.key});

  @override
  State<LibraryScreen> createState() => _LibraryScreenState();
}

class _LibraryScreenState extends State<LibraryScreen> {
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadStudentLibrary();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return AppScaffold(
      title: 'Library Books',
      body: _loading
          ? const SkeletonLoader(itemCount: 4)
          : _error != null
              ? ErrorState(message: _error!, onRetry: _load)
              : store.library.isEmpty
                  ? EmptyState(
                      icon: Icons.local_library_outlined,
                      title: 'No books issued',
                      message: 'Books checked out from the school library will appear here.',
                      actionLabel: 'Refresh',
                      onAction: _load,
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: AppSpacing.screenPadding(context),
                        itemCount: store.library.length,
                        separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
                        itemBuilder: (_, idx) {
                          final b = store.library[idx];
                          return AppListTile(
                            icon: Icons.menu_book_rounded,
                            title: b.title,
                            subtitle: '${b.author.isNotEmpty ? '${b.author} · ' : ''}Due ${formatIndianDate(b.dueDate)}',
                            trailing: StatusChip(b.status, compact: true),
                          );
                        },
                      ),
                    ),
    );
  }
}

class EventsScreen extends StatefulWidget {
  const EventsScreen({super.key});

  @override
  State<EventsScreen> createState() => _EventsScreenState();
}

class _EventsScreenState extends State<EventsScreen> {
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadStudentEvents();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    return AppScaffold(
      title: 'School Calendar',
      body: _loading
          ? const SkeletonLoader(itemCount: 4)
          : _error != null
              ? ErrorState(message: _error!, onRetry: _load)
              : store.events.isEmpty
                  ? EmptyState(
                      icon: Icons.event_outlined,
                      title: 'No upcoming events',
                      message: 'Holidays, PTMs, and exam schedules will be listed here.',
                      actionLabel: 'Refresh',
                      onAction: _load,
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: AppSpacing.screenPadding(context),
                        itemCount: store.events.length,
                        separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
                        itemBuilder: (_, idx) {
                          final e = store.events[idx];
                          final dt = DateTime.tryParse(e.date);
                          const mon = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
                          return AppCard(
                            child: Row(
                              children: [
                                Container(
                                  width: AppSizes.dateBlockSize,
                                  height: AppSizes.dateBlockSize,
                                  decoration: BoxDecoration(
                                    color: p.brandSoft,
                                    borderRadius: AppRadius.input,
                                    border: Border.all(color: p.dangerBorder, width: AppSizes.borderThin),
                                  ),
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Text(
                                        dt != null ? '${dt.day}' : '--',
                                        style: context.text.titleSmall?.copyWith(color: p.brandText),
                                      ),
                                      Text(
                                        dt != null ? mon[dt.month - 1] : '',
                                        style: context.text.labelSmall?.copyWith(color: p.brandText),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: AppSpacing.md),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(e.title, style: context.text.titleSmall),
                                      const SizedBox(height: AppSpacing.xxs),
                                      Text(formatIndianDate(e.date), style: context.text.bodySmall),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: AppSpacing.sm),
                                StatusChip(e.type, compact: true),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}

class HelpDeskScreen extends StatefulWidget {
  const HelpDeskScreen({super.key});

  @override
  State<HelpDeskScreen> createState() => _HelpDeskScreenState();
}

class _HelpDeskScreenState extends State<HelpDeskScreen> {
  final _msgCtrl = TextEditingController();
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  String? _inputErr;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadStudentHelpdesk();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _send() async {
    if (_submitting) return;
    final msg = _msgCtrl.text.trim();
    if (msg.length < 4) {
      setState(() => _inputErr = 'Describe your question in a few words.');
      return;
    }
    setState(() {
      _submitting = true;
      _inputErr = null;
    });
    try {
      await ErpScope.of(context).createHelpdeskTicket(msg);
      _msgCtrl.clear();
      if (mounted) showAppSnackBar(context, 'Inquiry sent to school office');
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    return AppScaffold(
      title: 'Help Desk',
      body: _loading
          ? const SkeletonLoader(itemCount: 4)
          : _error != null
              ? ErrorState(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: AppSpacing.screenPadding(context),
                    children: [
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text('Contact School Office', style: context.text.titleMedium),
                            const SizedBox(height: AppSpacing.md),
                            AppTextField(
                              controller: _msgCtrl,
                              label: 'Your Question or Request',
                              hint: 'e.g. Request bonafide certificate copy',
                              errorText: _inputErr,
                              maxLines: 3,
                            ),
                            const SizedBox(height: AppSpacing.md),
                            PrimaryButton(
                              label: 'Send Inquiry',
                              loading: _submitting,
                              icon: Icons.send_rounded,
                              onPressed: _send,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xxl),
                      const SectionHeader(title: 'Past Inquiries'),
                      const SizedBox(height: AppSpacing.sm),
                      if (store.tickets.isEmpty)
                        const AppCard(
                          child: EmptyState(
                            icon: Icons.support_agent_rounded,
                            title: 'No inquiries yet',
                            message: 'Questions you send to the office and their replies appear here.',
                          ),
                        )
                      else
                        for (final t in store.tickets) ...[
                          AppCard(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(child: Text(t.message, style: context.text.titleSmall)),
                                    const SizedBox(width: AppSpacing.sm),
                                    StatusChip(t.status, compact: true),
                                  ],
                                ),
                                if (t.reply != null && t.reply!.isNotEmpty) ...[
                                  const SizedBox(height: AppSpacing.md),
                                  Container(
                                    width: double.infinity,
                                    padding: const EdgeInsets.all(AppSpacing.md),
                                    decoration: BoxDecoration(
                                      color: p.surfaceAlt,
                                      borderRadius: AppRadius.input,
                                    ),
                                    child: Text('Office Reply: ${t.reply}', style: context.text.bodySmall),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const SizedBox(height: AppSpacing.sm),
                        ],
                    ],
                  ),
                ),
    );
  }
}

class NoticesScreen extends StatelessWidget {
  const NoticesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final notices = ErpScope.of(context).visibleNotices;
    final p = context.palette;

    return AppScaffold(
      title: 'Notices & Circulars',
      body: notices.isEmpty
          ? const EmptyState(
              icon: Icons.campaign_outlined,
              title: 'No notices posted',
              message: 'Announcements published by your institution will appear here.',
            )
          : ListView.separated(
              padding: AppSpacing.screenPadding(context),
              itemCount: notices.length,
              separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
              itemBuilder: (_, idx) {
                final n = notices[idx];
                return AppCard(
                  onTap: () => showAppBottomSheet<void>(
                    context: context,
                    title: n.title,
                    builder: (ctx) => Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        StatusChip(n.audience),
                        const SizedBox(height: AppSpacing.md),
                        Text(n.body, style: ctx.text.bodyMedium),
                      ],
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(n.title, style: context.text.titleSmall)),
                          const SizedBox(width: AppSpacing.sm),
                          StatusChip(n.audience, compact: true),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Text(n.body, style: context.text.bodyMedium?.copyWith(color: p.textSecondary)),
                    ],
                  ),
                );
              },
            ),
    );
  }
}

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final st = store.currentStudent;
    final p = context.palette;

    return AppScaffold(
      title: 'Profile & Settings',
      body: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          if (st != null) ...[
            HeroSurface(
              child: Row(
                children: [
                  Avatar(name: st.name, size: AppSizes.avatarLg, inverted: true),
                  const SizedBox(width: AppSpacing.lg),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(st.name, style: context.text.headlineSmall?.copyWith(color: p.heroText)),
                        const SizedBox(height: AppSpacing.xxs),
                        Text(
                          'Class ${st.className} · Roll #${st.roll}',
                          style: context.text.bodyMedium?.copyWith(color: p.heroMuted),
                        ),
                        Text(
                          '${store.schoolName} · ${st.admNo}',
                          style: context.text.bodySmall?.copyWith(color: p.heroMuted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Student & Guardian Info', style: context.text.titleMedium),
                  const SizedBox(height: AppSpacing.sm),
                  InfoRow(label: 'Admission No', value: st.admNo, icon: Icons.badge_outlined),
                  InfoRow(label: store.labels.unitTeacher, value: st.classTeacherName, icon: Icons.person_outline_rounded),
                  InfoRow(label: 'Guardian Name', value: st.guardianName, icon: Icons.family_restroom_rounded),
                  InfoRow(
                    label: 'Guardian Phone',
                    value: st.guardianPhone,
                    showDivider: false,
                    icon: Icons.phone_outlined,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
          ],
          if (store.schoolBranding != null) ...[
            AppCard(
              child: Row(
                children: [
                  SchoolBrandAvatar(branding: store.schoolBranding, size: AppSizes.avatarMd),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(store.schoolBranding!.displayName, style: context.text.titleSmall),
                        if (store.schoolBranding!.tagline?.isNotEmpty == true)
                          Text(store.schoolBranding!.tagline!, style: context.text.bodySmall),
                        Text(
                          '${store.schoolBranding!.shortName} · ${store.schoolBranding!.code}',
                          style: context.text.labelSmall,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
          ],
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Appearance', style: context.text.titleMedium),
                const SizedBox(height: AppSpacing.xs),
                Text('Switch between Light, Dark, or follow system setting.', style: context.text.bodySmall),
                const SizedBox(height: AppSpacing.md),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  children: [
                    ChoiceChip(
                      avatar: const Icon(Icons.light_mode_rounded, size: AppSizes.chipIcon),
                      label: const Text('Light'),
                      selected: store.themeMode == ThemeMode.light,
                      onSelected: (_) => store.setThemeMode(ThemeMode.light),
                    ),
                    ChoiceChip(
                      avatar: const Icon(Icons.dark_mode_rounded, size: AppSizes.chipIcon),
                      label: const Text('Dark'),
                      selected: store.themeMode == ThemeMode.dark,
                      onSelected: (_) => store.setThemeMode(ThemeMode.dark),
                    ),
                    ChoiceChip(
                      avatar: const Icon(Icons.brightness_auto_rounded, size: AppSizes.chipIcon),
                      label: const Text('System'),
                      selected: store.themeMode == ThemeMode.system,
                      onSelected: (_) => store.setThemeMode(ThemeMode.system),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          AppCard(
            child: Column(
              children: [
                const InfoRow(label: 'App Version', value: AppPalette.appVersionLabel, showDivider: false, icon: Icons.info_outline_rounded),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          SecondaryButton(
            label: 'Sign Out',
            icon: Icons.logout_rounded,
            onPressed: () async {
              final ok = await showConfirmDialog(
                context: context,
                title: 'Sign out?',
                message: 'Your saved session on this device will be cleared.',
                confirmLabel: 'Sign Out',
                destructive: true,
              );
              if (ok && context.mounted) {
                Navigator.of(context).popUntil((r) => r.isFirst);
                await store.signOut();
              }
            },
          ),
          const SizedBox(height: AppSpacing.lg),
          const PoweredByEdunoxis(),
        ],
      ),
    );
  }
}
