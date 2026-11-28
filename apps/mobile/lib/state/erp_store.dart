import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../data/models.dart';
import '../services/api_client.dart';

class ErpStore extends ChangeNotifier {
  static const _tokenKey = 'edunoxis_auth_token';
  static const _roleKey = 'edunoxis_auth_role';
  static const _schoolKey = 'edunoxis_school_name';
  static const _brandingKey = 'edunoxis_school_branding';

  final ErpApiClient api;
  final FlutterSecureStorage? _storage;
  final Map<String, SchoolBranding> _publicBrandingCache = {};

  ThemeMode _themeMode = ThemeMode.light;
  bool _restoring = false;
  bool _mustChangePassword = false;
  bool _showBrandSplash = false;
  String? _role;
  String _userName = '';
  String _schoolName = '';
  SchoolBranding? _branding;
  String? _error;

  // Student state
  StudentProfile? _student;
  List<SiblingSummary> _children = [];
  int _pendingHomeworkCount = 0;
  List<NoticeItem> _studentNotices = [];
  List<PeriodSlot> _studentTimetable = [];
  List<Map<String, String>> _attendanceRecords = [];
  List<FeeInvoice> _fees = [];
  bool _onlinePaymentsEnabled = false;
  String? _razorpayKeyId;
  List<HomeworkItem> _homework = [];
  List<ExamResult> _results = [];
  List<DiaryNote> _diary = [];
  List<LeaveRequest> _leaves = [];
  List<LibraryIssue> _library = [];
  List<SchoolEvent> _events = [];
  List<HelpDeskTicket> _tickets = [];

  // Teacher state
  List<TeacherAllocation> _allocations = [];
  List<ClassSectionSummary> _classTeacherClasses = [];
  final Map<String, List<ClassStudent>> _studentsByClass = {};
  final Map<String, List<AttendanceDayHistory>> _attHistoryByClass = {};
  List<HomeworkItem> _teacherHomework = [];
  List<DiaryNote> _teacherDiary = [];
  List<PeriodSlot> _teacherTimetable = [];
  List<LeaveRequest> _myLeaves = [];
  List<LeaveRequest> _studentLeaves = [];
  List<NoticeItem> _teacherNotices = [];

  ErpStore({ErpApiClient? apiClient, bool persistSession = true})
      : api = apiClient ?? ErpApiClient(),
        _storage = persistSession ? const FlutterSecureStorage() : null {
    api.onUnauthorized = () {
      _clearSession();
    };
    api.onPasswordChangeRequired = () {
      _mustChangePassword = true;
      notifyListeners();
    };
  }

  ThemeMode get themeMode => _themeMode;
  bool get isDark => _themeMode == ThemeMode.dark;
  bool get isRestoring => _restoring;
  bool get mustChangePassword => _mustChangePassword;
  String? get error => _error;
  String get userName => _userName;
  String get schoolName => _branding?.displayName ?? _schoolName;
  SchoolBranding? get schoolBranding => _branding;
  BrandLabels get labels => _branding?.labels ?? BrandLabels.defaults;
  bool get showBrandSplash => _showBrandSplash;
  Color? get brandAccentColor {
    final val = SchoolBranding.parseAccessibleColorValue(_branding?.brandColor);
    return val != null ? Color(val) : null;
  }

  void dismissBrandSplash() {
    if (!_showBrandSplash) return;
    _showBrandSplash = false;
    notifyListeners();
  }

  bool get isAuthenticated => api.authToken != null && _role == 'STUDENT_PARENT';
  bool get isTeacherAuthenticated => api.authToken != null && _role == 'TEACHER';

  StudentProfile? get currentStudent => _student;
  List<SiblingSummary> get children => _children;
  int get pendingHomeworkCount => _pendingHomeworkCount;
  List<NoticeItem> get visibleNotices => _studentNotices;
  List<PeriodSlot> get studentTimetable => _studentTimetable;
  List<Map<String, String>> get attendanceRecords => _attendanceRecords;
  List<FeeInvoice> get fees => _fees;
  bool get onlinePaymentsEnabled => _onlinePaymentsEnabled;
  String? get razorpayKeyId => _razorpayKeyId;
  List<HomeworkItem> get homework => _homework;
  List<ExamResult> get results => _results;
  List<DiaryNote> get diary => _diary;
  List<LeaveRequest> get leaves => _leaves;
  List<LibraryIssue> get library => _library;
  List<SchoolEvent> get events => _events;
  List<HelpDeskTicket> get tickets => _tickets;

  List<TeacherAllocation> get allocations => _allocations;
  List<ClassSectionSummary> get classTeacherClasses => _classTeacherClasses;
  List<ClassSectionSummary> get allTeacherClasses {
    final map = <String, ClassSectionSummary>{};
    for (final c in _classTeacherClasses) {
      map[c.id] = c;
    }
    for (final a in _allocations) {
      map.putIfAbsent(
        a.classId,
        () => ClassSectionSummary(id: a.classId, name: a.className, studentCount: a.studentCount),
      );
    }
    return map.values.toList();
  }

  List<ClassStudent> rosterForClass(String classId) => _studentsByClass[classId] ?? const [];
  List<AttendanceDayHistory> historyForClass(String classId) => _attHistoryByClass[classId] ?? const [];
  List<HomeworkItem> get teacherHomework => _teacherHomework;
  List<DiaryNote> get teacherDiary => _teacherDiary;
  List<PeriodSlot> get teacherTimetable => _teacherTimetable;
  List<LeaveRequest> get myLeaves => _myLeaves;
  List<LeaveRequest> get studentLeaves => _studentLeaves;
  List<NoticeItem> get teacherNotices => _teacherNotices;

  static String get todayIso {
    final ist = DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30));
    return ist.toIso8601String().substring(0, 10);
  }

  void toggleTheme() {
    _themeMode = isDark ? ThemeMode.light : ThemeMode.dark;
    notifyListeners();
  }

  void setThemeMode(ThemeMode mode) {
    if (_themeMode == mode) return;
    _themeMode = mode;
    notifyListeners();
  }

  Future<void> _writeSecure(String key, String? val) async {
    final s = _storage;
    if (s == null) return;
    try {
      if (val == null) {
        await s.delete(key: key);
      } else {
        await s.write(key: key, value: val);
      }
    } on MissingPluginException {
      // Widget test environment without platform secure storage channel
    } catch (_) {
      // Ignore storage failures safely
    }
  }

  Future<String?> _readSecure(String key) async {
    final s = _storage;
    if (s == null) return null;
    try {
      return await s.read(key: key);
    } on MissingPluginException {
      return null;
    } catch (_) {
      return null;
    }
  }

  Future<void> _setBranding(Map<String, dynamic>? schoolMap) async {
    if (schoolMap == null) return;
    final parsed = SchoolBranding.fromJson(schoolMap);
    _branding = parsed;
    _schoolName = parsed.displayName;
    if (parsed.code.isNotEmpty) {
      _publicBrandingCache[parsed.code.toUpperCase()] = parsed;
    }
    final encoded = jsonEncode(parsed.toJson());
    await _writeSecure(_schoolKey, parsed.displayName);
    await _writeSecure(_brandingKey, encoded);
    if (parsed.code.isNotEmpty) {
      await _writeSecure('edunoxis_brand_cache_${parsed.code.toUpperCase()}', encoded);
    }
  }

  Future<SchoolBranding?> lookupPublicBranding(String rawCode) async {
    final code = rawCode.trim().toUpperCase();
    if (code.length < 3) return null;
    if (_publicBrandingCache.containsKey(code)) {
      return _publicBrandingCache[code];
    }
    try {
      final res = await api.fetchPublicSchoolBranding(code);
      final raw = res['branding'];
      if (raw is Map<String, dynamic>) {
        final b = SchoolBranding.fromJson(raw);
        _publicBrandingCache[code] = b;
        await _writeSecure('edunoxis_brand_cache_$code', jsonEncode(b.toJson()));
        return b;
      }
    } catch (_) {
      final cachedRaw = await _readSecure('edunoxis_brand_cache_$code');
      if (cachedRaw != null && cachedRaw.isNotEmpty) {
        try {
          final decoded = jsonDecode(cachedRaw);
          if (decoded is Map<String, dynamic>) {
            final b = SchoolBranding.fromJson(decoded);
            _publicBrandingCache[code] = b;
            return b;
          }
        } catch (_) {}
      }
    }
    return null;
  }

  Future<void> restoreSession() async {
    _restoring = true;
    notifyListeners();
    try {
      final token = await _readSecure(_tokenKey);
      if (token == null || token.isEmpty) {
        _restoring = false;
        notifyListeners();
        return;
      }
      final cachedBrandRaw = await _readSecure(_brandingKey);
      if (cachedBrandRaw != null && cachedBrandRaw.isNotEmpty) {
        try {
          final decoded = jsonDecode(cachedBrandRaw);
          if (decoded is Map<String, dynamic>) {
            _branding = SchoolBranding.fromJson(decoded);
            _schoolName = _branding!.displayName;
          }
        } catch (_) {}
      }
      api.authToken = token;
      final me = await api.getMe();
      final user = me['user'] as Map<String, dynamic>?;
      if (user == null) {
        await _clearSession();
        return;
      }
      _role = user['role']?.toString();
      _userName = user['name']?.toString() ?? '';
      if (user['school'] is Map<String, dynamic>) {
        await _setBranding(user['school'] as Map<String, dynamic>);
      } else {
        _schoolName = (await _readSecure(_schoolKey))?.toString() ?? _schoolName;
      }
      _mustChangePassword = user['mustChangePassword'] == true;
      if (!_mustChangePassword) {
        if (_role == 'STUDENT_PARENT') await loadStudentDashboard();
        if (_role == 'TEACHER') await loadTeacherWorkspace();
      }
    } catch (_) {
      await _clearSession();
    } finally {
      _restoring = false;
      notifyListeners();
    }
  }

  Future<void> _applyAuthPayload(Map<String, dynamic> res) async {
    final token = res['token']?.toString();
    final user = res['user'] as Map<String, dynamic>?;
    final school = res['school'] as Map<String, dynamic>?;
    if (token == null || user == null) throw const ApiException(500, 'Malformed session response');

    api.authToken = token;
    _role = user['role']?.toString();
    _userName = user['name']?.toString() ?? '';
    _mustChangePassword = user['mustChangePassword'] == true;
    _error = null;
    if (school != null) {
      await _setBranding(school);
      _showBrandSplash = !_mustChangePassword;
    } else {
      _schoolName = '';
      _branding = null;
      _showBrandSplash = false;
    }

    await _writeSecure(_tokenKey, token);
    await _writeSecure(_roleKey, _role);

    if (!_mustChangePassword) {
      if (_role == 'STUDENT_PARENT') await loadStudentDashboard();
      if (_role == 'TEACHER') await loadTeacherWorkspace();
    }
    notifyListeners();
  }

  Future<Map<String, dynamic>?> fetchAuthConfig() async {
    try {
      return await api.fetchAuthConfig();
    } catch (_) {
      return null;
    }
  }

  Future<({String? demoOtp, String? error})> sendOtpRemote(String schoolCode, String phone) async {
    try {
      final res = await api.sendStudentOtp(schoolCode: schoolCode.trim().toUpperCase(), phone: phone.trim());
      return (demoOtp: res['demoOtp']?.toString(), error: null);
    } on ApiException catch (e) {
      return (demoOtp: null, error: e.message);
    } catch (_) {
      return (demoOtp: null, error: 'Could not send OTP.');
    }
  }

  Future<String?> signInRemote(String schoolCode, String phone, String otp) async {
    try {
      final res = await api.loginStudent(schoolCode: schoolCode.trim().toUpperCase(), phone: phone.trim(), otp: otp.trim());
      await _applyAuthPayload(res);
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (_) {
      return 'Sign-in failed.';
    }
  }

  Future<String?> signInTeacherRemote(String schoolCode, String username, String password) async {
    try {
      final res = await api.loginTeacher(schoolCode: schoolCode.trim().toUpperCase(), username: username.trim(), password: password);
      await _applyAuthPayload(res);
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (_) {
      return 'Sign-in failed.';
    }
  }

  Future<String?> completeForcedPasswordChange(String currentPassword, String newPassword) async {
    try {
      final res = await api.changePassword(currentPassword: currentPassword, newPassword: newPassword);
      final newToken = res['token']?.toString();
      if (newToken != null && newToken.isNotEmpty) {
        api.authToken = newToken;
        await _writeSecure(_tokenKey, newToken);
      }
      _mustChangePassword = false;
      if (_role == 'TEACHER') await loadTeacherWorkspace();
      notifyListeners();
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (_) {
      return 'Could not change password.';
    }
  }

  Future<void> signOut() async {
    try {
      if (api.authToken != null) await api.logoutAll();
    } catch (_) {}
    await _clearSession();
  }

  Future<void> _clearSession() async {
    api.authToken = null;
    _role = null;
    _userName = '';
    _schoolName = '';
    _branding = null;
    _showBrandSplash = false;
    _mustChangePassword = false;
    _student = null;
    _children = [];
    _fees = [];
    _homework = [];
    _allocations = [];
    _classTeacherClasses = [];
    await _writeSecure(_tokenKey, null);
    await _writeSecure(_roleKey, null);
    await _writeSecure(_schoolKey, null);
    await _writeSecure(_brandingKey, null);
    notifyListeners();
  }

  // ---- Student Loads & Mutations ----
  Future<void> loadStudentDashboard() async {
    final results = await Future.wait([api.getStudentOverview(), api.getChildren()]);
    final ov = results[0];
    final ch = results[1];
    if (ov['student'] is Map<String, dynamic>) {
      _student = StudentProfile.fromJson(ov['student'] as Map<String, dynamic>);
    }
    _pendingHomeworkCount = (ov['pendingHomeworkCount'] as num?)?.toInt() ?? 0;
    _studentNotices = ((ov['notices'] as List?) ?? []).map((e) => NoticeItem.fromJson(e as Map<String, dynamic>)).toList();
    _studentTimetable = ((ov['timetable'] as List?) ?? []).map((e) => PeriodSlot.fromJson(e as Map<String, dynamic>)).toList();
    _children = ((ch['children'] as List?) ?? []).map((e) => SiblingSummary.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> switchChild(String studentId) async {
    final res = await api.switchChild(studentId);
    final newTok = res['token']?.toString();
    if (newTok != null && newTok.isNotEmpty) {
      api.authToken = newTok;
      await _writeSecure(_tokenKey, newTok);
    }
    if (res['school'] is Map<String, dynamic>) {
      await _setBranding(res['school'] as Map<String, dynamic>);
    }
    _fees = [];
    _attendanceRecords = [];
    _homework = [];
    _results = [];
    _diary = [];
    _leaves = [];
    _library = [];
    _tickets = [];
    await loadStudentDashboard();
  }

  Future<void> loadStudentAttendance() async {
    final res = await api.getStudentAttendance();
    _attendanceRecords = ((res['records'] as List?) ?? [])
        .map((e) => {'date': (e['date'] ?? '').toString(), 'status': (e['status'] ?? '').toString()})
        .toList();
    notifyListeners();
  }

  Future<void> loadStudentFees() async {
    final res = await api.getStudentFees();
    _fees = ((res['fees'] as List?) ?? []).map((e) => FeeInvoice.fromJson(e as Map<String, dynamic>)).toList();
    _onlinePaymentsEnabled = res['onlinePaymentsEnabled'] == true;
    _razorpayKeyId = res['razorpayKeyId']?.toString();
    notifyListeners();
  }

  Future<Map<String, dynamic>> createFeeOrder(String feeId) => api.createFeeOrder(feeId);

  Future<String> verifyFeePayment({required String orderId, required String paymentId, required String signature}) async {
    final res = await api.verifyFeePayment(orderId: orderId, paymentId: paymentId, signature: signature);
    await loadStudentFees();
    return res['receiptNo']?.toString() ?? '';
  }

  Future<void> loadStudentHomework() async {
    final res = await api.getStudentHomework();
    _homework = ((res['homework'] as List?) ?? []).map((e) => HomeworkItem.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> submitHomework(String id) async {
    await api.submitHomework(id);
    await Future.wait([loadStudentHomework(), loadStudentDashboard()]);
  }

  Future<void> loadStudentResults() async {
    final res = await api.getStudentResults();
    _results = ((res['results'] as List?) ?? []).map((e) => ExamResult.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> loadStudentDiary() async {
    final res = await api.getStudentDiary();
    _diary = ((res['diary'] as List?) ?? []).map((e) => DiaryNote.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> loadStudentLeaves() async {
    final res = await api.getStudentLeaves();
    _leaves = ((res['leaves'] as List?) ?? []).map((e) => LeaveRequest.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> applyStudentLeave({required String fromDate, required String toDate, required String reason}) async {
    await api.applyStudentLeave(fromDate: fromDate, toDate: toDate, reason: reason);
    await loadStudentLeaves();
  }

  Future<void> loadStudentLibrary() async {
    final res = await api.getStudentLibrary();
    _library = ((res['issues'] as List?) ?? []).map((e) => LibraryIssue.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> loadStudentEvents() async {
    final res = await api.getStudentEvents();
    _events = ((res['events'] as List?) ?? []).map((e) => SchoolEvent.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> loadStudentHelpdesk() async {
    final res = await api.getStudentHelpdesk();
    _tickets = ((res['tickets'] as List?) ?? []).map((e) => HelpDeskTicket.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> createHelpdeskTicket(String message) async {
    await api.createHelpdeskTicket(message);
    await loadStudentHelpdesk();
  }

  // ---- Teacher Loads & Mutations ----
  Future<void> loadTeacherWorkspace() async {
    final responses = await Future.wait([
      api.getTeacherClasses(),
      api.getTeacherTimetable(),
      api.getTeacherNotices(),
    ]);
    final clsRes = responses[0];
    final ttRes = responses[1];
    final nRes = responses[2];

    _allocations = ((clsRes['allocations'] as List?) ?? []).map((e) => TeacherAllocation.fromJson(e as Map<String, dynamic>)).toList();
    _classTeacherClasses = ((clsRes['classTeacherClasses'] as List?) ?? []).map((e) {
      final m = e as Map<String, dynamic>;
      final countMap = m['_count'] is Map ? m['_count'] as Map<String, dynamic> : null;
      return ClassSectionSummary(
        id: m['id']?.toString() ?? '',
        name: m['name']?.toString() ?? '',
        studentCount: (countMap?['students'] as num?)?.toInt() ?? 0,
        isClassTeacher: true,
      );
    }).toList();
    _teacherTimetable = ((ttRes['slots'] as List?) ?? []).map((e) => PeriodSlot.fromJson(e as Map<String, dynamic>)).toList();
    _teacherNotices = ((nRes['notices'] as List?) ?? []).map((e) => NoticeItem.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> loadClassRosterAndHistory(String classId) async {
    final res = await Future.wait([
      api.getClassStudents(classId),
      api.getClassAttendanceHistory(classId),
    ]);
    _studentsByClass[classId] = ((res[0]['students'] as List?) ?? []).map((e) => ClassStudent.fromJson(e as Map<String, dynamic>)).toList();
    _attHistoryByClass[classId] = ((res[1]['history'] as List?) ?? []).map((e) => AttendanceDayHistory.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> saveClassAttendance(String classId, String date, Map<String, String> marks) async {
    await api.saveClassAttendance(classId, date: date, marks: marks);
    await loadClassRosterAndHistory(classId);
  }

  Future<Map<String, int>> loadClassMarks(String classId, {required String exam, required String subject}) async {
    final res = await api.getClassMarks(classId, exam: exam, subject: subject);
    final out = <String, int>{};
    for (final m in ((res['marks'] as List?) ?? [])) {
      final map = m as Map<String, dynamic>;
      out[map['studentId'].toString()] = (map['score'] as num?)?.toInt() ?? 0;
    }
    return out;
  }

  Future<void> saveClassMarks(String classId, {required String examName, required String subject, required int maxScore, required Map<String, int> scores}) =>
      api.saveClassMarks(classId, examName: examName, subject: subject, maxScore: maxScore, scores: scores);

  Future<void> loadTeacherHomework() async {
    final res = await api.getTeacherHomework();
    _teacherHomework = ((res['assignments'] as List?) ?? []).map((e) => HomeworkItem.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> createTeacherHomework({required String classId, required String subject, required String title, required String dueDate}) async {
    await api.createTeacherHomework(classId: classId, subject: subject, title: title, dueDate: dueDate);
    await loadTeacherHomework();
  }

  Future<void> loadTeacherDiary() async {
    final res = await api.getTeacherDiary();
    _teacherDiary = ((res['diary'] as List?) ?? []).map((e) => DiaryNote.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> postTeacherDiary({required String classId, required String subject, required String toLabel, required String text}) async {
    await api.postTeacherDiary(classId: classId, subject: subject, toLabel: toLabel, text: text);
    await loadTeacherDiary();
  }

  Future<void> loadTeacherLeaves() async {
    final res = await api.getTeacherLeaves();
    _myLeaves = ((res['myLeaves'] as List?) ?? []).map((e) => LeaveRequest.fromJson(e as Map<String, dynamic>)).toList();
    _studentLeaves = ((res['studentLeaves'] as List?) ?? []).map((e) => LeaveRequest.fromJson(e as Map<String, dynamic>)).toList();
    notifyListeners();
  }

  Future<void> applyStaffLeave({required String leaveType, required String fromDate, required String toDate, String? reason}) async {
    await api.applyStaffLeave(leaveType: leaveType, fromDate: fromDate, toDate: toDate, reason: reason);
    await loadTeacherLeaves();
  }

  Future<void> decideStudentLeave(String id, String status) async {
    await api.decideStudentLeave(id, status);
    await loadTeacherLeaves();
  }
}

class ErpScope extends InheritedNotifier<ErpStore> {
  const ErpScope({super.key, required ErpStore store, required super.child}) : super(notifier: store);

  static ErpStore of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<ErpScope>();
    assert(scope != null, 'ErpScope not found');
    return scope!.notifier!;
  }
}
