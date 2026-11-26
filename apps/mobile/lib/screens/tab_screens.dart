import 'package:flutter/material.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../data/models.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import 'detail_screens.dart';

class HomeTab extends StatelessWidget {
  final ValueChanged<int> onSwitchTab;

  const HomeTab({super.key, required this.onSwitchTab});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final student = store.currentStudent!;
    final c = ErpColors.of(context);

    final services = [
      ('Attendance', Icons.calendar_month, () => onSwitchTab(1)),
      ('Fees', Icons.currency_rupee, () => onSwitchTab(2)),
      ('Homework', Icons.edit_note, () => onSwitchTab(3)),
      ('Results', Icons.bar_chart, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ResultsScreen()))),
      ('Timetable', Icons.schedule, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TimetableScreen()))),
      ('Diary', Icons.menu_book, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const DiaryScreen()))),
      ('Leave', Icons.event_busy, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LeaveScreen()))),
      ('Transport', Icons.directions_bus, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TransportScreen()))),
      ('Library', Icons.local_library, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LibraryScreen()))),
      ('Events', Icons.celebration, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const EventsScreen()))),
      ('Help Desk', Icons.support_agent, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const HelpDeskScreen()))),
      ('Notices', Icons.campaign, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NoticesScreen()))),
    ];

    // Explicitly NO fee figures on Home overview; Fees have their dedicated tab.
    return RefreshIndicator(
      onRefresh: store.loadStudentDashboard,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          HeroBanner(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(store.schoolName, style: const TextStyle(fontSize: 12, color: Colors.white70)),
                const SizedBox(height: 2),
                Text(student.guardianName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white)),
                const SizedBox(height: 4),
                Text('Adm No ${student.admNo} · Class Teacher: ${student.classTeacherName}', style: const TextStyle(fontSize: 12, color: Colors.white70)),
              ],
            ),
          ),
          const SizedBox(height: 14),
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
                      Text('${student.attendancePct}%', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: AppCard(
                  onTap: () => onSwitchTab(3),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Pending Homework', style: TextStyle(color: c.muted, fontSize: 12)),
                      const SizedBox(height: 4),
                      Text('${store.pendingHomeworkCount}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          GridView.count(
            crossAxisCount: 4,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            children: services.map((s) {
              return AppCard(
                padding: const EdgeInsets.all(8),
                onTap: s.$3,
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(s.$2, color: c.red, size: 22),
                    const SizedBox(height: 4),
                    Text(s.$1, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600), maxLines: 1, overflow: TextOverflow.ellipsis),
                  ],
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 16),
          const Text('Recent Notices', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          if (store.visibleNotices.isEmpty)
            AppCard(child: Text('No notices available.', style: TextStyle(color: c.muted)))
          else
            ...store.visibleNotices.map((n) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(children: [Expanded(child: Text(n.title, style: const TextStyle(fontWeight: FontWeight.w700))), StatusBadge(n.audience)]),
                        const SizedBox(height: 4),
                        Text(n.body, style: TextStyle(color: c.muted, fontSize: 12)),
                      ],
                    ),
                  ),
                )),
        ],
      ),
    );
  }
}

class AttendanceTab extends StatefulWidget {
  const AttendanceTab({super.key});

  @override
  State<AttendanceTab> createState() => _AttendanceTabState();
}

class _AttendanceTabState extends State<AttendanceTab> {
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      await ErpScope.of(context).loadStudentAttendance();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: TextButton(onPressed: _load, child: Text('Retry: $_error')));
    if (store.attendanceRecords.isEmpty) return const Center(child: Text('No attendance records yet.'));

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: store.attendanceRecords.length,
      itemBuilder: (_, idx) {
        final rec = store.attendanceRecords[idx];
        return Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: AppCard(
            child: Row(
              children: [
                Expanded(child: Text(rec['date'] ?? '', style: const TextStyle(fontWeight: FontWeight.w600))),
                StatusBadge(rec['status'] ?? ''),
              ],
            ),
          ),
        );
      },
    );
  }
}

class FeesTab extends StatefulWidget {
  const FeesTab({super.key});

  @override
  State<FeesTab> createState() => _FeesTabState();
}

class _FeesTabState extends State<FeesTab> {
  bool _loading = true;
  String? _error;
  Razorpay? _razorpay;

  @override
  void initState() {
    super.initState();
    _razorpay = Razorpay();
    _razorpay!.on(Razorpay.EVENT_PAYMENT_SUCCESS, _onPaymentSuccess);
    _razorpay!.on(Razorpay.EVENT_PAYMENT_ERROR, _onPaymentError);
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _razorpay?.clear();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      await ErpScope.of(context).loadStudentFees();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _onPaymentSuccess(PaymentSuccessResponse res) async {
    if (!mounted) return;
    final store = ErpScope.of(context);
    try {
      final receiptNo = await store.verifyFeePayment(
        orderId: res.orderId ?? '',
        paymentId: res.paymentId ?? '',
        signature: res.signature ?? '',
      );
      if (mounted) showToast(context, 'Paid! Receipt $receiptNo');
    } catch (e) {
      if (mounted) showToast(context, e.toString());
    }
  }

  void _onPaymentError(PaymentFailureResponse res) {
    if (!mounted) return;
    showToast(context, res.message ?? 'Payment cancelled or failed');
  }

  Future<void> _payOnline(FeeInvoice fee) async {
    final store = ErpScope.of(context);
    final st = store.currentStudent;
    try {
      final order = await store.createFeeOrder(fee.id);
      _razorpay?.open({
        'key': order['keyId'] ?? store.razorpayKeyId ?? '',
        'amount': ((order['amount'] as num?)?.toInt() ?? fee.balance) * 100,
        'currency': order['currency'] ?? 'INR',
        'name': store.schoolName,
        'description': '${fee.month} Fee Invoice',
        'order_id': order['orderId'],
        'prefill': {'name': st?.guardianName ?? '', 'contact': st?.guardianPhone ?? ''},
        'theme': {'color': '#e11d2e'},
      });
    } catch (e) {
      if (mounted) showToast(context, e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: TextButton(onPressed: _load, child: Text('Retry: $_error')));
    if (store.fees.isEmpty) return const Center(child: Text('No fee invoices issued yet.'));

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: store.fees.map((f) {
          return Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [Expanded(child: Text(f.month, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700))), StatusBadge(f.status)]),
                  const SizedBox(height: 8),
                  KeyValueRow(label: 'Total Fee', value: formatRupee(f.total)),
                  KeyValueRow(label: 'Paid', value: formatRupee(f.paid)),
                  KeyValueRow(label: 'Balance Due', value: formatRupee(f.balance), showDivider: f.payments.isNotEmpty),
                  for (final p in f.payments)
                    KeyValueRow(label: 'Receipt ${p.receiptNo} (${p.mode})', value: formatRupee(p.amount), showDivider: false),
                  if (f.balance > 0 && store.onlinePaymentsEnabled) ...[
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: () => _payOnline(f),
                        child: Text('Pay ${formatRupee(f.balance)} Online'),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class HomeworkTab extends StatefulWidget {
  const HomeworkTab({super.key});

  @override
  State<HomeworkTab> createState() => _HomeworkTabState();
}

class _HomeworkTabState extends State<HomeworkTab> {
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      await ErpScope.of(context).loadStudentHomework();
    } catch (e) {
      if (mounted) _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final c = ErpColors.of(context);
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: TextButton(onPressed: _load, child: Text('Retry: $_error')));
    if (store.homework.isEmpty) return const Center(child: Text('No homework assigned yet.'));

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: store.homework.map((hw) {
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(child: Text(hw.title, style: const TextStyle(fontWeight: FontWeight.w700))),
                    StatusBadge(hw.submittedByMe ? 'SUBMITTED' : 'PENDING'),
                  ]),
                  const SizedBox(height: 4),
                  Text('${hw.subject} · Due ${hw.dueDate} · ${hw.teacherName}', style: TextStyle(color: c.muted, fontSize: 12)),
                  if (!hw.submittedByMe) ...[
                    const SizedBox(height: 10),
                    FilledButton.tonal(
                      onPressed: () async {
                        await store.submitHomework(hw.id);
                        if (context.mounted) showToast(context, 'Marked submitted');
                      },
                      child: const Text('Mark Submitted'),
                    ),
                  ],
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class MoreTab extends StatelessWidget {
  final ValueChanged<int> onSwitchTab;

  const MoreTab({super.key, required this.onSwitchTab});

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final items = [
      ('Exam Results', Icons.bar_chart, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ResultsScreen()))),
      ('Timetable', Icons.schedule, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TimetableScreen()))),
      ('Diary Remarks', Icons.menu_book, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const DiaryScreen()))),
      ('Leave Requests', Icons.event_busy, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LeaveScreen()))),
      ('Transport Bus', Icons.directions_bus, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TransportScreen()))),
      ('Library Books', Icons.local_library, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LibraryScreen()))),
      ('School Events', Icons.celebration, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const EventsScreen()))),
      ('Help Desk', Icons.support_agent, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const HelpDeskScreen()))),
      ('Notices', Icons.campaign, () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NoticesScreen()))),
    ];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        for (final it in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: AppCard(
              onTap: it.$3,
              child: Row(
                children: [
                  Icon(it.$2),
                  const SizedBox(width: 12),
                  Expanded(child: Text(it.$1, style: const TextStyle(fontWeight: FontWeight.w600))),
                  const Icon(Icons.chevron_right),
                ],
              ),
            ),
          ),
        const SizedBox(height: 12),
        OutlinedButton.icon(onPressed: store.signOut, icon: const Icon(Icons.logout), label: const Text('Sign Out')),
      ],
    );
  }
}
