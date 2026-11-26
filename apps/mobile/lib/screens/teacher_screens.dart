import 'package:flutter/material.dart';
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
    final pages = [
      const _TeacherHomeTab(),
      const _TeacherAttendanceTab(),
      const _TeacherHomeworkTab(),
      const _TeacherMoreTab(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text('Welcome, ${store.userName}'),
        actions: [
          const ThemeToggleIcon(),
          IconButton(tooltip: 'Sign Out', icon: const Icon(Icons.logout), onPressed: store.signOut),
        ],
      ),
      body: pages[_tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.fact_check_outlined), selectedIcon: Icon(Icons.fact_check), label: 'Attendance'),
          NavigationDestination(icon: Icon(Icons.assignment_outlined), selectedIcon: Icon(Icons.assignment), label: 'Homework'),
          NavigationDestination(icon: Icon(Icons.menu), label: 'More'),
        ],
      ),
    );
  }
}

class _TeacherHomeTab extends StatelessWidget {
  const _TeacherHomeTab();

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final c = ErpColors.of(context);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        HeroBanner(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(store.schoolName, style: const TextStyle(fontSize: 12, color: Colors.white70)),
              const SizedBox(height: 2),
              Text(store.userName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white)),
              Text('${store.allTeacherClasses.length} assigned classes · ${store.allocations.length} subject allocations', style: const TextStyle(fontSize: 12, color: Colors.white70)),
            ],
          ),
        ),
        const SizedBox(height: 16),
        const Text('Staff & School Notices', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        if (store.teacherNotices.isEmpty)
          AppCard(child: Text('No notices posted.', style: TextStyle(color: c.muted)))
        else
          ...store.teacherNotices.map((n) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: AppCard(child: Text('${n.title}\n${n.body}')),
              )),
      ],
    );
  }
}

class _TeacherAttendanceTab extends StatefulWidget {
  const _TeacherAttendanceTab();

  @override
  State<_TeacherAttendanceTab> createState() => _TeacherAttendanceTabState();
}

class _TeacherAttendanceTabState extends State<_TeacherAttendanceTab> {
  int _classIdx = 0;
  final Map<String, String> _draft = {};
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadRoster());
  }

  Future<void> _loadRoster() async {
    final store = ErpScope.of(context);
    if (store.allTeacherClasses.isEmpty) return;
    final cls = store.allTeacherClasses[_classIdx];
    setState(() => _loading = true);
    await store.loadClassRosterAndHistory(cls.id).catchError((_) {});
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final classes = store.allTeacherClasses;
    if (classes.isEmpty) return const Center(child: Text('No assigned classes.'));
    final cls = classes[_classIdx.clamp(0, classes.length - 1)];
    final roster = store.rosterForClass(cls.id);
    final history = store.historyForClass(cls.id);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        DropdownButtonFormField<int>(
          initialValue: _classIdx,
          items: [for (var i = 0; i < classes.length; i++) DropdownMenuItem(value: i, child: Text('Class ${classes[i].name}'))],
          onChanged: (idx) {
            if (idx == null) return;
            setState(() { _classIdx = idx; _draft.clear(); });
            _loadRoster();
          },
          decoration: const InputDecoration(labelText: 'Taking Attendance For'),
        ),
        const SizedBox(height: 12),
        if (_loading)
          const Center(child: CircularProgressIndicator())
        else ...[
          for (final st in roster)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: AppCard(
                onTap: () => setState(() => _draft[st.id] = (_draft[st.id] ?? 'PRESENT') == 'PRESENT' ? 'ABSENT' : 'PRESENT'),
                child: Row(
                  children: [
                    Expanded(child: Text('${st.roll}. ${st.name}', style: const TextStyle(fontWeight: FontWeight.w600))),
                    StatusBadge(_draft[st.id] ?? 'PRESENT'),
                  ],
                ),
              ),
            ),
          if (roster.isNotEmpty) ...[
            const SizedBox(height: 10),
            FilledButton(
              onPressed: () async {
                final marks = {for (final st in roster) st.id: _draft[st.id] ?? 'PRESENT'};
                await store.saveClassAttendance(cls.id, ErpStore.todayIso, marks);
                if (context.mounted) showToast(context, 'Attendance saved for Class ${cls.name}');
              },
              child: Text('Save Attendance (${roster.length})'),
            ),
          ],
          const SizedBox(height: 16),
          Text('Previous Attendance · Class ${cls.name}', style: const TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          for (final h in history)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: AppCard(child: KeyValueRow(label: h.date, value: '${h.presentCount}/${h.totalCount} (${h.pct}%)', showDivider: false)),
            ),
        ],
      ],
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
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ErpScope.of(context).loadTeacherHomework().catchError((_) {});
      if (mounted) setState(() => _loading = false);
    });
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final alloc = store.allocations.isNotEmpty ? store.allocations.first : null;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (alloc != null)
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Assign (${alloc.className} · ${alloc.subject})', style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                TextField(controller: _titleCtrl, decoration: const InputDecoration(labelText: 'Homework Title')),
                const SizedBox(height: 10),
                FilledButton(
                  onPressed: () async {
                    final title = _titleCtrl.text.trim();
                    if (title.isEmpty) return;
                    await store.createTeacherHomework(classId: alloc.classId, subject: alloc.subject, title: title, dueDate: ErpStore.todayIso);
                    _titleCtrl.clear();
                    if (context.mounted) showToast(context, 'Homework published');
                  },
                  child: const Text('Publish Homework'),
                ),
              ],
            ),
          ),
        const SizedBox(height: 12),
        if (_loading)
          const Center(child: CircularProgressIndicator())
        else
          for (final hw in store.teacherHomework)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: AppCard(child: KeyValueRow(label: '${hw.title} (${hw.className})', value: '${hw.submissionCount} done', showDivider: false)),
            ),
      ],
    );
  }
}

class _TeacherMoreTab extends StatelessWidget {
  const _TeacherMoreTab();

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        AppCard(
          onTap: () async {
            await store.loadTeacherDiary().catchError((_) {});
            if (!context.mounted) return;
            showDialog(
              context: context,
              builder: (_) => AlertDialog(
                title: const Text('Diary Notes'),
                content: SizedBox(
                  width: 300,
                  child: ListView(
                    shrinkWrap: true,
                    children: store.teacherDiary.map((d) => ListTile(title: Text('${d.className} · ${d.subject}'), subtitle: Text(d.text))).toList(),
                  ),
                ),
              ),
            );
          },
          child: const Row(children: [Icon(Icons.menu_book), SizedBox(width: 12), Text('My Diary Notes', style: TextStyle(fontWeight: FontWeight.w600))]),
        ),
        const SizedBox(height: 8),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Weekly Timetable', style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              for (final p in store.teacherTimetable) KeyValueRow(label: '${p.day} · ${p.time}', value: '${p.subject} (${p.subtitle})'),
            ],
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(onPressed: store.signOut, icon: const Icon(Icons.logout), label: const Text('Sign Out')),
      ],
    );
  }
}
