import 'package:flutter/material.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';

class ResultsScreen extends StatefulWidget {
  const ResultsScreen({super.key});
  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen> {
  bool _loading = true;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ErpScope.of(context).loadStudentResults().catchError((_) {});
      if (mounted) setState(() => _loading = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Exam Results')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : store.results.isEmpty
              ? const Center(child: Text('No results published yet.'))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: store.results.map((ex) {
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(children: [
                              Expanded(child: Text('${ex.examName} (${ex.academicYear})', style: const TextStyle(fontWeight: FontWeight.w700))),
                              StatusBadge('${ex.pct}%'),
                            ]),
                            const SizedBox(height: 8),
                            for (final sb in ex.subjects) KeyValueRow(label: sb.subject, value: '${sb.score}/${sb.maxScore}'),
                          ],
                        ),
                      ),
                    );
                  }).toList(),
                ),
    );
  }
}

class TimetableScreen extends StatelessWidget {
  const TimetableScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Timetable')),
      body: store.studentTimetable.isEmpty
          ? const Center(child: Text('No timetable published.'))
          : ListView(
              padding: const EdgeInsets.all(16),
              children: store.studentTimetable
                  .map((p) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: AppCard(child: KeyValueRow(label: '${p.day} · ${p.time}', value: '${p.subject} (${p.subtitle})', showDivider: false)),
                      ))
                  .toList(),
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
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ErpScope.of(context).loadStudentDiary().catchError((_) {});
      if (mounted) setState(() => _loading = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final c = ErpColors.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Class Diary')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : store.diary.isEmpty
              ? const Center(child: Text('No diary notes yet.'))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: store.diary
                      .map((d) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: AppCard(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('${d.subject} · ${d.toLabel}', style: const TextStyle(fontWeight: FontWeight.w700)),
                                  const SizedBox(height: 4),
                                  Text(d.text, style: TextStyle(color: c.muted)),
                                ],
                              ),
                            ),
                          ))
                      .toList(),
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
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ErpScope.of(context).loadStudentLeaves().catchError((_) {});
      if (mounted) setState(() => _loading = false);
    });
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Leave Requests')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text('Apply Leave for Today', style: TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 8),
                      TextField(controller: _reasonCtrl, decoration: const InputDecoration(labelText: 'Reason')),
                      const SizedBox(height: 10),
                      FilledButton(
                        onPressed: () async {
                          final reason = _reasonCtrl.text.trim();
                          if (reason.isEmpty) return;
                          await store.applyStudentLeave(fromDate: ErpStore.todayIso, toDate: ErpStore.todayIso, reason: reason);
                          _reasonCtrl.clear();
                          if (context.mounted) showToast(context, 'Leave requested');
                        },
                        child: const Text('Submit Request'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                for (final l in store.leaves)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: AppCard(
                      child: Row(
                        children: [
                          Expanded(child: Text('${l.fromDate} → ${l.toDate}\n${l.reason}')),
                          StatusBadge(l.status),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
    );
  }
}

class TransportScreen extends StatelessWidget {
  const TransportScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final route = ErpScope.of(context).currentStudent?.route;
    return Scaffold(
      appBar: AppBar(title: const Text('School Transport')),
      body: route == null
          ? const Center(child: Text('No transport route assigned.'))
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${route.name} (${route.busNumber})', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 8),
                      KeyValueRow(label: 'Driver', value: route.driverName),
                      KeyValueRow(label: 'Driver Phone', value: route.driverPhone),
                      KeyValueRow(label: 'Pickup / Drop', value: '${route.pickupTime} / ${route.dropTime}'),
                      KeyValueRow(label: 'Stops', value: route.stops.join(' → '), showDivider: false),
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
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ErpScope.of(context).loadStudentLibrary().catchError((_) {});
      if (mounted) setState(() => _loading = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Library Books')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : store.library.isEmpty
              ? const Center(child: Text('No books issued.'))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: store.library
                      .map((b) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: AppCard(
                              child: Row(
                                children: [
                                  Expanded(child: Text('${b.title}\nDue: ${b.dueDate}')),
                                  StatusBadge(b.status),
                                ],
                              ),
                            ),
                          ))
                      .toList(),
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
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ErpScope.of(context).loadStudentEvents().catchError((_) {});
      if (mounted) setState(() => _loading = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('School Calendar')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : store.events.isEmpty
              ? const Center(child: Text('No upcoming events.'))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: store.events
                      .map((e) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: AppCard(child: Row(children: [Expanded(child: Text('${e.title}\n${e.date}')), StatusBadge(e.type)])),
                          ))
                      .toList(),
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

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await ErpScope.of(context).loadStudentHelpdesk().catchError((_) {});
      if (mounted) setState(() => _loading = false);
    });
  }

  @override
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Help Desk')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      TextField(controller: _msgCtrl, decoration: const InputDecoration(labelText: 'Inquiry to School Office')),
                      const SizedBox(height: 10),
                      FilledButton(
                        onPressed: () async {
                          final msg = _msgCtrl.text.trim();
                          if (msg.isEmpty) return;
                          await store.createHelpdeskTicket(msg);
                          _msgCtrl.clear();
                          if (context.mounted) showToast(context, 'Inquiry sent');
                        },
                        child: const Text('Send Message'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                for (final t in store.tickets)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: AppCard(
                      child: Row(
                        children: [
                          Expanded(child: Text(t.reply != null ? '${t.message}\nReply: ${t.reply}' : t.message)),
                          StatusBadge(t.status),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
    );
  }
}

class NoticesScreen extends StatelessWidget {
  const NoticesScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final notices = ErpScope.of(context).visibleNotices;
    return Scaffold(
      appBar: AppBar(title: const Text('Notices')),
      body: notices.isEmpty
          ? const Center(child: Text('No notices available.'))
          : ListView(
              padding: const EdgeInsets.all(16),
              children: notices
                  .map((n) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: AppCard(child: Text('${n.title}\n\n${n.body}')),
                      ))
                  .toList(),
            ),
    );
  }
}

class HomeworkDetailScreen extends StatelessWidget {
  final dynamic item;
  const HomeworkDetailScreen({super.key, required this.item});

  @override
  Widget build(BuildContext context) {
    return Scaffold(appBar: AppBar(title: const Text('Homework')), body: const SizedBox.shrink());
  }
}

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(appBar: AppBar(title: const Text('Profile')), body: const SizedBox.shrink());
  }
}
