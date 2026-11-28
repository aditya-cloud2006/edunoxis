import 'package:flutter/material.dart';
import '../data/models.dart';
import '../state/erp_store.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Main navigation shell for Teacher accounts (Home, Attendance, Homework, More).
class TeacherShellScreen extends StatefulWidget {
  const TeacherShellScreen({super.key});

  @override
  State<TeacherShellScreen> createState() => _TeacherShellScreenState();
}

class _TeacherShellScreenState extends State<TeacherShellScreen> {
  int _index = 0;

  Future<void> _confirmSignOut() async {
    final store = ErpScope.of(context);
    final ok = await showConfirmDialog(
      context: context,
      title: 'Sign Out',
      message: 'Sign out of ${store.userName} on this device?',
      confirmLabel: 'Sign Out',
      destructive: true,
    );
    if (ok && mounted) {
      await store.signOut();
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    return Scaffold(
      backgroundColor: p.background,
      appBar: AppBar(
        titleSpacing: AppSpacing.lg,
        title: Row(
          children: [
            if (store.schoolBranding != null)
              SchoolBrandAvatar(branding: store.schoolBranding, size: AppSizes.avatarSm)
            else
              Avatar(name: store.userName, size: AppSizes.avatarSm),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    store.schoolName.isNotEmpty ? store.schoolName : 'Edunoxis Campus',
                    style: context.text.titleMedium,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  Text(
                    '${store.userName} · ${store.labels.unitTeacher}',
                    style: context.text.bodySmall,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          const ThemeToggleIcon(),
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Sign Out',
            onPressed: _confirmSignOut,
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        bottom: false,
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: AppSpacing.maxContentWidth),
            child: IndexedStack(
              index: _index,
              children: [
                _TeacherHomeTab(onSwitchTab: (i) => setState(() => _index = i)),
                const _TeacherAttendanceTab(),
                const _TeacherHomeworkTab(),
                _TeacherMoreTab(onSignOut: _confirmSignOut),
              ],
            ),
          ),
        ),
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: p.surface,
          border: Border(top: BorderSide(color: p.border, width: AppSizes.borderThin)),
        ),
        child: NavigationBar(
          selectedIndex: _index,
          onDestinationSelected: (i) => setState(() => _index = i),
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home_rounded),
              label: 'Home',
            ),
            NavigationDestination(
              icon: Icon(Icons.fact_check_outlined),
              selectedIcon: Icon(Icons.fact_check_rounded),
              label: 'Attendance',
            ),
            NavigationDestination(
              icon: Icon(Icons.assignment_outlined),
              selectedIcon: Icon(Icons.assignment_rounded),
              label: 'Homework',
            ),
            NavigationDestination(
              icon: Icon(Icons.grid_view_outlined),
              selectedIcon: Icon(Icons.grid_view_rounded),
              label: 'More',
            ),
          ],
        ),
      ),
    );
  }
}

class _TeacherHomeTab extends StatelessWidget {
  final ValueChanged<int> onSwitchTab;

  const _TeacherHomeTab({required this.onSwitchTab});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    return RefreshIndicator(
      onRefresh: store.loadTeacherWorkspace,
      child: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          HeroSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
                  decoration: BoxDecoration(
                    color: p.brand.withAlpha(56),
                    borderRadius: AppRadius.pill,
                    border: Border.all(color: p.heroText.withAlpha(64), width: AppSizes.borderThin),
                  ),
                  child: Text(
                    'Faculty Workspace',
                    style: context.text.labelMedium?.copyWith(color: p.heroText),
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                Text(
                  'Welcome, ${store.userName}',
                  style: context.text.headlineSmall?.copyWith(color: p.heroText),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  '${store.allocations.length} subject${store.allocations.length == 1 ? '' : 's'} assigned · '
                  '${store.classTeacherClasses.length} ${store.labels.unitTeacher.toLowerCase()} section${store.classTeacherClasses.length == 1 ? '' : 's'}',
                  style: context.text.bodySmall?.copyWith(color: p.heroMuted),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          Row(
            children: [
              Expanded(
                child: StatTile(
                  label: store.labels.unitPlural,
                  value: '${store.allTeacherClasses.length}',
                  icon: Icons.groups_outlined,
                  onTap: () => onSwitchTab(1),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: StatTile(
                  label: 'Periods',
                  value: '${store.teacherTimetable.length}',
                  icon: Icons.schedule_outlined,
                  accentColor: p.info,
                  onTap: () => _push(context, const TeacherTimetableScreen()),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: StatTile(
                  label: 'Notices',
                  value: '${store.teacherNotices.length}',
                  icon: Icons.campaign_outlined,
                  accentColor: p.warning,
                  onTap: () => _push(context, const TeacherNoticesScreen()),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xl),
          const SectionHeader(title: 'Quick Actions'),
          const SizedBox(height: AppSpacing.sm),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _TeacherActionCard(
                  icon: Icons.fact_check_outlined,
                  title: 'Mark Attendance',
                  subtitle: 'Daily class register',
                  onTap: () => onSwitchTab(1),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: _TeacherActionCard(
                  icon: Icons.grade_outlined,
                  title: 'Enter Marks',
                  subtitle: 'Exam scorecards',
                  onTap: () => _push(context, const TeacherMarksScreen()),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _TeacherActionCard(
                  icon: Icons.assignment_add,
                  title: 'Assign Homework',
                  subtitle: 'Publish to class',
                  onTap: () => onSwitchTab(2),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: _TeacherActionCard(
                  icon: Icons.menu_book_outlined,
                  title: 'Class Diary',
                  subtitle: 'Notes to parents',
                  onTap: () => _push(context, const TeacherDiaryScreen()),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _TeacherActionCard(
                  icon: Icons.event_available_outlined,
                  title: 'Leaves',
                  subtitle: 'Staff & approvals',
                  onTap: () => _push(context, const TeacherLeaveScreen()),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: _TeacherActionCard(
                  icon: Icons.calendar_view_week_outlined,
                  title: 'Timetable',
                  subtitle: 'Weekly schedule',
                  onTap: () => _push(context, const TeacherTimetableScreen()),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xl),
          const SectionHeader(title: 'Assigned Classes'),
          const SizedBox(height: AppSpacing.sm),
          if (store.allocations.isEmpty)
            const EmptyState(
              icon: Icons.class_outlined,
              title: 'No class allocations yet',
              message: 'Contact school administration to assign subjects or sections.',
            )
          else
            for (final a in store.allocations) ...[
              AppCard(
                onTap: () => _push(context, TeacherMarksScreen(initialAllocation: a)),
                child: Row(
                  children: [
                    SubjectTag(a.subject),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Class ${a.className}', style: context.text.titleSmall),
                          Text(
                            '${a.studentCount} student${a.studentCount == 1 ? '' : 's'}',
                            style: context.text.bodySmall,
                          ),
                        ],
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, size: AppSizes.inlineIcon, color: p.textSecondary),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
          if (store.teacherTimetable.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.lg),
            SectionHeader(
              title: 'Scheduled Periods',
              actionLabel: 'See all',
              onAction: () => _push(context, const TeacherTimetableScreen()),
            ),
            const SizedBox(height: AppSpacing.xs),
            for (final slot in store.teacherTimetable.take(3)) ...[
              AppCard(
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
                      decoration: BoxDecoration(color: p.surfaceAlt, borderRadius: AppRadius.input),
                      child: Text(slot.day, style: context.text.labelMedium),
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(slot.subject, style: context.text.titleSmall),
                          Text('${slot.time} · ${slot.subtitle}', style: context.text.bodySmall),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
          ],
          const SizedBox(height: AppSpacing.lg),
          SectionHeader(
            title: 'Staff Notices',
            actionLabel: store.teacherNotices.isNotEmpty ? 'See all' : null,
            onAction: store.teacherNotices.isNotEmpty
                ? () => _push(context, const TeacherNoticesScreen())
                : null,
          ),
          const SizedBox(height: AppSpacing.xs),
          if (store.teacherNotices.isEmpty)
            const EmptyState(
              icon: Icons.campaign_outlined,
              title: 'No recent notices',
              message: 'Announcements from your institution will appear here.',
            )
          else
            for (final n in store.teacherNotices.take(3)) ...[
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text(n.title, style: context.text.titleSmall)),
                        StatusChip(n.audience, compact: true),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(n.body, style: context.text.bodySmall),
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

class _TeacherActionCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  const _TeacherActionCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return AppCard(
      padding: const EdgeInsets.all(AppSpacing.md),
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: AppSizes.tileIconBox,
            height: AppSizes.tileIconBox,
            decoration: BoxDecoration(color: p.brandSoft, borderRadius: AppRadius.input),
            child: Icon(icon, color: p.brandText, size: AppSizes.inlineIcon),
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(title, style: context.text.titleSmall),
          const SizedBox(height: AppSpacing.xxs),
          Text(subtitle, style: context.text.bodySmall),
        ],
      ),
    );
  }
}

class _TeacherAttendanceTab extends StatefulWidget {
  const _TeacherAttendanceTab();

  @override
  State<_TeacherAttendanceTab> createState() => _TeacherAttendanceTabState();
}

class _TeacherAttendanceTabState extends State<_TeacherAttendanceTab> {
  String? _selectedClassId;
  final Map<String, String> _marks = {};
  bool _dirty = false;
  bool _loading = false;
  bool _saving = false;
  bool _seeded = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_seeded) {
      _seeded = true;
      final classes = ErpScope.of(context).allTeacherClasses;
      if (classes.isNotEmpty) {
        _loadClass(classes.first.id);
      }
    }
  }

  Future<void> _loadClass(String classId) async {
    setState(() {
      _selectedClassId = classId;
      _loading = true;
      _error = null;
      _dirty = false;
    });
    try {
      final store = ErpScope.of(context);
      await store.loadClassRosterAndHistory(classId);
      if (!mounted) return;
      _marks.clear();
      for (final st in store.rosterForClass(classId)) {
        _marks[st.id] = 'P';
      }
    } catch (e) {
      if (mounted) _error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _selectClass(String classId) async {
    if (classId == _selectedClassId) return;
    if (_dirty) {
      final discard = await showConfirmDialog(
        context: context,
        title: 'Discard unmarked attendance?',
        message: 'You have unsaved changes for this class. Switch anyway?',
        confirmLabel: 'Switch Class',
        destructive: true,
      );
      if (!discard || !mounted) return;
    }
    await _loadClass(classId);
  }

  void _setMark(String studentId, String code) {
    setState(() {
      _marks[studentId] = code;
      _dirty = true;
    });
  }

  void _markAllPresent(List<ClassStudent> roster) {
    setState(() {
      for (final st in roster) {
        _marks[st.id] = 'P';
      }
      _dirty = false;
    });
  }

  Future<void> _save(ClassSectionSummary cls, List<ClassStudent> roster) async {
    setState(() => _saving = true);
    try {
      final payload = <String, String>{};
      for (final st in roster) {
        final mark = _marks[st.id] ?? 'P';
        // Backend stores binary PRESENT/ABSENT; Late is recorded as present-on-time fallback.
        payload[st.id] = mark == 'A' ? 'ABSENT' : 'PRESENT';
      }
      await ErpScope.of(context).saveClassAttendance(cls.id, ErpStore.todayIso, payload);
      if (!mounted) return;
      setState(() => _dirty = false);
      showAppSnackBar(context, 'Attendance saved for Class ${cls.name}');
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString().replaceFirst('Exception: ', ''), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;
    final classes = store.allTeacherClasses;

    if (classes.isEmpty) {
      return Padding(
        padding: AppSpacing.screenPadding(context),
        child: const EmptyState(
          icon: Icons.fact_check_outlined,
          title: 'No assigned classes',
          message: 'Ask your school administrator to assign a class to mark attendance.',
        ),
      );
    }

    final activeCls = classes.firstWhere(
      (c) => c.id == _selectedClassId,
      orElse: () => classes.first,
    );
    final roster = store.rosterForClass(activeCls.id);
    final history = store.historyForClass(activeCls.id);

    final presentCount = roster.where((s) => (_marks[s.id] ?? 'P') == 'P').length;
    final absentCount = roster.where((s) => _marks[s.id] == 'A').length;
    final lateCount = roster.where((s) => _marks[s.id] == 'L').length;

    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: () => _loadClass(activeCls.id),
            child: ListView(
              padding: AppSpacing.screenPadding(context),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: AppSpacing.sm,
                        runSpacing: AppSpacing.xs,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Today · ${formatIndianDate(ErpStore.todayIso)}', style: context.text.bodySmall),
                              const SizedBox(height: AppSpacing.xxs),
                              Text('Class ${activeCls.name}', style: context.text.titleLarge),
                            ],
                          ),
                          if (roster.isNotEmpty)
                            TextButton(
                              onPressed: _saving ? null : () => _markAllPresent(roster),
                              child: const Text('Mark all present'),
                            ),
                        ],
                      ),
                      if (classes.length > 1) ...[
                        const SizedBox(height: AppSpacing.md),
                        Wrap(
                          spacing: AppSpacing.sm,
                          runSpacing: AppSpacing.xs,
                          children: [
                            for (final c in classes)
                              ChoiceChip(
                                label: Text('Class ${c.name}'),
                                selected: c.id == activeCls.id,
                                onSelected: (_) => _selectClass(c.id),
                              ),
                          ],
                        ),
                      ],
                      const SizedBox(height: AppSpacing.md),
                      Wrap(
                        spacing: AppSpacing.sm,
                        runSpacing: AppSpacing.xs,
                        children: [
                          StatusChip('$presentCount Present', compact: true),
                          StatusChip('$absentCount Absent', compact: true),
                          if (lateCount > 0) StatusChip('$lateCount Late', compact: true),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                if (_loading)
                  const SkeletonLoader(itemCount: 4)
                else if (_error != null)
                  ErrorState(message: _error!, onRetry: () => _loadClass(activeCls.id))
                else if (roster.isEmpty)
                  const EmptyState(
                    icon: Icons.people_outline_rounded,
                    title: 'No students in this class',
                    message: 'Students enrolled in this section will appear here.',
                  )
                else ...[
                  const SectionHeader(title: 'Student Register'),
                  const SizedBox(height: AppSpacing.xs),
                  for (final st in roster) ...[
                    _AttendanceRosterRow(
                      student: st,
                      mark: _marks[st.id] ?? 'P',
                      onChanged: (code) => _setMark(st.id, code),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                  ],
                ],
                if (history.isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.lg),
                  const SectionHeader(title: 'Recent Attendance History'),
                  const SizedBox(height: AppSpacing.xs),
                  for (final h in history) ...[
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(formatIndianDate(h.date), style: context.text.titleSmall),
                              ),
                              StatusChip('${h.pct}%', compact: true),
                            ],
                          ),
                          const SizedBox(height: AppSpacing.xs),
                          Text(
                            '${h.presentCount} present · ${h.absentCount} absent of ${h.totalCount}',
                            style: context.text.bodySmall,
                          ),
                          if (h.absentNames.isNotEmpty) ...[
                            const SizedBox(height: AppSpacing.xs),
                            Text(
                              'Absent: ${h.absentNames.join(', ')}',
                              style: context.text.bodySmall?.copyWith(color: p.danger),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                  ],
                ],
              ],
            ),
          ),
        ),
        if (roster.isNotEmpty)
          Container(
            width: double.infinity,
            padding: EdgeInsets.symmetric(
              horizontal: AppSpacing.screenHorizontal(context),
              vertical: AppSpacing.md,
            ),
            decoration: BoxDecoration(
              color: p.surface,
              border: Border(top: BorderSide(color: p.border, width: AppSizes.borderThin)),
            ),
            child: PrimaryButton(
              label: 'Save Attendance (${roster.length})',
              loading: _saving,
              icon: Icons.save_outlined,
              onPressed: () => _save(activeCls, roster),
            ),
          ),
      ],
    );
  }
}

class _AttendanceRosterRow extends StatelessWidget {
  final ClassStudent student;
  final String mark;
  final ValueChanged<String> onChanged;

  const _AttendanceRosterRow({
    required this.student,
    required this.mark,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return AppCard(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Row(
        children: [
          Avatar(name: student.name, size: AppSizes.avatarSm),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${student.roll}. ${student.name}', style: context.text.titleSmall),
                Text('Adm ${student.admNo} · ${student.attendancePct}% overall', style: context.text.bodySmall),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              _MarkButton(
                code: 'P',
                selected: mark == 'P',
                fg: p.success,
                bg: p.successBg,
                border: p.successBorder,
                onTap: () => onChanged('P'),
              ),
              const SizedBox(width: AppSpacing.xs),
              _MarkButton(
                code: 'A',
                selected: mark == 'A',
                fg: p.danger,
                bg: p.dangerBg,
                border: p.dangerBorder,
                onTap: () => onChanged('A'),
              ),
              const SizedBox(width: AppSpacing.xs),
              _MarkButton(
                code: 'L',
                selected: mark == 'L',
                fg: p.warning,
                bg: p.warningBg,
                border: p.warningBorder,
                onTap: () => onChanged('L'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _MarkButton extends StatelessWidget {
  final String code;
  final bool selected;
  final Color fg;
  final Color bg;
  final Color border;
  final VoidCallback onTap;

  const _MarkButton({
    required this.code,
    required this.selected,
    required this.fg,
    required this.bg,
    required this.border,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final semanticName = code == 'P' ? 'Present' : (code == 'A' ? 'Absent' : 'Late');
    return Semantics(
      button: true,
      selected: selected,
      label: semanticName,
      child: InkWell(
        onTap: onTap,
        borderRadius: AppRadius.input,
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minWidth: AppSizes.compactButtonHeight,
            minHeight: AppSizes.compactButtonHeight,
          ),
          child: Container(
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
            decoration: BoxDecoration(
              color: selected ? bg : p.surfaceAlt,
              borderRadius: AppRadius.input,
              border: Border.all(
                color: selected ? border : p.border,
                width: selected ? AppSizes.borderFocus : AppSizes.borderThin,
              ),
            ),
            child: Text(
              code,
              style: context.text.labelLarge?.copyWith(color: selected ? fg : p.textSecondary),
            ),
          ),
        ),
      ),
    );
  }
}

/// Dedicated Marks Entry screen accessible from Home quick actions and More tab.
class TeacherMarksScreen extends StatefulWidget {
  final TeacherAllocation? initialAllocation;

  const TeacherMarksScreen({super.key, this.initialAllocation});

  @override
  State<TeacherMarksScreen> createState() => _TeacherMarksScreenState();
}

class _TeacherMarksScreenState extends State<TeacherMarksScreen> {
  static const _exams = ['Unit Test 1', 'Half Yearly', 'Unit Test 2', 'Annual Exam'];

  TeacherAllocation? _allocation;
  String _exam = _exams[1];
  final _maxScoreCtrl = TextEditingController(text: '100');
  final Map<String, TextEditingController> _scoreCtrls = {};
  bool _loading = false;
  bool _saving = false;
  bool _seeded = false;
  String? _error;

  @override
  void dispose() {
    _maxScoreCtrl.dispose();
    for (final c in _scoreCtrls.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_seeded) {
      _seeded = true;
      final allocs = ErpScope.of(context).allocations;
      if (allocs.isNotEmpty) {
        _allocation = widget.initialAllocation ?? allocs.first;
        _loadMarks();
      }
    }
  }

  Future<void> _loadMarks() async {
    final alloc = _allocation;
    if (alloc == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final store = ErpScope.of(context);
      if (store.rosterForClass(alloc.classId).isEmpty) {
        await store.loadClassRosterAndHistory(alloc.classId);
      }
      final existing = await store.loadClassMarks(alloc.classId, exam: _exam, subject: alloc.subject);
      if (!mounted) return;
      final roster = store.rosterForClass(alloc.classId);
      for (final st in roster) {
        final ctrl = _scoreCtrls.putIfAbsent(st.id, TextEditingController.new);
        final val = existing[st.id];
        ctrl.text = val != null ? '$val' : '';
      }
    } catch (e) {
      if (mounted) _error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  int get _maxScore => int.tryParse(_maxScoreCtrl.text.trim()) ?? 100;

  bool get _hasInvalidScore {
    final max = _maxScore;
    if (max <= 0) return true;
    for (final ctrl in _scoreCtrls.values) {
      final text = ctrl.text.trim();
      if (text.isEmpty) continue;
      final val = int.tryParse(text);
      if (val == null || val < 0 || val > max) return true;
    }
    return false;
  }

  Future<void> _save() async {
    final alloc = _allocation;
    if (alloc == null) return;
    final max = _maxScore;
    if (max <= 0 || _hasInvalidScore) {
      showAppSnackBar(context, 'Check all entered scores are between 0 and $max.', isError: true);
      return;
    }
    final roster = ErpScope.of(context).rosterForClass(alloc.classId);
    final scores = <String, int>{};
    for (final st in roster) {
      final text = _scoreCtrls[st.id]?.text.trim() ?? '';
      if (text.isNotEmpty) {
        scores[st.id] = int.parse(text);
      }
    }
    if (scores.isEmpty) {
      showAppSnackBar(context, 'Enter at least one student mark before saving.', isError: true);
      return;
    }
    setState(() => _saving = true);
    try {
      await ErpScope.of(context).saveClassMarks(
        alloc.classId,
        examName: _exam,
        subject: alloc.subject,
        maxScore: max,
        scores: scores,
      );
      if (mounted) {
        showAppSnackBar(context, 'Saved ${scores.length} marks for $_exam (${alloc.subject})');
      }
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString().replaceFirst('Exception: ', ''), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final allocs = store.allocations;
    final roster = _allocation != null ? store.rosterForClass(_allocation!.classId) : const <ClassStudent>[];

    return AppScaffold(
      title: 'Enter Marks',
      subtitle: _allocation != null ? 'Class ${_allocation!.className} · ${_allocation!.subject}' : null,
      body: allocs.isEmpty
          ? Padding(
              padding: AppSpacing.screenPadding(context),
              child: const EmptyState(
                icon: Icons.grade_outlined,
                title: 'No subject allocations',
                message: 'Assign subjects to enter exam marks.',
              ),
            )
          : ListView(
              padding: AppSpacing.screenPadding(context),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      DropdownButtonFormField<TeacherAllocation>(
                        initialValue: _allocation,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Class & Subject'),
                        items: [
                          for (final a in allocs)
                            DropdownMenuItem(value: a, child: Text('Class ${a.className} — ${a.subject}', overflow: TextOverflow.ellipsis)),
                        ],
                        onChanged: (val) {
                          if (val == null) return;
                          setState(() => _allocation = val);
                          _loadMarks();
                        },
                      ),
                      const SizedBox(height: AppSpacing.md),
                      Row(
                        children: [
                          Expanded(
                            flex: 2,
                            child: DropdownButtonFormField<String>(
                              initialValue: _exam,
                              isExpanded: true,
                              decoration: const InputDecoration(labelText: 'Exam Term'),
                              items: [for (final e in _exams) DropdownMenuItem(value: e, child: Text(e, overflow: TextOverflow.ellipsis))],
                              onChanged: (val) {
                                if (val == null) return;
                                setState(() => _exam = val);
                                _loadMarks();
                              },
                            ),
                          ),
                          const SizedBox(width: AppSpacing.sm),
                          Expanded(
                            child: AppTextField(
                              controller: _maxScoreCtrl,
                              label: 'Max Marks',
                              keyboardType: TextInputType.number,
                              onChanged: (_) => setState(() {}),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                if (_loading)
                  const SkeletonLoader(itemCount: 4)
                else if (_error != null)
                  ErrorState(message: _error!, onRetry: _loadMarks)
                else if (roster.isEmpty)
                  const EmptyState(
                    icon: Icons.people_outline_rounded,
                    title: 'No students found',
                    message: 'No enrolled students returned for this section.',
                  )
                else ...[
                  SectionHeader(title: 'Student Scores (Out of $_maxScore)'),
                  const SizedBox(height: AppSpacing.xs),
                  for (final st in roster) ...[
                    _ScoreEntryRow(
                      student: st,
                      controller: _scoreCtrls.putIfAbsent(st.id, TextEditingController.new),
                      maxScore: _maxScore,
                      onChanged: () => setState(() {}),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                  ],
                ],
              ],
            ),
      bottomBar: roster.isEmpty
          ? null
          : PrimaryButton(
              label: 'Save Marks',
              loading: _saving,
              icon: Icons.save_outlined,
              onPressed: _hasInvalidScore ? null : _save,
            ),
    );
  }
}

class _ScoreEntryRow extends StatelessWidget {
  final ClassStudent student;
  final TextEditingController controller;
  final int maxScore;
  final VoidCallback onChanged;

  const _ScoreEntryRow({
    required this.student,
    required this.controller,
    required this.maxScore,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    final text = controller.text.trim();
    final parsed = int.tryParse(text);
    final invalid = text.isNotEmpty && (parsed == null || parsed < 0 || parsed > maxScore);

    return AppCard(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Row(
        children: [
          Avatar(name: student.name, size: AppSizes.avatarSm),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${student.roll}. ${student.name}', style: context.text.titleSmall),
                Text('Adm ${student.admNo}', style: context.text.bodySmall),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          SizedBox(
            width: AppSizes.progressRingLg + AppSpacing.md,
            child: AppTextField(
              controller: controller,
              label: 'Score',
              hint: '0-$maxScore',
              errorText: invalid ? '0-$maxScore' : null,
              keyboardType: TextInputType.number,
              onChanged: (_) => onChanged(),
            ),
          ),
        ],
      ),
    );
  }
}

class _TeacherHomeworkTab extends StatefulWidget {
  const _TeacherHomeworkTab();

  @override
  State<_TeacherHomeworkTab> createState() => _TeacherHomeworkTabState();
}

class _TeacherHomeworkTabState extends State<_TeacherHomeworkTab> {
  final _titleCtrl = TextEditingController();
  TeacherAllocation? _selectedAllocation;
  DateTime _dueDate = DateTime.now().add(const Duration(days: 2));
  bool _loading = false;
  bool _publishing = false;
  bool _seeded = false;
  String? _error;

  @override
  void dispose() {
    _titleCtrl.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_seeded) {
      _seeded = true;
      final allocs = ErpScope.of(context).allocations;
      if (allocs.isNotEmpty) _selectedAllocation = allocs.first;
      _loadHomework();
    }
  }

  String get _dueIso {
    final m = _dueDate.month.toString().padLeft(2, '0');
    final d = _dueDate.day.toString().padLeft(2, '0');
    return '${_dueDate.year}-$m-$d';
  }

  Future<void> _loadHomework() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadTeacherHomework();
    } catch (e) {
      if (mounted) _error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _dueDate,
      firstDate: DateTime.now().subtract(const Duration(days: 1)),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null && mounted) {
      setState(() => _dueDate = picked);
    }
  }

  Future<void> _publish() async {
    final alloc = _selectedAllocation ??
        (ErpScope.of(context).allocations.isNotEmpty ? ErpScope.of(context).allocations.first : null);
    final title = _titleCtrl.text.trim();
    if (alloc == null) {
      showAppSnackBar(context, 'No class allocation assigned to publish homework.', isError: true);
      return;
    }
    if (title.isEmpty) {
      showAppSnackBar(context, 'Enter a homework title first.', isError: true);
      return;
    }
    setState(() => _publishing = true);
    try {
      await ErpScope.of(context).createTeacherHomework(
        classId: alloc.classId,
        subject: alloc.subject,
        title: title,
        dueDate: _dueIso,
      );
      _titleCtrl.clear();
      if (mounted) showAppSnackBar(context, 'Homework published to Class ${alloc.className}');
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString().replaceFirst('Exception: ', ''), isError: true);
    } finally {
      if (mounted) setState(() => _publishing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;
    final allocs = store.allocations;

    return RefreshIndicator(
      onRefresh: _loadHomework,
      child: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Assign New Homework', style: context.text.titleLarge),
                const SizedBox(height: AppSpacing.md),
                if (allocs.isNotEmpty) ...[
                  DropdownButtonFormField<TeacherAllocation>(
                    initialValue: _selectedAllocation ?? allocs.first,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Class & Subject'),
                    items: [
                      for (final a in allocs)
                        DropdownMenuItem(value: a, child: Text('Class ${a.className} — ${a.subject}', overflow: TextOverflow.ellipsis)),
                    ],
                    onChanged: (val) => setState(() => _selectedAllocation = val),
                  ),
                  const SizedBox(height: AppSpacing.md),
                ],
                AppTextField(
                  controller: _titleCtrl,
                  label: 'Homework Title',
                  hint: 'e.g. Chapter 4 Practice Sheet',
                  prefixIcon: Icons.assignment_outlined,
                ),
                const SizedBox(height: AppSpacing.md),
                InkWell(
                  onTap: _pickDate,
                  borderRadius: AppRadius.input,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
                    decoration: BoxDecoration(
                      color: p.surfaceAlt,
                      borderRadius: AppRadius.input,
                      border: Border.all(color: p.border, width: AppSizes.borderThin),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.event_outlined, size: AppSizes.inlineIcon, color: p.brandText),
                        const SizedBox(width: AppSpacing.md),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Due Date', style: context.text.bodySmall),
                              Text(formatIndianDate(_dueIso), style: context.text.titleSmall),
                            ],
                          ),
                        ),
                        Text('Change', style: context.text.labelLarge?.copyWith(color: p.brandText)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                PrimaryButton(
                  label: 'Publish Homework',
                  loading: _publishing,
                  icon: Icons.send_outlined,
                  onPressed: _publish,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.xl),
          const SectionHeader(title: 'Published Assignments'),
          const SizedBox(height: AppSpacing.xs),
          if (_loading && store.teacherHomework.isEmpty)
            const SkeletonLoader(itemCount: 3)
          else if (_error != null && store.teacherHomework.isEmpty)
            ErrorState(message: _error!, onRetry: _loadHomework)
          else if (store.teacherHomework.isEmpty)
            const EmptyState(
              icon: Icons.assignment_outlined,
              title: 'No assignments published yet',
              message: 'Published class homework will show here with submission counts.',
            )
          else
            for (final hw in store.teacherHomework) ...[
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        SubjectTag(hw.subject),
                        const SizedBox(width: AppSpacing.sm),
                        if (hw.className.isNotEmpty)
                          Expanded(child: Text('Class ${hw.className}', style: context.text.bodySmall))
                        else
                          const Spacer(),
                        StatusChip('${hw.submissionCount} submitted', compact: true),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    Text(hw.title, style: context.text.titleSmall),
                    const SizedBox(height: AppSpacing.xs),
                    Text('Due ${formatIndianDate(hw.dueDate)}', style: context.text.bodySmall),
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

class _TeacherMoreTab extends StatelessWidget {
  final VoidCallback onSignOut;

  const _TeacherMoreTab({required this.onSignOut});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);

    return ListView(
      padding: AppSpacing.screenPadding(context),
      children: [
        AppCard(
          child: Row(
            children: [
              if (store.schoolBranding != null)
                SchoolBrandAvatar(branding: store.schoolBranding, size: AppSizes.avatarMd)
              else
                Avatar(name: store.userName, size: AppSizes.avatarMd),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(store.userName, style: context.text.titleMedium),
                    Text(
                      store.schoolName.isNotEmpty ? store.schoolName : 'Faculty Account',
                      style: context.text.bodySmall,
                    ),
                    if (store.schoolBranding?.tagline?.isNotEmpty == true)
                      Text(
                        store.schoolBranding!.tagline!,
                        style: context.text.labelSmall,
                      ),
                  ],
                ),
              ),
              StatusChip(store.labels.unitTeacher, compact: true),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.xl),
        const SectionHeader(title: 'Teaching & Administration'),
        const SizedBox(height: AppSpacing.xs),
        AppListTile(
          icon: Icons.grade_outlined,
          title: 'Enter Exam Marks',
          subtitle: 'Record marks for assigned classes',
          onTap: () => _push(context, const TeacherMarksScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.calendar_view_week_outlined,
          title: 'My Timetable',
          subtitle: 'View weekly teaching periods',
          onTap: () => _push(context, const TeacherTimetableScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.menu_book_outlined,
          title: 'Class Diary',
          subtitle: 'Broadcast class notes & circulars',
          onTap: () => _push(context, const TeacherDiaryScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.event_available_outlined,
          title: 'Leave & Approvals',
          subtitle: 'Apply for leave & review student requests',
          onTap: () => _push(context, const TeacherLeaveScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.campaign_outlined,
          title: 'Staff Notices',
          subtitle: 'Campus announcements',
          onTap: () => _push(context, const TeacherNoticesScreen()),
        ),
        const SizedBox(height: AppSpacing.xl),
        const SectionHeader(title: 'Appearance'),
        const SizedBox(height: AppSpacing.xs),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Theme Mode', style: context.text.titleSmall),
              const SizedBox(height: AppSpacing.xs),
              Text('Match your device or lock light/dark appearance.', style: context.text.bodySmall),
              const SizedBox(height: AppSpacing.md),
              Wrap(
                spacing: AppSpacing.sm,
                runSpacing: AppSpacing.xs,
                children: [
                  ChoiceChip(
                    avatar: const Icon(Icons.brightness_auto_outlined, size: AppSizes.chipIcon),
                    label: const Text('System'),
                    selected: store.themeMode == ThemeMode.system,
                    onSelected: (_) => store.setThemeMode(ThemeMode.system),
                  ),
                  ChoiceChip(
                    avatar: const Icon(Icons.light_mode_outlined, size: AppSizes.chipIcon),
                    label: const Text('Light'),
                    selected: store.themeMode == ThemeMode.light,
                    onSelected: (_) => store.setThemeMode(ThemeMode.light),
                  ),
                  ChoiceChip(
                    avatar: const Icon(Icons.dark_mode_outlined, size: AppSizes.chipIcon),
                    label: const Text('Dark'),
                    selected: store.themeMode == ThemeMode.dark,
                    onSelected: (_) => store.setThemeMode(ThemeMode.dark),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.xl),
        SecondaryButton(
          label: 'Sign Out',
          icon: Icons.logout_rounded,
          onPressed: onSignOut,
        ),
        const SizedBox(height: AppSpacing.sm),
        const PoweredByEdunoxis(),
      ],
    );
  }
}

/// Teacher weekly schedule screen.
class TeacherTimetableScreen extends StatefulWidget {
  const TeacherTimetableScreen({super.key});

  @override
  State<TeacherTimetableScreen> createState() => _TeacherTimetableScreenState();
}

class _TeacherTimetableScreenState extends State<TeacherTimetableScreen> {
  static const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  String _selectedDay = _days.first;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final slots = ErpScope.of(context).teacherTimetable;
    if (slots.isNotEmpty && !slots.any((s) => s.day.toLowerCase().startsWith(_selectedDay.toLowerCase()))) {
      _selectedDay = slots.first.day;
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;
    final allSlots = store.teacherTimetable;
    final dayOptions = <String>{...allSlots.map((s) => s.day), ..._days}.toList();
    final daySlots = allSlots
        .where((s) => s.day.toLowerCase().startsWith(_selectedDay.toLowerCase()))
        .toList();

    return AppScaffold(
      title: 'My Timetable',
      body: allSlots.isEmpty
          ? Padding(
              padding: AppSpacing.screenPadding(context),
              child: const EmptyState(
                icon: Icons.calendar_view_week_outlined,
                title: 'Timetable not published',
                message: 'Your teaching timetable will appear once published by the school.',
              ),
            )
          : ListView(
              padding: AppSpacing.screenPadding(context),
              children: [
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      for (final d in dayOptions.take(6)) ...[
                        ChoiceChip(
                          label: Text(d),
                          selected: d == _selectedDay,
                          onSelected: (_) => setState(() => _selectedDay = d),
                        ),
                        const SizedBox(width: AppSpacing.sm),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                if (daySlots.isEmpty)
                  EmptyState(
                    icon: Icons.event_busy_outlined,
                    title: 'No periods on $_selectedDay',
                    message: 'Select another day to review your classes.',
                  )
                else
                  for (final slot in daySlots) ...[
                    AppCard(
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
                            decoration: BoxDecoration(color: p.brandSoft, borderRadius: AppRadius.input),
                            child: Text(
                              slot.time,
                              style: context.text.labelLarge?.copyWith(color: p.brandText),
                            ),
                          ),
                          const SizedBox(width: AppSpacing.md),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                SubjectTag(slot.subject),
                                const SizedBox(height: AppSpacing.xs),
                                Text(slot.subtitle, style: context.text.bodySmall),
                              ],
                            ),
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

/// Teacher class diary screen to post notes and browse sent entries.
class TeacherDiaryScreen extends StatefulWidget {
  const TeacherDiaryScreen({super.key});

  @override
  State<TeacherDiaryScreen> createState() => _TeacherDiaryScreenState();
}

class _TeacherDiaryScreenState extends State<TeacherDiaryScreen> {
  final _toCtrl = TextEditingController(text: 'All Parents');
  final _noteCtrl = TextEditingController();
  TeacherAllocation? _allocation;
  bool _loading = false;
  bool _posting = false;
  bool _seeded = false;
  String? _error;

  @override
  void dispose() {
    _toCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_seeded) {
      _seeded = true;
      final allocs = ErpScope.of(context).allocations;
      if (allocs.isNotEmpty) _allocation = allocs.first;
      _loadDiary();
    }
  }

  Future<void> _loadDiary() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadTeacherDiary();
    } catch (e) {
      if (mounted) _error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _post() async {
    final alloc = _allocation;
    final text = _noteCtrl.text.trim();
    if (alloc == null) {
      showAppSnackBar(context, 'Select a class allocation first.', isError: true);
      return;
    }
    if (text.isEmpty) {
      showAppSnackBar(context, 'Enter a diary note first.', isError: true);
      return;
    }
    setState(() => _posting = true);
    try {
      await ErpScope.of(context).postTeacherDiary(
        classId: alloc.classId,
        subject: alloc.subject,
        toLabel: _toCtrl.text.trim().isEmpty ? 'All Parents' : _toCtrl.text.trim(),
        text: text,
      );
      _noteCtrl.clear();
      if (mounted) showAppSnackBar(context, 'Diary note posted to Class ${alloc.className}');
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString().replaceFirst('Exception: ', ''), isError: true);
    } finally {
      if (mounted) setState(() => _posting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final allocs = store.allocations;

    return AppScaffold(
      title: 'Class Diary',
      body: RefreshIndicator(
        onRefresh: _loadDiary,
        child: ListView(
          padding: AppSpacing.screenPadding(context),
          children: [
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Send Diary Note', style: context.text.titleLarge),
                  const SizedBox(height: AppSpacing.md),
                  if (allocs.isNotEmpty) ...[
                    DropdownButtonFormField<TeacherAllocation>(
                      initialValue: _allocation ?? allocs.first,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Class & Subject'),
                      items: [
                        for (final a in allocs)
                          DropdownMenuItem(value: a, child: Text('Class ${a.className} — ${a.subject}', overflow: TextOverflow.ellipsis)),
                      ],
                      onChanged: (val) => setState(() => _allocation = val),
                    ),
                    const SizedBox(height: AppSpacing.md),
                  ],
                  AppTextField(
                    controller: _toCtrl,
                    label: 'Recipient',
                    hint: 'All Parents',
                    prefixIcon: Icons.group_outlined,
                  ),
                  const SizedBox(height: AppSpacing.md),
                  AppTextField(
                    controller: _noteCtrl,
                    label: 'Diary Message',
                    hint: 'Share class instructions or reminders...',
                    maxLines: 3,
                  ),
                  const SizedBox(height: AppSpacing.lg),
                  PrimaryButton(
                    label: 'Post Diary Note',
                    loading: _posting,
                    icon: Icons.send_outlined,
                    onPressed: _post,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.xl),
            const SectionHeader(title: 'Recent Diary Entries'),
            const SizedBox(height: AppSpacing.xs),
            if (_loading && store.teacherDiary.isEmpty)
              const SkeletonLoader(itemCount: 3)
            else if (_error != null && store.teacherDiary.isEmpty)
              ErrorState(message: _error!, onRetry: _loadDiary)
            else if (store.teacherDiary.isEmpty)
              const EmptyState(
                icon: Icons.menu_book_outlined,
                title: 'No diary entries yet',
                message: 'Notes shared with parents and students will show here.',
              )
            else
              for (final d in store.teacherDiary) ...[
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          SubjectTag(d.subject),
                          const SizedBox(width: AppSpacing.sm),
                          Expanded(child: Text(d.toLabel, style: context.text.bodySmall)),
                          if (d.className.isNotEmpty) StatusChip(d.className, compact: true),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Text(d.text, style: context.text.bodyMedium),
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

/// Teacher leave application & class-teacher student leave approval console.
class TeacherLeaveScreen extends StatefulWidget {
  const TeacherLeaveScreen({super.key});

  @override
  State<TeacherLeaveScreen> createState() => _TeacherLeaveScreenState();
}

class _TeacherLeaveScreenState extends State<TeacherLeaveScreen> {
  static const _leaveTypes = ['Casual Leave', 'Medical Leave', 'Earned Leave'];

  int _segment = 0;
  String _leaveType = _leaveTypes.first;
  DateTimeRange _range = DateTimeRange(
    start: DateTime.now().add(const Duration(days: 1)),
    end: DateTime.now().add(const Duration(days: 2)),
  );
  final _reasonCtrl = TextEditingController();
  bool _loading = false;
  bool _submitting = false;
  bool _seeded = false;
  String? _decidingId;
  String? _error;

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_seeded) {
      _seeded = true;
      _loadLeaves();
    }
  }

  String _iso(DateTime dt) {
    final m = dt.month.toString().padLeft(2, '0');
    final d = dt.day.toString().padLeft(2, '0');
    return '${dt.year}-$m-$d';
  }

  Future<void> _loadLeaves() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ErpScope.of(context).loadTeacherLeaves();
    } catch (e) {
      if (mounted) _error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _pickRange() async {
    final picked = await showDateRangePicker(
      context: context,
      initialDateRange: _range,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null && mounted) {
      setState(() => _range = picked);
    }
  }

  Future<void> _apply() async {
    setState(() => _submitting = true);
    try {
      await ErpScope.of(context).applyStaffLeave(
        leaveType: _leaveType,
        fromDate: _iso(_range.start),
        toDate: _iso(_range.end),
        reason: _reasonCtrl.text.trim().isEmpty ? null : _reasonCtrl.text.trim(),
      );
      _reasonCtrl.clear();
      if (mounted) {
        setState(() => _segment = 1);
        showAppSnackBar(context, 'Staff leave request submitted');
      }
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString().replaceFirst('Exception: ', ''), isError: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _decide(String id, String status) async {
    setState(() => _decidingId = id);
    try {
      await ErpScope.of(context).decideStudentLeave(id, status);
      if (mounted) showAppSnackBar(context, 'Leave request ${status.toLowerCase()}');
    } catch (e) {
      if (mounted) showAppSnackBar(context, e.toString().replaceFirst('Exception: ', ''), isError: true);
    } finally {
      if (mounted) setState(() => _decidingId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    return AppScaffold(
      title: 'Leave & Approvals',
      body: RefreshIndicator(
        onRefresh: _loadLeaves,
        child: ListView(
          padding: AppSpacing.screenPadding(context),
          children: [
            SegmentedButton<int>(
              segments: [
                const ButtonSegment(value: 0, label: Text('Apply')),
                ButtonSegment(value: 1, label: Text('My (${store.myLeaves.length})')),
                ButtonSegment(value: 2, label: Text('Students (${store.studentLeaves.length})')),
              ],
              selected: {_segment},
              onSelectionChanged: (s) => setState(() => _segment = s.first),
            ),
            const SizedBox(height: AppSpacing.lg),
            if (_segment == 0)
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Request Staff Leave', style: context.text.titleLarge),
                    const SizedBox(height: AppSpacing.md),
                    Wrap(
                      spacing: AppSpacing.sm,
                      runSpacing: AppSpacing.xs,
                      children: [
                        for (final t in _leaveTypes)
                          ChoiceChip(
                            label: Text(t),
                            selected: _leaveType == t,
                            onSelected: (_) => setState(() => _leaveType = t),
                          ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.md),
                    InkWell(
                      onTap: _pickRange,
                      borderRadius: AppRadius.input,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
                        decoration: BoxDecoration(
                          color: p.surfaceAlt,
                          borderRadius: AppRadius.input,
                          border: Border.all(color: p.border, width: AppSizes.borderThin),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.date_range_outlined, size: AppSizes.inlineIcon, color: p.brandText),
                            const SizedBox(width: AppSpacing.md),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('Leave Dates', style: context.text.bodySmall),
                                  Text(
                                    '${formatIndianDate(_iso(_range.start))} → ${formatIndianDate(_iso(_range.end))}',
                                    style: context.text.titleSmall,
                                  ),
                                ],
                              ),
                            ),
                            Text('Edit', style: context.text.labelLarge?.copyWith(color: p.brandText)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AppTextField(
                      controller: _reasonCtrl,
                      label: 'Reason (Optional)',
                      hint: 'Add context for administration...',
                      maxLines: 3,
                    ),
                    const SizedBox(height: AppSpacing.lg),
                    PrimaryButton(
                      label: 'Submit Leave Request',
                      loading: _submitting,
                      onPressed: _apply,
                    ),
                  ],
                ),
              )
            else if (_loading && store.myLeaves.isEmpty && store.studentLeaves.isEmpty)
              const SkeletonLoader(itemCount: 3)
            else if (_error != null)
              ErrorState(message: _error!, onRetry: _loadLeaves)
            else if (_segment == 1) ...[
              if (store.myLeaves.isEmpty)
                const EmptyState(
                  icon: Icons.event_available_outlined,
                  title: 'No staff leave applications',
                  message: 'Submitted leave requests will appear here.',
                )
              else
                for (final l in store.myLeaves) ...[
                  _LeaveCard(leave: l),
                  const SizedBox(height: AppSpacing.sm),
                ],
            ] else ...[
              if (store.studentLeaves.isEmpty)
                const EmptyState(
                  icon: Icons.how_to_reg_outlined,
                  title: 'No student leave requests',
                  message: 'Requests from your class-teacher section appear here.',
                )
              else
                for (final l in store.studentLeaves) ...[
                  _LeaveCard(
                    leave: l,
                    busy: _decidingId == l.id,
                    onApprove: l.status.toUpperCase() == 'PENDING' ? () => _decide(l.id, 'APPROVED') : null,
                    onReject: l.status.toUpperCase() == 'PENDING' ? () => _decide(l.id, 'REJECTED') : null,
                  ),
                  const SizedBox(height: AppSpacing.sm),
                ],
            ],
          ],
        ),
      ),
    );
  }
}

class _LeaveCard extends StatelessWidget {
  final LeaveRequest leave;
  final bool busy;
  final VoidCallback? onApprove;
  final VoidCallback? onReject;

  const _LeaveCard({
    required this.leave,
    this.busy = false,
    this.onApprove,
    this.onReject,
  });

  @override
  Widget build(BuildContext context) {
    final title = leave.studentName.isNotEmpty
        ? '${leave.studentName}${leave.className.isNotEmpty ? ' · Class ${leave.className}' : ''}'
        : leave.leaveType;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(title, style: context.text.titleSmall)),
              StatusChip(leave.status, compact: true),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            '${formatIndianDate(leave.fromDate)} → ${formatIndianDate(leave.toDate)}',
            style: context.text.bodySmall,
          ),
          if (leave.reason.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(leave.reason, style: context.text.bodyMedium),
          ],
          if (onApprove != null && onReject != null) ...[
            const SizedBox(height: AppSpacing.md),
            Row(
              children: [
                Expanded(
                  child: SecondaryButton(
                    label: 'Reject',
                    onPressed: busy ? null : onReject,
                  ),
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: PrimaryButton(
                    label: 'Approve',
                    loading: busy,
                    onPressed: onApprove,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Full staff notices archive screen.
class TeacherNoticesScreen extends StatelessWidget {
  const TeacherNoticesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return AppScaffold(
      title: 'Staff Notices',
      body: RefreshIndicator(
        onRefresh: store.loadTeacherWorkspace,
        child: store.teacherNotices.isEmpty
            ? ListView(
                padding: AppSpacing.screenPadding(context),
                children: const [
                  EmptyState(
                    icon: Icons.campaign_outlined,
                    title: 'No staff notices',
                    message: 'Announcements published for faculty will appear here.',
                  ),
                ],
              )
            : ListView.separated(
                padding: AppSpacing.screenPadding(context),
                itemCount: store.teacherNotices.length,
                separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
                itemBuilder: (context, i) {
                  final n = store.teacherNotices[i];
                  return AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(child: Text(n.title, style: context.text.titleSmall)),
                            StatusChip(n.audience, compact: true),
                          ],
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Text(n.body, style: context.text.bodyMedium),
                      ],
                    ),
                  );
                },
              ),
      ),
    );
  }
}

void _push(BuildContext context, Widget screen) {
  Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
}
