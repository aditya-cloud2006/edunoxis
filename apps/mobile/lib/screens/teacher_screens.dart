import 'package:flutter/material.dart';
import '../data/seed_data.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';

class TeacherShellScreen extends StatefulWidget {
  const TeacherShellScreen({super.key});

  @override
  State<TeacherShellScreen> createState() => _TeacherShellScreenState();
}

class _TeacherShellScreenState extends State<TeacherShellScreen> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final c = ErpColors.of(context);

    final pages = [
      TeacherHomeTab(onSwitchTab: (i) => setState(() => _tab = i)),
      const TeacherClassesTab(),
      const TeacherAttendanceTab(),
      const TeacherHomeworkTab(),
      const TeacherMoreTab(),
    ];

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 14,
        title: Row(
          children: [
            CircleAvatar(
              radius: 17,
              backgroundColor: c.red,
              child: Text(
                t.name[0],
                style: TextStyle(color: c.onRed, fontWeight: FontWeight.w700, fontSize: 13),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(t.name, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                  Text('${t.subject} Faculty', style: TextStyle(fontSize: 11, color: c.muted)),
                ],
              ),
            ),
          ],
        ),
        actions: [
          const ThemeToggleIcon(),
          IconButton(
            tooltip: 'Sign Out',
            icon: const Icon(Icons.logout),
            onPressed: store.signOut,
          ),
        ],
      ),
      body: pages[_tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.class_outlined), selectedIcon: Icon(Icons.class_), label: 'Classes'),
          NavigationDestination(icon: Icon(Icons.fact_check_outlined), selectedIcon: Icon(Icons.fact_check), label: 'Attendance'),
          NavigationDestination(icon: Icon(Icons.edit_note), label: 'Homework'),
          NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view), label: 'More'),
        ],
      ),
    );
  }
}

class TeacherHomeTab extends StatelessWidget {
  final ValueChanged<int> onSwitchTab;

  const TeacherHomeTab({super.key, required this.onSwitchTab});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final c = ErpColors.of(context);
    final totalStudents = t.assignedClasses.fold<int>(0, (sum, cls) => sum + store.rosterFor(cls).length);
    final pendingLeaves = store.classTeacherStudentLeaves.where((l) => l.status == 'Pending').length;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        HeroBanner(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Welcome, ${t.name}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text(
                '${t.subject} Faculty${t.classTeacherOf.isNotEmpty ? ' · Class Teacher of ${t.classTeacherOf.join(', ')}' : ''}',
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: AppCard(
                onTap: () => onSwitchTab(1),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Assigned Classes', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 4),
                    Text('${t.assignedClasses.length}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: AppCard(
                onTap: () => onSwitchTab(1),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Total Students', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 4),
                    Text('$totalStudents', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: AppCard(
                onTap: () => onSwitchTab(2),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Quick Action', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 4),
                    const Text('Mark Attendance →', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: AppCard(
                onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const TeacherLeaveScreen())),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Pending Leaves', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 4),
                    Text('$pendingLeaves', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: c.red)),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('My Assigned Sections', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              for (final cls in t.assignedClasses) ...[
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(cls, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${t.subject} · ${store.rosterFor(cls).length} students', style: TextStyle(color: c.muted, fontSize: 12)),
                  trailing: t.classTeacherOf.contains(cls) ? const StatusBadge('Approved') : null,
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => TeacherClassRosterScreen(cls: cls))),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class TeacherClassesTab extends StatelessWidget {
  const TeacherClassesTab({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final c = ErpColors.of(context);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('My Classes', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        for (final cls in t.assignedClasses) ...[
          AppCard(
            onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => TeacherClassRosterScreen(cls: cls))),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(cls, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      Text(
                        '${t.subject} · ${store.rosterFor(cls).length} students${t.classTeacherOf.contains(cls) ? ' · Class Teacher' : ''}',
                        style: TextStyle(color: c.muted, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right),
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

class TeacherClassRosterScreen extends StatelessWidget {
  final String cls;

  const TeacherClassRosterScreen({super.key, required this.cls});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final roster = store.rosterFor(cls);
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: Text('$cls · Students')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppCard(
            child: Column(
              children: [
                for (var i = 0; i < roster.length; i++) ...[
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor: c.panel2,
                      child: Text('${roster[i].roll}', style: TextStyle(color: c.text, fontWeight: FontWeight.w700)),
                    ),
                    title: Text(roster[i].name, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${roster[i].guardian} · ${roster[i].phone}', style: TextStyle(color: c.muted, fontSize: 12)),
                    trailing: Text('${roster[i].attendance}%', style: const TextStyle(fontWeight: FontWeight.w700)),
                  ),
                  if (i < roster.length - 1) const Divider(),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class TeacherAttendanceTab extends StatefulWidget {
  const TeacherAttendanceTab({super.key});

  @override
  State<TeacherAttendanceTab> createState() => _TeacherAttendanceTabState();
}

class _TeacherAttendanceTabState extends State<TeacherAttendanceTab> {
  String? _cls;
  String _selectedDateIso = ErpStore.todayIso;
  final Map<int, String> _draft = {};

  Future<void> _pickDate(BuildContext context) async {
    final now = DateTime.now();
    final initial = DateTime.tryParse(_selectedDateIso) ?? now;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial.isAfter(now) ? now : initial,
      firstDate: now.subtract(const Duration(days: 120)),
      lastDate: now,
    );
    if (picked != null && mounted) {
      setState(() {
        _selectedDateIso = ErpStore.formatDateIso(picked);
        _draft.clear();
      });
    }
  }

  void _showHistoryDetail(
    BuildContext context,
    AttendanceDaySummary day,
    List<ClassStudent> roster,
    ErpColors c,
  ) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(day.dateLabel, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                        Text(
                          '${day.presentCount}/${day.totalCount} Present (${day.pct}%) · ${day.absentCount} Absent',
                          style: TextStyle(color: c.muted, fontSize: 12.5),
                        ),
                      ],
                    ),
                  ),
                  FilledButton.tonal(
                    onPressed: () {
                      Navigator.pop(ctx);
                      setState(() {
                        _selectedDateIso = day.dateIso;
                        _draft.clear();
                      });
                    },
                    child: const Text('Load Date'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Flexible(
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: roster.length,
                  separatorBuilder: (_, _) => const Divider(),
                  itemBuilder: (_, idx) {
                    final s = roster[idx];
                    final status = day.marks[s.id] ?? 'Present';
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text('Roll ${s.roll} · ${s.name}', style: const TextStyle(fontWeight: FontWeight.w600)),
                          ),
                          StatusBadge(status),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final c = ErpColors.of(context);
    final cls = _cls ?? t.assignedClasses.first;
    final roster = store.rosterFor(cls);
    final saved = store.attendanceFor(cls, _selectedDateIso);
    final isMarked = store.hasSavedAttendance(cls, _selectedDateIso);
    final todayIso = ErpStore.todayIso;
    final yesterdayIso = ErpStore.formatDateIso(DateTime.now().subtract(const Duration(days: 1)));
    final isToday = _selectedDateIso == todayIso;
    final dateLabel = ErpStore.formatDateLabel(_selectedDateIso);

    String statusOf(int id) => _draft[id] ?? saved[id] ?? 'Present';

    final presentCount = roster.where((s) => statusOf(s.id) == 'Present').length;
    final absentCount = roster.length - presentCount;
    final history = store.attendanceHistoryFor(cls);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            const Expanded(child: Text('Mark Attendance', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700))),
            DropdownButton<String>(
              value: cls,
              items: t.assignedClasses.map((x) => DropdownMenuItem(value: x, child: Text(x))).toList(),
              onChanged: (v) => setState(() {
                _cls = v;
                _draft.clear();
              }),
            ),
          ],
        ),
        const SizedBox(height: 8),
        AppCard(
          onTap: () => _pickDate(context),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.calendar_today_outlined, size: 18, color: c.red),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Taking Attendance For: $dateLabel${isToday ? ' (Today)' : ''}',
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Class $cls · $presentCount Present · $absentCount Absent',
                          style: TextStyle(color: c.muted, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                  StatusBadge(isMarked ? 'Submitted' : 'Pending'),
                ],
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    ChoiceChip(
                      label: Text('Today (${ErpStore.formatDateLabel(todayIso)})'),
                      selected: _selectedDateIso == todayIso,
                      selectedColor: c.red,
                      labelStyle: TextStyle(
                        color: _selectedDateIso == todayIso ? c.onRed : c.text,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                      onSelected: (_) => setState(() {
                        _selectedDateIso = todayIso;
                        _draft.clear();
                      }),
                    ),
                    const SizedBox(width: 8),
                    ChoiceChip(
                      label: const Text('Yesterday'),
                      selected: _selectedDateIso == yesterdayIso,
                      selectedColor: c.red,
                      labelStyle: TextStyle(
                        color: _selectedDateIso == yesterdayIso ? c.onRed : c.text,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                      onSelected: (_) => setState(() {
                        _selectedDateIso = yesterdayIso;
                        _draft.clear();
                      }),
                    ),
                    const SizedBox(width: 8),
                    ActionChip(
                      avatar: Icon(Icons.edit_calendar_outlined, size: 16, color: c.red),
                      label: const Text('Pick Date'),
                      onPressed: () => _pickDate(context),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        AppCard(
          child: Column(
            children: [
              for (var i = 0; i < roster.length; i++) ...[
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Roll ${roster[i].roll} · ${roster[i].name}', style: const TextStyle(fontWeight: FontWeight.w600)),
                            Text(statusOf(roster[i].id), style: TextStyle(color: statusOf(roster[i].id) == 'Absent' ? c.red : c.muted, fontSize: 12)),
                          ],
                        ),
                      ),
                      ChoiceChip(
                        label: const Text('P'),
                        selected: statusOf(roster[i].id) == 'Present',
                        onSelected: (_) => setState(() => _draft[roster[i].id] = 'Present'),
                      ),
                      const SizedBox(width: 6),
                      ChoiceChip(
                        label: const Text('A'),
                        selected: statusOf(roster[i].id) == 'Absent',
                        selectedColor: c.red,
                        labelStyle: TextStyle(color: statusOf(roster[i].id) == 'Absent' ? c.onRed : c.text),
                        onSelected: (_) => setState(() => _draft[roster[i].id] = 'Absent'),
                      ),
                    ],
                  ),
                ),
                if (i < roster.length - 1) const Divider(),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: () {
            final full = {for (final s in roster) s.id: statusOf(s.id)};
            store.saveClassAttendance(cls, full, dateIso: _selectedDateIso);
            showToast(context, 'Attendance saved for $cls ($dateLabel)');
          },
          child: Text('Save Attendance ($dateLabel)'),
        ),
        const SizedBox(height: 22),
        Row(
          children: [
            Expanded(
              child: Text(
                'Previous Attendance · $cls',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
            ),
            Text('${history.length} days', style: TextStyle(color: c.muted, fontSize: 12)),
          ],
        ),
        const SizedBox(height: 10),
        if (history.isEmpty)
          AppCard(
            child: Text('No previous attendance recorded for $cls yet.', style: TextStyle(color: c.muted)),
          )
        else
          for (final day in history) ...[
            AppCard(
              onTap: () => _showHistoryDetail(context, day, roster, c),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(day.dateLabel, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                            if (day.dateIso == _selectedDateIso) ...[
                              const SizedBox(width: 8),
                              StatusBadge('Active'),
                            ],
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          day.absentCount == 0
                              ? 'All ${day.totalCount} students present'
                              : 'Absent: ${roster.where((s) => day.marks[s.id] == 'Absent').map((s) => s.name).join(', ')}',
                          style: TextStyle(color: day.absentCount > 0 ? c.red : c.muted, fontSize: 12),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('${day.presentCount}/${day.totalCount}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                      Text('${day.pct}%', style: TextStyle(color: c.muted, fontSize: 12, fontWeight: FontWeight.w600)),
                    ],
                  ),
                  const SizedBox(width: 4),
                  Icon(Icons.chevron_right, color: c.muted, size: 18),
                ],
              ),
            ),
            const SizedBox(height: 8),
          ],
      ],
    );
  }
}

class TeacherHomeworkTab extends StatefulWidget {
  const TeacherHomeworkTab({super.key});

  @override
  State<TeacherHomeworkTab> createState() => _TeacherHomeworkTabState();
}

class _TeacherHomeworkTabState extends State<TeacherHomeworkTab> {
  final _titleCtrl = TextEditingController();
  String? _cls;

  @override
  void dispose() {
    _titleCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final c = ErpColors.of(context);
    final cls = _cls ?? t.assignedClasses.first;
    final list = store.teacherHomework;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Publish Homework', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              DropdownButtonFormField<String>(
                initialValue: cls,
                decoration: const InputDecoration(labelText: 'Class'),
                items: t.assignedClasses.map((x) => DropdownMenuItem(value: x, child: Text(x))).toList(),
                onChanged: (v) => setState(() => _cls = v),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _titleCtrl,
                decoration: const InputDecoration(labelText: 'Assignment Title'),
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () {
                  if (_titleCtrl.text.trim().isEmpty) {
                    showToast(context, 'Please enter a homework title');
                    return;
                  }
                  store.publishHomework(cls: cls, title: _titleCtrl.text, due: '30 Nov 2026');
                  _titleCtrl.clear();
                  showToast(context, 'Homework published to students');
                },
                child: const Text('Publish Homework'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        for (final hw in list) ...[
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(hw.title, style: const TextStyle(fontWeight: FontWeight.w700))),
                    StatusBadge(hw.cls),
                  ],
                ),
                const SizedBox(height: 4),
                Text('${hw.subject} · Due ${hw.due}', style: TextStyle(color: c.muted, fontSize: 12)),
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

class TeacherMoreTab extends StatelessWidget {
  const TeacherMoreTab({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final c = ErpColors.of(context);
    void open(Widget p) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => p));

    final items = [
      ('Marks Entry', Icons.grade_outlined, () => open(const TeacherMarksScreen())),
      ('Parent Diary', Icons.menu_book_outlined, () => open(const TeacherDiaryScreen())),
      ('Leave Requests', Icons.event_busy_outlined, () => open(const TeacherLeaveScreen())),
      ('My Timetable', Icons.schedule, () => open(const TeacherTimetableScreen())),
      ('School Notices', Icons.campaign_outlined, () => open(const TeacherNoticesScreen())),
    ];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Faculty Tools', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        AppCard(
          child: Column(
            children: [
              for (var i = 0; i < items.length; i++) ...[
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(items[i].$2, color: c.red),
                  title: Text(items[i].$1, style: const TextStyle(fontWeight: FontWeight.w600)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: items[i].$3,
                ),
                if (i < items.length - 1) const Divider(),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),
        FilledButton(onPressed: store.signOut, child: const Text('Sign Out')),
      ],
    );
  }
}

class TeacherMarksScreen extends StatefulWidget {
  const TeacherMarksScreen({super.key});

  @override
  State<TeacherMarksScreen> createState() => _TeacherMarksScreenState();
}

class _TeacherMarksScreenState extends State<TeacherMarksScreen> {
  String? _cls;
  String _exam = examList[1];
  final Map<int, int> _draft = {};

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final cls = _cls ?? t.assignedClasses.first;
    final roster = store.rosterFor(cls);

    return Scaffold(
      appBar: AppBar(title: Text('Marks Entry · ${t.subject}')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: cls,
                  decoration: const InputDecoration(labelText: 'Class'),
                  items: t.assignedClasses.map((x) => DropdownMenuItem(value: x, child: Text(x))).toList(),
                  onChanged: (v) => setState(() {
                    _cls = v;
                    _draft.clear();
                  }),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _exam,
                  decoration: const InputDecoration(labelText: 'Exam'),
                  items: examList.map((x) => DropdownMenuItem(value: x, child: Text(x))).toList(),
                  onChanged: (v) => setState(() {
                    _exam = v ?? examList[1];
                    _draft.clear();
                  }),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          AppCard(
            child: Column(
              children: [
                for (var i = 0; i < roster.length; i++) ...[
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Row(
                      children: [
                        Expanded(child: Text('Roll ${roster[i].roll} · ${roster[i].name}', style: const TextStyle(fontWeight: FontWeight.w600))),
                        SizedBox(
                          width: 82,
                          child: TextFormField(
                            key: ValueKey('$_exam-$cls-${roster[i].id}'),
                            initialValue: '${_draft[roster[i].id] ?? store.markFor(_exam, cls, roster[i].id)}',
                            keyboardType: TextInputType.number,
                            textAlign: TextAlign.center,
                            onChanged: (val) {
                              final parsed = int.tryParse(val) ?? 0;
                              _draft[roster[i].id] = parsed.clamp(0, 100);
                            },
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (i < roster.length - 1) const Divider(),
                ],
              ],
            ),
          ),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: () {
              final scores = {for (final s in roster) s.id: _draft[s.id] ?? store.markFor(_exam, cls, s.id)};
              store.saveClassMarks(_exam, cls, scores);
              showToast(context, 'Marks saved for $cls ($_exam)');
            },
            child: const Text('Save Marks'),
          ),
        ],
      ),
    );
  }
}

class TeacherDiaryScreen extends StatefulWidget {
  const TeacherDiaryScreen({super.key});

  @override
  State<TeacherDiaryScreen> createState() => _TeacherDiaryScreenState();
}

class _TeacherDiaryScreenState extends State<TeacherDiaryScreen> {
  final _ctrl = TextEditingController();
  String? _cls;

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final cls = _cls ?? t.assignedClasses.first;
    final notes = store.teacherDiary;
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Parent Diary')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: cls,
                  decoration: const InputDecoration(labelText: 'Class'),
                  items: t.assignedClasses.map((x) => DropdownMenuItem(value: x, child: Text(x))).toList(),
                  onChanged: (v) => setState(() => _cls = v),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _ctrl,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Note for Parents'),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () {
                    if (_ctrl.text.trim().isEmpty) {
                      showToast(context, 'Please enter a message');
                      return;
                    }
                    store.sendDiaryNote(cls: cls, text: _ctrl.text);
                    _ctrl.clear();
                    showToast(context, 'Diary note sent to parents');
                  },
                  child: const Text('Send Note'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          for (final n in notes) ...[
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [Expanded(child: Text(n.cls, style: const TextStyle(fontWeight: FontWeight.w700))), StatusBadge(n.subject)]),
                  const SizedBox(height: 6),
                  Text(n.text),
                  const SizedBox(height: 4),
                  Text(n.date, style: TextStyle(color: c.muted, fontSize: 12)),
                ],
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }
}

class TeacherLeaveScreen extends StatefulWidget {
  const TeacherLeaveScreen({super.key});

  @override
  State<TeacherLeaveScreen> createState() => _TeacherLeaveScreenState();
}

class _TeacherLeaveScreenState extends State<TeacherLeaveScreen> {
  String _type = 'Casual';
  final _fromCtrl = TextEditingController();

  @override
  void dispose() {
    _fromCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final t = store.currentTeacher!;
    final c = ErpColors.of(context);
    final myLeaves = store.myStaffLeaves;
    final studentLeaves = store.classTeacherStudentLeaves;

    return Scaffold(
      appBar: AppBar(title: const Text('Leave Management')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Apply for Leave', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: _type,
                  decoration: const InputDecoration(labelText: 'Leave Type'),
                  items: ['Casual', 'Medical', 'Earned'].map((x) => DropdownMenuItem(value: x, child: Text(x))).toList(),
                  onChanged: (v) => setState(() => _type = v ?? 'Casual'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _fromCtrl,
                  decoration: const InputDecoration(labelText: 'Date (e.g. 28 Nov 2026)'),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () {
                    if (_fromCtrl.text.trim().isEmpty) {
                      showToast(context, 'Please enter leave date');
                      return;
                    }
                    store.applyTeacherLeave(type: _type, from: _fromCtrl.text.trim(), to: _fromCtrl.text.trim());
                    _fromCtrl.clear();
                    showToast(context, 'Leave submitted to Principal');
                  },
                  child: const Text('Submit Application'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('My Leave History', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                for (final l in myLeaves)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${l.type} Leave', style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${l.from} to ${l.to}', style: TextStyle(color: c.muted, fontSize: 12)),
                    trailing: StatusBadge(l.status),
                  ),
              ],
            ),
          ),
          if (t.classTeacherOf.isNotEmpty) ...[
            const SizedBox(height: 12),
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Student Leaves (${t.classTeacherOf.join(', ')})', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                  if (studentLeaves.isEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text('No pending student requests.', style: TextStyle(color: c.muted))),
                  for (final l in studentLeaves)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('${l.from} to ${l.to}', style: const TextStyle(fontWeight: FontWeight.w600)),
                      subtitle: Text(l.reason, style: TextStyle(color: c.muted, fontSize: 12)),
                      trailing: l.status == 'Pending'
                          ? Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                TextButton(onPressed: () => store.updateStudentLeaveStatus(l.id, 'Approved'), child: const Text('Approve')),
                                TextButton(onPressed: () => store.updateStudentLeaveStatus(l.id, 'Rejected'), child: const Text('Reject')),
                              ],
                            )
                          : StatusBadge(l.status),
                    ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class TeacherTimetableScreen extends StatelessWidget {
  const TeacherTimetableScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = ErpScope.of(context).currentTeacher!;
    final c = ErpColors.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('My Timetable')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          for (var di = 0; di < days.length; di++) ...[
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(days[di], style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 6),
                  for (var pi = 0; pi < periodTimes.length; pi++)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          SizedBox(width: 72, child: Text('P${pi + 1} · ${periodTimes[pi]}', style: TextStyle(color: c.muted, fontSize: 12))),
                          Text(
                            t.assignedClasses[(di + pi) % t.assignedClasses.length],
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          const Spacer(),
                          Text(t.subject, style: TextStyle(color: c.muted, fontSize: 12)),
                        ],
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }
}

class TeacherNoticesScreen extends StatelessWidget {
  const TeacherNoticesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    final notices = seedNotices.where((n) => n.audience != 'Parents').toList();
    return Scaffold(
      appBar: AppBar(title: const Text('School Notices')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          for (final n in notices) ...[
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(n.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 6),
                  Text(n.body),
                  const SizedBox(height: 4),
                  Text('${n.date} · ${n.audience}', style: TextStyle(color: c.muted, fontSize: 12)),
                ],
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }
}
