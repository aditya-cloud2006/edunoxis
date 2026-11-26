import 'package:flutter/material.dart';
import '../data/seed_data.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import 'detail_screens.dart';

class _ServiceDef {
  final String label;
  final IconData icon;
  final VoidCallback onTap;
  const _ServiceDef(this.label, this.icon, this.onTap);
}

List<_ServiceDef> _buildServices(BuildContext context, ValueChanged<int>? onSwitchTab) {
  void open(Widget page) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
  return [
    _ServiceDef('Attendance', Icons.calendar_month_outlined, () => onSwitchTab?.call(1)),
    _ServiceDef('Fees', Icons.currency_rupee, () => onSwitchTab?.call(2)),
    _ServiceDef('Homework', Icons.edit_note, () => onSwitchTab?.call(3)),
    _ServiceDef('Results', Icons.star_outline, () => open(const ResultsScreen())),
    _ServiceDef('Timetable', Icons.schedule, () => open(const TimetableScreen())),
    _ServiceDef('Diary', Icons.menu_book_outlined, () => open(const DiaryScreen())),
    _ServiceDef('Leave', Icons.event_busy_outlined, () => open(const LeaveScreen())),
    _ServiceDef('Transport', Icons.directions_bus_outlined, () => open(const TransportScreen())),
    _ServiceDef('Library', Icons.local_library_outlined, () => open(const LibraryScreen())),
    _ServiceDef('Events', Icons.event_outlined, () => open(const EventsScreen())),
    _ServiceDef('Help Desk', Icons.support_agent_outlined, () => open(const HelpDeskScreen())),
    _ServiceDef('Notices', Icons.campaign_outlined, () => open(const NoticesScreen())),
  ];
}

class HomeTab extends StatelessWidget {
  final ValueChanged<int> onSwitchTab;

  const HomeTab({super.key, required this.onSwitchTab});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final student = store.currentStudent!;
    final c = ErpColors.of(context);
    final todayPeriods = timetableForDay(2).take(3).toList();
    final notices = store.visibleNotices;
    final services = _buildServices(context, onSwitchTab);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        HeroBanner(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Welcome back,', style: TextStyle(color: Colors.white70, fontSize: 12)),
              const SizedBox(height: 2),
              Text(student.guardian, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text('Daily summary for ${student.name}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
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
                    Text('Attendance', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 4),
                    Text('${student.attendance}%', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: AppCard(
                onTap: () => onSwitchTab(3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Pending Homework', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 4),
                    Text('${store.pendingHomeworkCount}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: services.length,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 4,
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 1.0,
          ),
          itemBuilder: (context, i) {
            final svc = services[i];
            return AppCard(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
              onTap: svc.onTap,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(svc.icon, color: c.red, size: 22),
                  const SizedBox(height: 5),
                  Text(svc.label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w500)),
                ],
              ),
            );
          },
        ),
        const SizedBox(height: 12),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(child: Text("Today's Classes", style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700))),
                  GestureDetector(
                    onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const TimetableScreen())),
                    child: Text('Full schedule →', style: TextStyle(color: c.muted, fontSize: 12)),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              for (var i = 0; i < todayPeriods.length; i++) ...[
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Row(
                    children: [
                      SizedBox(width: 48, child: Text(todayPeriods[i].time, style: TextStyle(color: c.muted, fontSize: 12))),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(todayPeriods[i].subject, style: const TextStyle(fontWeight: FontWeight.w600)),
                            Text(todayPeriods[i].teacher, style: TextStyle(color: c.muted, fontSize: 12)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                if (i < todayPeriods.length - 1) const Divider(),
              ],
            ],
          ),
        ),
        if (notices.isNotEmpty) ...[
          const SizedBox(height: 12),
          AppCard(
            onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NoticesScreen())),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Latest Notice', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Text(notices.first.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text(notices.first.date, style: TextStyle(color: c.muted, fontSize: 12)),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class AttendanceTab extends StatelessWidget {
  const AttendanceTab({super.key});

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    const absentDays = {5, 12, 19};
    const dayHeaders = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Attendance · November 2026', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        Row(
          children: [
            const Expanded(
              child: AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Present', style: TextStyle(fontSize: 12)),
                    SizedBox(height: 4),
                    Text('18 days', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Absent', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 4),
                    Text('3 days', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: c.red)),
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
              const Row(
                children: [
                  Expanded(child: Text('Today ($todayLabel)', style: TextStyle(fontSize: 12))),
                  StatusBadge('Present'),
                ],
              ),
              const SizedBox(height: 12),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: 37,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 7,
                  mainAxisSpacing: 6,
                  crossAxisSpacing: 6,
                ),
                itemBuilder: (_, idx) {
                  if (idx < 7) {
                    return Center(
                      child: Text(dayHeaders[idx], style: TextStyle(color: c.muted, fontSize: 11, fontWeight: FontWeight.w600)),
                    );
                  }
                  final day = idx - 6;
                  final sunday = (day - 1) % 7 == 0;
                  final isAbsent = absentDays.contains(day);
                  final isFuture = day > 25;

                  Color bg = c.panel2;
                  Color fg = c.text;
                  BoxBorder? border;
                  if (sunday) {
                    bg = Colors.transparent;
                    fg = c.muted;
                  } else if (!isFuture && isAbsent) {
                    bg = c.red;
                    fg = c.onRed;
                  } else if (!isFuture) {
                    border = Border.all(color: c.border);
                  }

                  return Container(
                    decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8), border: border),
                    alignment: Alignment.center,
                    child: Text(
                      '$day',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: isAbsent ? FontWeight.w700 : FontWeight.w500,
                        color: fg,
                      ),
                    ),
                  );
                },
              ),
              const SizedBox(height: 10),
              Text('Red = Absent · Outlined = Present · Dimmed = Holiday', style: TextStyle(color: c.muted, fontSize: 11)),
            ],
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton(
          onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const LeaveScreen())),
          child: const Text('Apply for Leave'),
        ),
      ],
    );
  }
}

class FeesTab extends StatelessWidget {
  const FeesTab({super.key});

  void _showReceipt(BuildContext context, String studentName, String cls, String month, int amount, String mode, String receiptNo) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Receipt · ${receiptNo.isEmpty ? 'RCP' : receiptNo}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(schoolName, style: TextStyle(fontWeight: FontWeight.w700)),
            const Text(schoolCity, style: TextStyle(fontSize: 12)),
            const SizedBox(height: 10),
            KeyValueRow(label: 'Student', value: '$studentName ($cls)'),
            KeyValueRow(label: 'Month', value: month),
            KeyValueRow(label: 'Paid Amount', value: formatRupee(amount)),
            KeyValueRow(label: 'Payment Mode', value: mode, showDivider: false),
          ],
        ),
        actions: [
          FilledButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Close')),
        ],
      ),
    );
  }

  void _openPayDialog(BuildContext context, int due) {
    var mode = 'UPI';
    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => AlertDialog(
          title: const Text('Online Fee Payment'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Payable Amount: ${formatRupee(due)}', style: const TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: mode,
                decoration: const InputDecoration(labelText: 'Payment Method'),
                items: ['UPI', 'Debit / Credit Card', 'NetBanking']
                    .map((m) => DropdownMenuItem(value: m, child: Text(m)))
                    .toList(),
                onChanged: (v) => setState(() => mode = v ?? 'UPI'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
            FilledButton(
              onPressed: () {
                final store = ErpScope.of(context);
                final rcp = store.payCurrentFee(mode);
                Navigator.of(ctx).pop();
                showToast(context, 'Fee payment successful');
                final s = store.currentStudent!;
                _showReceipt(context, s.name, s.cls, rcp.month, rcp.paid, rcp.mode, rcp.receiptNo);
              },
              child: Text('Pay ${formatRupee(due)}'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final student = store.currentStudent!;
    final fee = store.myFee;
    final c = ErpColors.of(context);
    final due = fee.total - fee.paid;
    final isPaid = fee.status == 'Paid' || due <= 0;

    const history = [
      ('October 2026', 4500, 'UPI', 'RCP-2491'),
      ('September 2026', 4500, 'Card', 'RCP-2380'),
      ('August 2026', 4500, 'UPI', 'RCP-2214'),
    ];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Fees & Receipts', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        HeroBanner(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(fee.month, style: const TextStyle(color: Colors.white70, fontSize: 12)),
              const SizedBox(height: 4),
              Text(
                isPaid ? 'All Dues Cleared' : '${formatRupee(due)} Due',
                style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              Text(
                isPaid ? 'Paid via ${fee.mode}' : 'Due Date: ${fee.due}',
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
            ],
          ),
        ),
        if (!isPaid) ...[
          const SizedBox(height: 12),
          FilledButton(
            onPressed: () => _openPayDialog(context, due),
            child: const Text('Pay Now (UPI / Card)'),
          ),
        ],
        const SizedBox(height: 12),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Payment History', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              if (fee.paid > 0) ...[
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(fee.month, style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('${formatRupee(fee.paid)} · View Receipt', style: TextStyle(color: c.muted, fontSize: 12)),
                  trailing: StatusBadge(fee.status),
                  onTap: () => _showReceipt(context, student.name, student.cls, fee.month, fee.paid, fee.mode, fee.receiptNo),
                ),
                const Divider(),
              ],
              for (var i = 0; i < history.length; i++) ...[
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(history[i].$1, style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('${formatRupee(history[i].$2)} · Receipt PDF', style: TextStyle(color: c.muted, fontSize: 12)),
                  trailing: const StatusBadge('Paid'),
                  onTap: () => _showReceipt(context, student.name, student.cls, history[i].$1, history[i].$2, history[i].$3, history[i].$4),
                ),
                if (i < history.length - 1) const Divider(),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class HomeworkTab extends StatelessWidget {
  const HomeworkTab({super.key});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final list = store.myHomework;
    final c = ErpColors.of(context);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Homework', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        if (list.isEmpty)
          AppCard(child: Text('No homework assigned right now.', style: TextStyle(color: c.muted))),
        for (final hw in list) ...[
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(hw.title, style: const TextStyle(fontWeight: FontWeight.w700))),
                    const SizedBox(width: 8),
                    StatusBadge(hw.status),
                  ],
                ),
                const SizedBox(height: 4),
                Text('${hw.subject} · ${hw.teacher} · Due ${hw.due}', style: TextStyle(color: c.muted, fontSize: 12)),
                if (hw.status != 'Submitted') ...[
                  const SizedBox(height: 10),
                  FilledButton(
                    onPressed: () {
                      store.submitHomework(hw.id);
                      showToast(context, 'Homework submitted');
                    },
                    child: const Text('Upload & Submit'),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

class MoreTab extends StatelessWidget {
  final ValueChanged<int> onSwitchTab;

  const MoreTab({super.key, required this.onSwitchTab});

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    final services = [
      ..._buildServices(context, onSwitchTab),
      _ServiceDef(
        'Profile',
        Icons.person_outline,
        () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ProfileScreen())),
      ),
    ];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('All Services', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: services.length,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 4,
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 1.0,
          ),
          itemBuilder: (context, i) {
            final svc = services[i];
            return AppCard(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
              onTap: svc.onTap,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(svc.icon, color: c.red, size: 22),
                  const SizedBox(height: 5),
                  Text(svc.label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w500)),
                ],
              ),
            );
          },
        ),
      ],
    );
  }
}
