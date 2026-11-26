import 'package:flutter/material.dart';
import '../data/seed_data.dart';
import '../services/api_client.dart';

class AttendanceDaySummary {
  final String dateIso;
  final String dateLabel;
  final int presentCount;
  final int absentCount;
  final int totalCount;
  final Map<int, String> marks;

  const AttendanceDaySummary({
    required this.dateIso,
    required this.dateLabel,
    required this.presentCount,
    required this.absentCount,
    required this.totalCount,
    required this.marks,
  });

  int get pct => totalCount == 0 ? 0 : ((presentCount / totalCount) * 100).round();
}

/// Reactive application store supporting both Student/Parent and Teacher workflows
/// with live multi-tenant backend integration and offline demo fallback.
class ErpStore extends ChangeNotifier {
  final ErpApiClient _api = ErpApiClient();
  ThemeMode _themeMode = ThemeMode.light;
  String _schoolCode = 'SVM-01';
  String _activeSchoolName = schoolName;
  Student? _currentStudent;
  TeacherUser? _currentTeacher;

  List<FeeRecord> _fees = List.of(seedFees);
  List<HomeworkItem> _homework = List.of(seedHomework);
  List<DiaryNote> _diary = List.of(seedDiary);
  List<LeaveRequest> _leaves = List.of(seedLeaves);
  List<HelpDeskTicket> _tickets = List.of(seedTickets);
  final List<StaffLeaveItem> _staffLeaves = [
    const StaffLeaveItem(
      id: 1,
      teacherName: 'Rajni Gupta',
      type: 'Casual',
      from: '10 Nov 2026',
      to: '10 Nov 2026',
      status: 'Approved',
    ),
  ];
  final Map<String, Map<int, String>> _classAttendance = {};
  final Map<String, Map<int, int>> _teacherMarks = {};

  ErpStore() {
    _seedPreviousAttendance();
  }

  static String formatDateIso(DateTime d) {
    final y = d.year.toString().padLeft(4, '0');
    final m = d.month.toString().padLeft(2, '0');
    final day = d.day.toString().padLeft(2, '0');
    return '$y-$m-$day';
  }

  static String formatDateLabel(String iso) {
    final dt = DateTime.tryParse(iso);
    if (dt == null) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${dt.day.toString().padLeft(2, '0')} ${months[dt.month - 1]} ${dt.year}';
  }

  static String get todayIso => formatDateIso(DateTime.now());

  void _seedPreviousAttendance() {
    final now = DateTime.now();
    final recentSchoolDays = <String>[];
    var offset = 1;
    while (recentSchoolDays.length < 4 && offset < 12) {
      final candidate = now.subtract(Duration(days: offset));
      if (candidate.weekday != DateTime.sunday) {
        recentSchoolDays.add(formatDateIso(candidate));
      }
      offset++;
    }
    final allClasses = seedClassRoster.map((s) => s.cls).toSet();
    for (final cls in allClasses) {
      final roster = seedClassRoster.where((s) => s.cls == cls).toList();
      for (var dIdx = 0; dIdx < recentSchoolDays.length; dIdx++) {
        final dateIso = recentSchoolDays[dIdx];
        final marks = <int, String>{};
        for (var i = 0; i < roster.length; i++) {
          final isAbsent = (roster[i].id + dIdx) % 7 == 0;
          marks[roster[i].id] = isAbsent ? 'Absent' : 'Present';
        }
        _classAttendance['$cls|$dateIso'] = marks;
      }
    }
  }

  ThemeMode get themeMode => _themeMode;
  bool get isDark => _themeMode == ThemeMode.dark;
  String get schoolCode => _schoolCode;
  String get activeSchoolName => _activeSchoolName;
  String get apiBaseUrl => _api.baseUrl;
  String? get authToken => _api.authToken;
  Student? get currentStudent => _currentStudent;
  TeacherUser? get currentTeacher => _currentTeacher;
  bool get isAuthenticated => _currentStudent != null;
  bool get isTeacherAuthenticated => _currentTeacher != null;

  void setApiBaseUrl(String url) {
    final trimmed = url.trim();
    if (trimmed.isNotEmpty) {
      _api.baseUrl = trimmed.endsWith('/') ? trimmed.substring(0, trimmed.length - 1) : trimmed;
      notifyListeners();
    }
  }

  void toggleTheme() {
    _themeMode = isDark ? ThemeMode.light : ThemeMode.dark;
    notifyListeners();
  }

  /// Requests a Redis-backed SMS OTP from the backend API (graceful offline demo fallback).
  Future<({String? error, String? demoOtp})> sendOtpRemote(String schoolCodeInput, String phone) async {
    final cleanPhone = phone.trim();
    final cleanCode = schoolCodeInput.trim().isEmpty ? 'SVM-01' : schoolCodeInput.trim().toUpperCase();
    if (cleanPhone.length < 5) {
      return (error: 'Please enter a valid mobile number', demoOtp: null);
    }
    _schoolCode = cleanCode;
    try {
      final res = await _api.sendStudentOtp(schoolCode: cleanCode, phone: cleanPhone);
      return (error: null, demoOtp: res['demoOtp'] as String?);
    } on ApiException catch (e) {
      return (error: e.message, demoOtp: null);
    } catch (_) {
      return (error: null, demoOtp: '1234');
    }
  }

  /// Authenticates a Parent/Student against live `/public/auth/login/student` with offline fallback.
  Future<String?> signInRemote(String schoolCodeInput, String phone, String otp) async {
    final cleanCode = schoolCodeInput.trim().isEmpty ? 'SVM-01' : schoolCodeInput.trim().toUpperCase();
    final cleanPhone = phone.trim();
    final cleanOtp = otp.trim();
    if (cleanPhone.length < 5) return 'Please enter a valid mobile number';

    _schoolCode = cleanCode;
    try {
      final res = await _api.loginStudent(schoolCode: cleanCode, phone: cleanPhone, otp: cleanOtp);
      _api.authToken = res['token'] as String?;
      final schoolMap = res['school'] as Map<String, dynamic>?;
      if (schoolMap?['name'] is String) _activeSchoolName = schoolMap!['name'] as String;
      final stuMap = res['student'] as Map<String, dynamic>?;
      final matched = seedStudents.firstWhere(
        (s) => s.admNo == stuMap?['admNo'] || s.phone == cleanPhone,
        orElse: () => seedStudents.first,
      );
      _currentTeacher = null;
      _currentStudent = matched;
      notifyListeners();
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (_) {
      return signIn(cleanPhone, cleanOtp);
    }
  }

  /// Authenticates a Teacher against live `/public/auth/login/teacher` with offline fallback.
  Future<String?> signInTeacherRemote(String schoolCodeInput, String username, String password) async {
    final cleanCode = schoolCodeInput.trim().isEmpty ? 'SVM-01' : schoolCodeInput.trim().toUpperCase();
    _schoolCode = cleanCode;
    try {
      final res = await _api.loginTeacher(schoolCode: cleanCode, username: username.trim(), password: password);
      _api.authToken = res['token'] as String?;
      final schoolMap = res['school'] as Map<String, dynamic>?;
      if (schoolMap?['name'] is String) _activeSchoolName = schoolMap!['name'] as String;
      final idx = seedTeachers.indexWhere(
        (t) => t.username.toLowerCase() == username.trim().toLowerCase(),
      );
      _currentStudent = null;
      _currentTeacher = idx >= 0 ? seedTeachers[idx] : seedTeachers.first;
      notifyListeners();
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (_) {
      return signInTeacher(username, password);
    }
  }

  /// Queries backend `/public/auth/config` to inspect Google OAuth availability.
  Future<Map<String, dynamic>?> fetchAuthConfig() async {
    try {
      return await _api.fetchAuthConfig();
    } catch (_) {
      return null;
    }
  }

  /// Verifies a Google ID token against `/public/auth/google`.
  Future<String?> signInWithGoogleTokenRemote(String idToken, {String? schoolCodeInput}) async {
    try {
      final res = await _api.loginWithGoogleIdToken(idToken: idToken, schoolCode: schoolCodeInput);
      _api.authToken = res['token'] as String?;
      final userMap = res['user'] as Map<String, dynamic>?;
      final role = (userMap?['role'] as String?) ?? '';
      if (role == 'TEACHER') {
        _currentStudent = null;
        _currentTeacher = seedTeachers.first;
      } else {
        _currentTeacher = null;
        _currentStudent = seedStudents.first;
      }
      notifyListeners();
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (_) {
      return 'Unable to reach backend API at ${_api.baseUrl}';
    }
  }

  /// Authenticate a parent/student using registered phone number and demo OTP `1234`.
  String? signIn(String phone, String otp) {
    if (phone.trim().length < 5) {
      return 'Please enter a valid mobile number';
    }
    if (otp.trim() != '1234') {
      return 'Invalid OTP. Use demo OTP: 1234';
    }
    final matched = seedStudents.firstWhere(
      (s) => s.phone == phone.trim(),
      orElse: () => seedStudents.first,
    );
    _currentTeacher = null;
    _currentStudent = matched;
    notifyListeners();
    return null;
  }

  /// Authenticate a teacher using login ID and password.
  String? signInTeacher(String username, String password) {
    final idx = seedTeachers.indexWhere(
      (t) => t.username.toLowerCase() == username.trim().toLowerCase() && t.password == password,
    );
    if (idx == -1) {
      return 'Invalid Teacher Login ID or Password';
    }
    _currentStudent = null;
    _currentTeacher = seedTeachers[idx];
    notifyListeners();
    return null;
  }

  void signOut() {
    _api.authToken = null;
    _currentStudent = null;
    _currentTeacher = null;
    notifyListeners();
  }

  // ---------- Student / Parent Getters & Actions ----------
  FeeRecord get myFee {
    final s = _currentStudent!;
    return _fees.firstWhere(
      (f) => f.studentId == s.id,
      orElse: () => FeeRecord(
        id: s.id,
        studentId: s.id,
        month: 'November 2026',
        total: 4500,
        paid: 0,
        status: 'Due',
        due: '10 Nov 2026',
        mode: '-',
        receiptNo: '',
      ),
    );
  }

  List<HomeworkItem> get myHomework {
    final cls = _currentStudent!.cls;
    return _homework.where((h) => h.cls == cls).toList();
  }

  int get pendingHomeworkCount => myHomework.where((h) => h.status != 'Submitted').length;

  List<DiaryNote> get myDiary {
    final cls = _currentStudent!.cls;
    return _diary.where((d) => d.cls == cls).toList();
  }

  List<LeaveRequest> get myLeaves {
    final id = _currentStudent!.id;
    return _leaves.where((l) => l.studentId == id).toList();
  }

  TransportRoute get myRoute {
    final rid = _currentStudent!.routeId;
    return seedRoutes.firstWhere((r) => r.id == rid, orElse: () => seedRoutes.first);
  }

  List<LibraryBook> get myLibraryBooks {
    final id = _currentStudent!.id;
    return seedLibrary.where((b) => b.studentId == id).toList();
  }

  List<HelpDeskTicket> get myTickets {
    final id = _currentStudent!.id;
    return _tickets.where((t) => t.studentId == id).toList();
  }

  List<NoticeItem> get visibleNotices =>
      seedNotices.where((n) => n.audience != 'Staff').toList();

  ExamResult resultFor(String exam) {
    final marks = seedExamMarks[exam] ?? seedExamMarks['Half Yearly']!;
    final total = marks.reduce((a, b) => a + b);
    final pct = ((total / (subjects.length * 100)) * 100).round();
    final grade = pct >= 90
        ? 'A+'
        : pct >= 80
            ? 'A'
            : pct >= 70
                ? 'B+'
                : pct >= 60
                    ? 'B'
                    : 'C';
    return ExamResult(exam: exam, marks: marks, total: total, pct: pct, grade: grade);
  }

  FeeRecord payCurrentFee(String mode) {
    final fee = myFee;
    final updated = fee.copyWith(
      paid: fee.total,
      status: 'Paid',
      mode: mode,
      receiptNo: fee.receiptNo.isEmpty ? 'RCP-${2700 + fee.studentId}' : fee.receiptNo,
    );
    _fees = _fees.map((f) => f.studentId == fee.studentId ? updated : f).toList();
    notifyListeners();
    return updated;
  }

  void submitHomework(int assignmentId) {
    _homework = _homework
        .map((h) => h.id == assignmentId ? h.copyWith(status: 'Submitted') : h)
        .toList();
    notifyListeners();
  }

  void applyLeave({required String from, required String to, required String reason}) {
    _leaves = [
      LeaveRequest(
        id: DateTime.now().millisecondsSinceEpoch,
        studentId: _currentStudent!.id,
        from: from,
        to: to.isEmpty ? from : to,
        reason: reason.trim(),
        status: 'Pending',
      ),
      ..._leaves,
    ];
    notifyListeners();
  }

  void submitTicket(String subject) {
    _tickets = [
      HelpDeskTicket(
        id: DateTime.now().millisecondsSinceEpoch,
        studentId: _currentStudent!.id,
        subject: subject.trim(),
        status: 'Open',
        reply: '',
      ),
      ..._tickets,
    ];
    notifyListeners();
  }

  // ---------- Teacher Getters & Actions ----------
  List<ClassStudent> rosterFor(String cls) =>
      seedClassRoster.where((s) => s.cls == cls).toList();

  Map<int, String> attendanceFor(String cls, [String? dateIso]) {
    final key = '$cls|${dateIso ?? todayIso}';
    return _classAttendance[key] ?? const {};
  }

  bool hasSavedAttendance(String cls, [String? dateIso]) {
    final key = '$cls|${dateIso ?? todayIso}';
    return _classAttendance.containsKey(key);
  }

  void saveClassAttendance(String cls, Map<int, String> marks, {String? dateIso}) {
    final targetDate = dateIso ?? todayIso;
    _classAttendance['$cls|$targetDate'] = Map.of(marks);
    notifyListeners();
  }

  List<AttendanceDaySummary> attendanceHistoryFor(String cls) {
    final prefix = '$cls|';
    final items = <AttendanceDaySummary>[];
    for (final entry in _classAttendance.entries) {
      if (!entry.key.startsWith(prefix)) continue;
      final dateIso = entry.key.substring(prefix.length);
      final marks = entry.value;
      final present = marks.values.where((v) => v == 'Present').length;
      final absent = marks.values.where((v) => v == 'Absent').length;
      items.add(
        AttendanceDaySummary(
          dateIso: dateIso,
          dateLabel: formatDateLabel(dateIso),
          presentCount: present,
          absentCount: absent,
          totalCount: marks.length,
          marks: Map.unmodifiable(marks),
        ),
      );
    }
    items.sort((a, b) => b.dateIso.compareTo(a.dateIso));
    return items;
  }

  List<HomeworkItem> get teacherHomework {
    final classes = _currentTeacher!.assignedClasses;
    return _homework.where((h) => classes.contains(h.cls)).toList();
  }

  void publishHomework({required String cls, required String title, required String due}) {
    final t = _currentTeacher!;
    _homework = [
      HomeworkItem(
        id: DateTime.now().millisecondsSinceEpoch,
        title: title.trim(),
        subject: t.subject,
        cls: cls,
        teacher: t.name,
        due: due.isEmpty ? '30 Nov 2026' : due,
        status: 'Pending',
      ),
      ..._homework,
    ];
    notifyListeners();
  }

  int markFor(String exam, String cls, int studentId) {
    final key = '$exam|$cls';
    return _teacherMarks[key]?[studentId] ?? (72 + (studentId % 23));
  }

  void saveClassMarks(String exam, String cls, Map<int, int> scores) {
    _teacherMarks['$exam|$cls'] = Map.of(scores);
    notifyListeners();
  }

  List<DiaryNote> get teacherDiary {
    final classes = _currentTeacher!.assignedClasses;
    return _diary.where((d) => classes.contains(d.cls)).toList();
  }

  void sendDiaryNote({required String cls, required String text}) {
    final t = _currentTeacher!;
    _diary = [
      DiaryNote(
        id: DateTime.now().millisecondsSinceEpoch,
        cls: cls,
        teacher: t.name,
        subject: t.subject,
        text: text.trim(),
        date: todayLabel,
      ),
      ..._diary,
    ];
    notifyListeners();
  }

  List<StaffLeaveItem> get myStaffLeaves =>
      _staffLeaves.where((l) => l.teacherName == _currentTeacher!.name).toList();

  void applyTeacherLeave({required String type, required String from, required String to}) {
    _staffLeaves.insert(
      0,
      StaffLeaveItem(
        id: DateTime.now().millisecondsSinceEpoch,
        teacherName: _currentTeacher!.name,
        type: type,
        from: from,
        to: to.isEmpty ? from : to,
        status: 'Pending',
      ),
    );
    notifyListeners();
  }

  List<LeaveRequest> get classTeacherStudentLeaves {
    final ct = _currentTeacher!.classTeacherOf;
    if (ct.isEmpty) return [];
    final allowedIds = seedStudents.where((s) => ct.contains(s.cls)).map((s) => s.id).toSet();
    return _leaves.where((l) => allowedIds.contains(l.studentId)).toList();
  }

  void updateStudentLeaveStatus(int leaveId, String status) {
    _leaves = _leaves
        .map((l) => l.id == leaveId
            ? LeaveRequest(id: l.id, studentId: l.studentId, from: l.from, to: l.to, reason: l.reason, status: status)
            : l)
        .toList();
    notifyListeners();
  }
}

class ErpScope extends InheritedNotifier<ErpStore> {
  const ErpScope({super.key, required ErpStore store, required super.child})
      : super(notifier: store);

  static ErpStore of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<ErpScope>();
    assert(scope != null, 'ErpScope not found in widget tree');
    return scope!.notifier!;
  }
}
