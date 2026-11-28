import 'package:flutter/material.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../data/models.dart';
import '../state/erp_store.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import 'detail_screens.dart';

class HomeTab extends StatelessWidget {
  final ValueChanged<int> onSwitchTab;

  const HomeTab({super.key, required this.onSwitchTab});

  static const _dayShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final student = store.currentStudent!;
    final p = context.palette;

    final todayName = _dayShort[DateTime.now().weekday - 1];
    final todaySlots = store.studentTimetable
        .where((s) => s.day.toLowerCase().startsWith(todayName.toLowerCase()))
        .toList();
    final previewSlots =
        (todaySlots.isNotEmpty ? todaySlots : store.studentTimetable)
            .take(3)
            .toList();
    final nextClass = previewSlots.isNotEmpty
        ? previewSlots.first.subject
        : '—';

    final quickActions = [
      ('Attendance', Icons.calendar_month_rounded, () => onSwitchTab(1)),
      (
        'Results',
        Icons.bar_chart_rounded,
        () => _push(context, const ResultsScreen()),
      ),
      ('Homework', Icons.assignment_rounded, () => onSwitchTab(3)),
      (
        'Timetable',
        Icons.schedule_rounded,
        () => _push(context, const TimetableScreen()),
      ),
      ('Fees', Icons.account_balance_wallet_rounded, () => onSwitchTab(2)),
      (
        'Leave',
        Icons.event_busy_rounded,
        () => _push(context, const LeaveScreen()),
      ),
      (
        'Events',
        Icons.event_available_rounded,
        () => _push(context, const EventsScreen()),
      ),
      (
        'Diary',
        Icons.menu_book_rounded,
        () => _push(context, const DiaryScreen()),
      ),
      (
        'Transport',
        Icons.directions_bus_rounded,
        () => _push(context, const TransportScreen()),
      ),
      (
        'Library',
        Icons.local_library_rounded,
        () => _push(context, const LibraryScreen()),
      ),
      (
        'Help Desk',
        Icons.support_agent_rounded,
        () => _push(context, const HelpDeskScreen()),
      ),
      (
        'Notices',
        Icons.campaign_rounded,
        () => _push(context, const NoticesScreen()),
      ),
    ];

    // Hard constraint: Home NEVER displays fee due or paid amounts.
    return RefreshIndicator(
      onRefresh: store.loadStudentDashboard,
      child: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          HeroSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    if (store.schoolBranding != null) ...[
                      SchoolBrandAvatar(branding: store.schoolBranding, size: 36, inverted: true),
                      const SizedBox(width: AppSpacing.sm),
                    ],
                    Expanded(
                      child: Text(
                        store.schoolBranding?.displayName ?? store.schoolName,
                        style: context.text.titleSmall?.copyWith(color: p.heroText),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Hello, ${student.guardianName}',
                  style: context.text.headlineSmall?.copyWith(
                    color: p.heroText,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Adm ${student.admNo} · ${store.labels.unitTeacher}: ${student.classTeacherName}',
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
                  label: 'Attendance',
                  value: '${student.attendancePct}%',
                  trend: 'View log',
                  icon: Icons.check_circle_outline_rounded,
                  accentColor: p.success,
                  onTap: () => onSwitchTab(1),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: StatTile(
                  label: 'Homework',
                  value: '${store.pendingHomeworkCount}',
                  trend: 'Pending',
                  icon: Icons.assignment_late_outlined,
                  accentColor: store.pendingHomeworkCount > 0
                      ? p.warning
                      : p.success,
                  onTap: () => onSwitchTab(3),
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: StatTile(
                  label: 'Next Class',
                  value: nextClass,
                  trend: todayName,
                  icon: Icons.schedule_rounded,
                  accentColor: p.info,
                  onTap: () => _push(context, const TimetableScreen()),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xxl),
          SectionHeader(
            title: "Today's Timetable",
            actionLabel: 'See all',
            onAction: () => _push(context, const TimetableScreen()),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (previewSlots.isEmpty)
            AppCard(
              child: Text(
                'No classes scheduled yet.',
                style: context.text.bodyMedium?.copyWith(
                  color: p.textSecondary,
                ),
              ),
            )
          else
            for (final slot in previewSlots) ...[
              AppListTile(
                icon: Icons.schedule_rounded,
                title: slot.subject,
                subtitle:
                    '${slot.day} · ${slot.time}${slot.subtitle.isNotEmpty ? ' · ${slot.subtitle}' : ''}',
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
          const SizedBox(height: AppSpacing.lg),
          const SectionHeader(title: 'Quick Services'),
          const SizedBox(height: AppSpacing.sm),
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth < AppSizes.quickGridCompactWidth
                  ? 3
                  : 4;
              return GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: quickActions.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  mainAxisSpacing: AppSpacing.sm,
                  crossAxisSpacing: AppSpacing.sm,
                  childAspectRatio: AppSizes.quickGridAspectRatio,
                ),
                itemBuilder: (_, idx) {
                  final item = quickActions[idx];
                  return AppCard(
                    padding: const EdgeInsets.all(AppSpacing.sm),
                    onTap: item.$3,
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: AppSizes.quickTileIconBox - AppSpacing.xs,
                          height: AppSizes.quickTileIconBox - AppSpacing.xs,
                          decoration: BoxDecoration(
                            color: p.brandSoft,
                            borderRadius: AppRadius.input,
                          ),
                          child: Icon(
                            item.$2,
                            size: AppSizes.inlineIcon,
                            color: p.brandText,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Text(
                          item.$1,
                          style: context.text.bodySmall?.copyWith(
                            color: p.textPrimary,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                        ),
                      ],
                    ),
                  );
                },
              );
            },
          ),
          const SizedBox(height: AppSpacing.xxl),
          SectionHeader(
            title: 'Latest Notices',
            actionLabel: 'See all',
            onAction: () => _push(context, const NoticesScreen()),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (store.visibleNotices.isEmpty)
            AppCard(
              child: Text(
                'No notices posted yet.',
                style: context.text.bodyMedium?.copyWith(
                  color: p.textSecondary,
                ),
              ),
            )
          else
            for (final n in store.visibleNotices.take(3)) ...[
              AppCard(
                onTap: () => _push(context, const NoticesScreen()),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(n.title, style: context.text.titleSmall),
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        StatusChip(n.audience, compact: true),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      n.body,
                      style: context.text.bodySmall,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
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

  void _push(BuildContext context, Widget screen) {
    Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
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
  late DateTime _month;

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _month = DateTime(now.year, now.month);
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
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
    final p = context.palette;

    if (_loading) return const SkeletonLoader(itemCount: 4, showHero: true);
    if (_error != null) return ErrorState(message: _error!, onRetry: _load);

    final prefix = '${_month.year}-${_month.month.toString().padLeft(2, '0')}';
    final statusMap = <String, String>{};
    for (final rec in store.attendanceRecords) {
      final dt = rec['date'] ?? '';
      if (dt.isNotEmpty) statusMap[dt] = rec['status'] ?? '';
    }
    final monthEntries = store.attendanceRecords
        .where((r) => (r['date'] ?? '').startsWith(prefix))
        .toList();
    final present = monthEntries
        .where((r) => r['status']?.toUpperCase() == 'PRESENT')
        .length;
    final absent = monthEntries
        .where((r) => r['status']?.toUpperCase() == 'ABSENT')
        .length;
    final late = monthEntries
        .where((r) => r['status']?.toUpperCase() == 'LATE')
        .length;
    final pct = monthEntries.isEmpty
        ? (store.currentStudent?.attendancePct ?? 0)
        : ((present + late) * 100 / monthEntries.length).round();

    final absences = store.attendanceRecords
        .where(
          (r) => ['ABSENT', 'LATE'].contains((r['status'] ?? '').toUpperCase()),
        )
        .toList();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          AppCard(
            child: Row(
              children: [
                ProgressRing(
                  progress: pct / 100,
                  label: '$pct%',
                  size: AppSizes.progressRingLg,
                  color: pct >= 75 ? p.success : p.danger,
                ),
                const SizedBox(width: AppSpacing.lg),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Monthly Summary', style: context.text.titleMedium),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        monthEntries.isEmpty
                            ? 'Showing overall term average (${store.currentStudent?.attendancePct ?? 0}%)'
                            : '$present Present · $absent Absent · $late Late',
                        style: context.text.bodySmall,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          MonthCalendarGrid(
            month: _month,
            statusByDate: statusMap,
            onPrevMonth: () => setState(
              () => _month = DateTime(_month.year, _month.month - 1),
            ),
            onNextMonth: () => setState(
              () => _month = DateTime(_month.year, _month.month + 1),
            ),
          ),
          const SizedBox(height: AppSpacing.xxl),
          const SectionHeader(title: 'Absence & Late Log'),
          const SizedBox(height: AppSpacing.sm),
          if (store.attendanceRecords.isEmpty)
            const AppCard(
              child: EmptyState(
                icon: Icons.calendar_today_outlined,
                title: 'No attendance marked yet',
                message:
                    'Daily records will appear here once class attendance is submitted.',
              ),
            )
          else if (absences.isEmpty)
            AppCard(
              child: Row(
                children: [
                  Icon(
                    Icons.verified_rounded,
                    color: p.success,
                    size: AppSizes.inlineIcon,
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Text(
                      'Zero absences recorded in recent history.',
                      style: context.text.bodyMedium,
                    ),
                  ),
                ],
              ),
            )
          else
            for (final rec in absences) ...[
              AppListTile(
                icon: Icons.event_busy_rounded,
                iconColor: p.danger,
                title: formatIndianDate(rec['date'] ?? ''),
                trailing: StatusChip(rec['status'] ?? ''),
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
        ],
      ),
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
  bool _paying = false;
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
    setState(() {
      _loading = true;
      _error = null;
    });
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
      if (!mounted) return;
      _showPaymentResultDialog(
        success: true,
        title: 'Payment Verified',
        message:
            'Receipt $receiptNo has been generated and recorded against your account.',
      );
    } catch (e) {
      if (!mounted) return;
      _showPaymentResultDialog(
        success: false,
        title: 'Verification Failed',
        message: e.toString(),
      );
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  void _onPaymentError(PaymentFailureResponse res) {
    if (!mounted) return;
    setState(() => _paying = false);
    _showPaymentResultDialog(
      success: false,
      title: 'Payment Incomplete',
      message:
          res.message ?? 'Payment was cancelled or declined at the gateway.',
    );
  }

  void _showPaymentResultDialog({
    required bool success,
    required String title,
    required String message,
  }) {
    final p = context.palette;
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Row(
          children: [
            Icon(
              success
                  ? Icons.check_circle_rounded
                  : Icons.error_outline_rounded,
              color: success ? p.success : p.danger,
              size: AppSizes.inlineIcon,
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(child: Text(title, style: ctx.text.titleMedium)),
          ],
        ),
        content: Text(message, style: ctx.text.bodyMedium),
        actions: [
          FilledButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Done'),
          ),
        ],
      ),
    );
  }

  Future<void> _payOnline(FeeInvoice fee) async {
    if (_paying) return;
    setState(() => _paying = true);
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
        'prefill': {
          'name': st?.guardianName ?? '',
          'contact': st?.guardianPhone ?? '',
        },
        'theme': {'color': AppPalette.razorpayBrandHex},
      });
    } catch (e) {
      if (mounted) {
        setState(() => _paying = false);
        showAppSnackBar(context, e.toString(), isError: true);
      }
    }
  }

  void _openInvoiceSheet(FeeInvoice f, bool onlineEnabled) {
    showAppBottomSheet<void>(
      context: context,
      title: '${f.month} Invoice',
      builder: (ctx) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Due ${formatIndianDate(f.dueDate)}',
                style: ctx.text.bodySmall,
              ),
              StatusChip(f.status),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          InfoRow(label: 'Total Fee', value: formatRupee(f.total)),
          InfoRow(label: 'Amount Paid', value: formatRupee(f.paid)),
          InfoRow(
            label: 'Balance Due',
            value: formatRupee(f.balance),
            showDivider: f.payments.isNotEmpty,
          ),
          if (f.payments.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.sm),
            Text('Receipts', style: ctx.text.titleSmall),
            for (final pm in f.payments)
              InfoRow(
                label: '${pm.receiptNo} (${pm.mode})',
                value: formatRupee(pm.amount),
                showDivider: pm != f.payments.last,
              ),
          ],
          if (f.balance > 0 && onlineEnabled) ...[
            const SizedBox(height: AppSpacing.lg),
            PrimaryButton(
              label: 'Pay ${formatRupee(f.balance)} Now',
              loading: _paying,
              icon: Icons.lock_outline_rounded,
              onPressed: () {
                Navigator.pop(ctx);
                _payOnline(f);
              },
            ),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;

    if (_loading) return const SkeletonLoader(itemCount: 4, showHero: true);
    if (_error != null) return ErrorState(message: _error!, onRetry: _load);
    if (store.fees.isEmpty) {
      return EmptyState(
        icon: Icons.receipt_long_outlined,
        title: 'No fee invoices issued',
        message: 'Invoices published by your school office will appear here.',
        actionLabel: 'Refresh',
        onAction: _load,
      );
    }

    final totalDue = store.fees.fold<int>(0, (sum, f) => sum + f.balance);
    final totalPaid = store.fees.fold<int>(0, (sum, f) => sum + f.paid);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: AppSpacing.screenPadding(context),
        children: [
          Row(
            children: [
              Expanded(
                child: StatTile(
                  label: 'Total Due',
                  value: formatRupee(totalDue),
                  trend: totalDue == 0 ? 'All cleared' : 'Payable online',
                  icon: Icons.account_balance_wallet_outlined,
                  accentColor: totalDue > 0 ? p.danger : p.success,
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: StatTile(
                  label: 'Total Paid',
                  value: formatRupee(totalPaid),
                  trend:
                      '${store.fees.where((f) => f.paid > 0).length} receipts',
                  icon: Icons.check_circle_outline_rounded,
                  accentColor: p.success,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xxl),
          const SectionHeader(title: 'Fee Invoices'),
          const SizedBox(height: AppSpacing.sm),
          for (final f in store.fees) ...[
            AppCard(
              onTap: () => _openInvoiceSheet(f, store.onlinePaymentsEnabled),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(f.month, style: context.text.titleMedium),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      StatusChip(f.status),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  InfoRow(
                    label: 'Total / Paid',
                    value: '${formatRupee(f.total)} / ${formatRupee(f.paid)}',
                  ),
                  InfoRow(
                    label: 'Balance Due',
                    value: formatRupee(f.balance),
                    showDivider:
                        f.payments.isNotEmpty ||
                        (f.balance > 0 && store.onlinePaymentsEnabled),
                  ),
                  for (final pm in f.payments)
                    InfoRow(
                      label: 'Receipt ${pm.receiptNo} (${pm.mode})',
                      value: formatRupee(pm.amount),
                      showDivider: false,
                    ),
                  if (f.balance > 0 && store.onlinePaymentsEnabled) ...[
                    const SizedBox(height: AppSpacing.md),
                    PrimaryButton(
                      label: 'Pay ${formatRupee(f.balance)} Now',
                      loading: _paying,
                      onPressed: () => _payOnline(f),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.md),
          ],
        ],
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
    setState(() {
      _loading = true;
      _error = null;
    });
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
    if (_loading) return const SkeletonLoader(itemCount: 4);
    if (_error != null) return ErrorState(message: _error!, onRetry: _load);
    if (store.homework.isEmpty) {
      return EmptyState(
        icon: Icons.assignment_turned_in_outlined,
        title: 'No homework assigned yet',
        message: 'Assignments published by teachers will show up here.',
        actionLabel: 'Refresh',
        onAction: _load,
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: AppSpacing.screenPadding(context),
        itemCount: store.homework.length,
        separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
        itemBuilder: (_, idx) {
          final hw = store.homework[idx];
          return AppCard(
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => HomeworkDetailScreen(item: hw)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    SubjectTag(hw.subject),
                    const Spacer(),
                    StatusChip(hw.submittedByMe ? 'SUBMITTED' : 'PENDING'),
                  ],
                ),
                const SizedBox(height: AppSpacing.sm),
                Text(hw.title, style: context.text.titleSmall),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Due ${formatIndianDate(hw.dueDate)}${hw.teacherName.isNotEmpty ? ' · ${hw.teacherName}' : ''}',
                  style: context.text.bodySmall,
                ),
                if (!hw.submittedByMe) ...[
                  const SizedBox(height: AppSpacing.md),
                  SecondaryButton(
                    label: 'Mark Submitted',
                    icon: Icons.done_rounded,
                    onPressed: () async {
                      await store.submitHomework(hw.id);
                      if (context.mounted) {
                        showAppSnackBar(
                          context,
                          'Homework marked as submitted',
                        );
                      }
                    },
                  ),
                ],
              ],
            ),
          );
        },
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

    void push(Widget screen) =>
        Navigator.push(context, MaterialPageRoute(builder: (_) => screen));

    return ListView(
      padding: AppSpacing.screenPadding(context),
      children: [
        const SectionHeader(title: 'Academics'),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.bar_chart_rounded,
          title: 'Exam Results',
          subtitle: 'Report cards & subject scores',
          onTap: () => push(const ResultsScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.schedule_rounded,
          title: 'Timetable',
          subtitle: 'Weekly Mon–Sat class schedule',
          onTap: () => push(const TimetableScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.menu_book_rounded,
          title: 'Diary Remarks',
          subtitle: 'Notes from class teachers',
          onTap: () => push(const DiaryScreen()),
        ),
        const SizedBox(height: AppSpacing.xxl),
        const SectionHeader(title: 'Campus & Support'),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.event_busy_rounded,
          title: 'Leave Requests',
          subtitle: 'Apply & track approvals',
          onTap: () => push(const LeaveScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.directions_bus_rounded,
          title: 'Transport Bus',
          subtitle: 'Route, driver & stops',
          onTap: () => push(const TransportScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.local_library_rounded,
          title: 'Library Books',
          subtitle: 'Issued books & return dates',
          onTap: () => push(const LibraryScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.event_available_rounded,
          title: 'School Events',
          subtitle: 'Holidays, PTMs & exams',
          onTap: () => push(const EventsScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.campaign_rounded,
          title: 'Notices',
          subtitle: 'School circulars',
          onTap: () => push(const NoticesScreen()),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.support_agent_rounded,
          title: 'Help Desk',
          subtitle: 'Contact school office',
          onTap: () => push(const HelpDeskScreen()),
        ),
        const SizedBox(height: AppSpacing.xxl),
        const SectionHeader(title: 'Account'),
        const SizedBox(height: AppSpacing.sm),
        AppListTile(
          icon: Icons.person_outline_rounded,
          title: 'Profile & Settings',
          subtitle: 'Theme, student details & password',
          onTap: () => push(const ProfileScreen()),
        ),
        const SizedBox(height: AppSpacing.lg),
        SecondaryButton(
          label: 'Sign Out',
          icon: Icons.logout_rounded,
          onPressed: () async {
            final ok = await showConfirmDialog(
              context: context,
              title: 'Sign out?',
              message: 'You will return to the Edunoxis sign-in screen.',
              confirmLabel: 'Sign Out',
              destructive: true,
            );
            if (ok) {
              await store.signOut();
            }
          },
        ),
        const SizedBox(height: AppSpacing.lg),
        const PoweredByEdunoxis(),
      ],
    );
  }
}
