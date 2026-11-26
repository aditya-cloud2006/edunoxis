import 'package:flutter/material.dart';
import '../data/seed_data.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';

class ResultsScreen extends StatefulWidget {
  const ResultsScreen({super.key});

  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen> {
  String _exam = examList[1];

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final student = store.currentStudent!;
    final result = store.resultFor(_exam);
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Exam Results')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: examList.map((e) {
              final selected = _exam == e;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(e),
                  selected: selected,
                  selectedColor: c.red,
                  labelStyle: TextStyle(color: selected ? c.onRed : c.text, fontWeight: FontWeight.w600),
                  backgroundColor: c.panel2,
                  side: BorderSide(color: selected ? c.red : c.border),
                  onSelected: (_) => setState(() => _exam = e),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          HeroBanner(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_exam, style: const TextStyle(color: Colors.white70, fontSize: 12)),
                const SizedBox(height: 4),
                Text('${result.pct}% · Grade ${result.grade}', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
                const SizedBox(height: 2),
                Text('Total ${result.total} / ${subjects.length * 100}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
              ],
            ),
          ),
          const SizedBox(height: 12),
          AppCard(
            child: Column(
              children: List.generate(subjects.length, (i) {
                final score = result.marks[i];
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(subjects[i])),
                          Text('$score/100', style: const TextStyle(fontWeight: FontWeight.w700)),
                        ],
                      ),
                      const SizedBox(height: 5),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: LinearProgressIndicator(
                          value: score / 100,
                          minHeight: 7,
                          backgroundColor: c.panel2,
                          color: c.red,
                        ),
                      ),
                    ],
                  ),
                );
              }),
            ),
          ),
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: () {
              showDialog(
                context: context,
                builder: (ctx) => AlertDialog(
                  title: Text('Report Card · $_exam'),
                  content: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(schoolName, style: TextStyle(fontWeight: FontWeight.w700)),
                      Text('${student.name} · ${student.cls} · Roll ${student.roll}', style: TextStyle(color: c.muted, fontSize: 12)),
                      const SizedBox(height: 10),
                      for (var i = 0; i < subjects.length; i++)
                        KeyValueRow(label: subjects[i], value: '${result.marks[i]}/100'),
                      KeyValueRow(
                        label: 'Total (${result.pct}%)',
                        value: 'Grade ${result.grade}',
                        showDivider: false,
                      ),
                    ],
                  ),
                  actions: [
                    FilledButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Close')),
                  ],
                ),
              );
            },
            child: const Text('View Report Card'),
          ),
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
  int _dayIdx = 2;

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    final periods = timetableForDay(_dayIdx);

    return Scaffold(
      appBar: AppBar(title: const Text('Timetable')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: List.generate(days.length, (i) {
                final selected = _dayIdx == i;
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(days[i]),
                    selected: selected,
                    selectedColor: c.red,
                    labelStyle: TextStyle(color: selected ? c.onRed : c.text, fontWeight: FontWeight.w600),
                    backgroundColor: c.panel2,
                    side: BorderSide(color: selected ? c.red : c.border),
                    onSelected: (_) => setState(() => _dayIdx = i),
                  ),
                );
              }),
            ),
          ),
          const SizedBox(height: 12),
          AppCard(
            child: Column(
              children: [
                for (var i = 0; i < periods.length; i++) ...[
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Row(
                      children: [
                        SizedBox(
                          width: 56,
                          child: Text('P${i + 1}\n${periods[i].time}', style: TextStyle(color: c.muted, fontSize: 12)),
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(periods[i].subject, style: const TextStyle(fontWeight: FontWeight.w700)),
                              Text(periods[i].teacher, style: TextStyle(color: c.muted, fontSize: 12)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (i < periods.length - 1) const Divider(),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class DiaryScreen extends StatelessWidget {
  const DiaryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final entries = store.myDiary;
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Teacher Diary')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (entries.isEmpty) AppCard(child: Text('No diary notes yet.', style: TextStyle(color: c.muted))),
          for (final e in entries) ...[
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text(e.teacher, style: const TextStyle(fontWeight: FontWeight.w700))),
                      StatusBadge(e.subject),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(e.text),
                  const SizedBox(height: 6),
                  Text(e.date, style: TextStyle(color: c.muted, fontSize: 12)),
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

class LeaveScreen extends StatefulWidget {
  const LeaveScreen({super.key});

  @override
  State<LeaveScreen> createState() => _LeaveScreenState();
}

class _LeaveScreenState extends State<LeaveScreen> {
  final _fromCtrl = TextEditingController();
  final _toCtrl = TextEditingController();
  final _reasonCtrl = TextEditingController();

  @override
  void dispose() {
    _fromCtrl.dispose();
    _toCtrl.dispose();
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate(TextEditingController ctrl) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(2026, 11, 26),
      firstDate: DateTime(2026, 1),
      lastDate: DateTime(2027, 12),
    );
    if (picked != null) {
      ctrl.text = '${picked.day.toString().padLeft(2, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.year}';
    }
  }

  void _submit() {
    if (_fromCtrl.text.trim().isEmpty || _reasonCtrl.text.trim().isEmpty) {
      showToast(context, 'Start date and reason are required');
      return;
    }
    ErpScope.of(context).applyLeave(
      from: _fromCtrl.text.trim(),
      to: _toCtrl.text.trim(),
      reason: _reasonCtrl.text,
    );
    _fromCtrl.clear();
    _toCtrl.clear();
    _reasonCtrl.clear();
    showToast(context, 'Leave application sent to Class Teacher');
  }

  @override
  Widget build(BuildContext context) {
    final list = ErpScope.of(context).myLeaves;
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Apply for Leave')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextField(
                  controller: _fromCtrl,
                  readOnly: true,
                  onTap: () => _pickDate(_fromCtrl),
                  decoration: const InputDecoration(labelText: 'From Date', suffixIcon: Icon(Icons.calendar_today, size: 18)),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _toCtrl,
                  readOnly: true,
                  onTap: () => _pickDate(_toCtrl),
                  decoration: const InputDecoration(labelText: 'To Date', suffixIcon: Icon(Icons.calendar_today, size: 18)),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _reasonCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Reason'),
                ),
                const SizedBox(height: 14),
                FilledButton(onPressed: _submit, child: const Text('Submit Leave Request')),
              ],
            ),
          ),
          const SizedBox(height: 12),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Leave History', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                if (list.isEmpty) Text('No leave requests yet.', style: TextStyle(color: c.muted)),
                for (var i = 0; i < list.length; i++) ...[
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${list[i].from} to ${list[i].to}', style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text(list[i].reason, style: TextStyle(color: c.muted, fontSize: 12)),
                    trailing: StatusBadge(list[i].status),
                  ),
                  if (i < list.length - 1) const Divider(),
                ],
              ],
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
    final route = ErpScope.of(context).myRoute;
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('School Transport')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          HeroBanner(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(route.name, style: const TextStyle(color: Colors.white70, fontSize: 12)),
                const SizedBox(height: 4),
                Text(route.bus, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text('Pickup ${route.pickup} · Drop ${route.drop}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
              ],
            ),
          ),
          const SizedBox(height: 12),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                KeyValueRow(label: 'Driver', value: route.driver),
                KeyValueRow(label: 'Contact', value: route.phone),
                const SizedBox(height: 12),
                const Text('Route Stops', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                for (var i = 0; i < route.stops.length; i++) ...[
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Row(
                      children: [
                        SizedBox(width: 26, child: Text('${i + 1}', style: TextStyle(color: c.muted))),
                        Text(route.stops[i], style: const TextStyle(fontWeight: FontWeight.w600)),
                      ],
                    ),
                  ),
                  if (i < route.stops.length - 1) const Divider(),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class LibraryScreen extends StatelessWidget {
  const LibraryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final books = ErpScope.of(context).myLibraryBooks;
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Library')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (books.isEmpty) AppCard(child: Text('No library books issued.', style: TextStyle(color: c.muted))),
          for (final b in books) ...[
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text(b.book, style: const TextStyle(fontWeight: FontWeight.w700))),
                      StatusBadge(b.status),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text('Issued ${b.issued} · Due ${b.due}', style: TextStyle(color: c.muted, fontSize: 12)),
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

class EventsScreen extends StatelessWidget {
  const EventsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Events & Holidays')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppCard(
            child: Column(
              children: [
                for (var i = 0; i < seedEvents.length; i++) ...[
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(seedEvents[i].title, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text(seedEvents[i].date, style: TextStyle(color: c.muted, fontSize: 12)),
                    trailing: StatusBadge(seedEvents[i].type),
                  ),
                  if (i < seedEvents.length - 1) const Divider(),
                ],
              ],
            ),
          ),
        ],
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
  final _ctrl = TextEditingController();

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _send() {
    if (_ctrl.text.trim().isEmpty) {
      showToast(context, 'Please enter your question or concern');
      return;
    }
    ErpScope.of(context).submitTicket(_ctrl.text);
    _ctrl.clear();
    showToast(context, 'Ticket submitted to School Office');
  }

  @override
  Widget build(BuildContext context) {
    final tickets = ErpScope.of(context).myTickets;
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Help Desk')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextField(
                  controller: _ctrl,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Submit a question or complaint'),
                ),
                const SizedBox(height: 12),
                FilledButton(onPressed: _send, child: const Text('Submit Ticket')),
              ],
            ),
          ),
          const SizedBox(height: 12),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (tickets.isEmpty) Text('No support tickets yet.', style: TextStyle(color: c.muted)),
                for (var i = 0; i < tickets.length; i++) ...[
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(tickets[i].subject, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: tickets[i].reply.isNotEmpty ? Text('Reply: ${tickets[i].reply}') : null,
                    trailing: StatusBadge(tickets[i].status),
                  ),
                  if (i < tickets.length - 1) const Divider(),
                ],
              ],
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
    final c = ErpColors.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Notices')),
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
                  const SizedBox(height: 6),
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

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final s = store.currentStudent!;

    return Scaffold(
      appBar: AppBar(title: const Text('Student Profile')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppCard(
            child: Column(
              children: [
                KeyValueRow(label: 'Student Name', value: s.name),
                KeyValueRow(label: 'Class', value: s.cls),
                KeyValueRow(label: 'Roll Number', value: '${s.roll}'),
                KeyValueRow(label: 'Admission No.', value: s.admNo),
                KeyValueRow(label: 'Parent / Guardian', value: s.guardian),
                KeyValueRow(label: 'Phone', value: s.phone),
                KeyValueRow(label: 'Class Teacher', value: s.classTeacher, showDivider: false),
              ],
            ),
          ),
          const SizedBox(height: 14),
          FilledButton(
            onPressed: () {
              Navigator.of(context).pop();
              store.signOut();
            },
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
  }
}
