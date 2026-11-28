import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

const String _configuredApiUrl = String.fromEnvironment('API_URL', defaultValue: '');

class ApiException implements Exception {
  final int statusCode;
  final String code;
  final String message;
  final dynamic details;

  const ApiException(
    this.statusCode,
    this.message, {
    this.code = 'API_ERROR',
    this.details,
  });

  @override
  String toString() => message;
}

class ErpApiClient {
  final String baseUrl;
  final http.Client _http;
  String? authToken;
  VoidCallback? onUnauthorized;
  VoidCallback? onPasswordChangeRequired;

  ErpApiClient({
    String? baseUrl,
    http.Client? httpClient,
    this.onUnauthorized,
    this.onPasswordChangeRequired,
  })  : baseUrl = _resolveBaseUrl(baseUrl),
        _http = httpClient ?? http.Client();

  static String _resolveBaseUrl(String? override) {
    if (override != null && override.trim().isNotEmpty) {
      return override.trim().replaceAll(RegExp(r'/+$'), '');
    }
    if (_configuredApiUrl.trim().isNotEmpty) {
      return _configuredApiUrl.trim().replaceAll(RegExp(r'/+$'), '');
    }
    if (kReleaseMode) {
      return '';
    }
    return 'http://10.0.2.2:4000/api/v1';
  }

  bool get isConfigured => baseUrl.isNotEmpty;

  Uri _uri(String path, [Map<String, String>? query]) {
    final cleanPath = path.startsWith('/') ? path : '/$path';
    final uri = Uri.parse('$baseUrl$cleanPath');
    if (query == null || query.isEmpty) return uri;
    return uri.replace(queryParameters: query);
  }

  String _makeRequestId() {
    final rng = Random();
    final hex = List.generate(16, (_) => rng.nextInt(16).toRadixString(16)).join();
    return 'mob-$hex';
  }

  Future<Map<String, dynamic>> _requestOnce(
    String method,
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? query,
    bool withAuth = false,
  }) async {
    if (!isConfigured) {
      throw const ApiException(
        0,
        'API endpoint missing. Build with --dart-define=API_URL=https://api.yourdomain.com/api/v1.',
        code: 'MISCONFIGURED',
      );
    }

    final uri = _uri(path, query);
    final headers = <String, String>{
      'X-Request-Id': _makeRequestId(),
      if (body != null) HttpHeaders.contentTypeHeader: 'application/json',
      if (withAuth && authToken != null && authToken!.isNotEmpty)
        HttpHeaders.authorizationHeader: 'Bearer $authToken',
    };

    final req = http.Request(method, uri)..headers.addAll(headers);
    if (body != null) {
      req.body = jsonEncode(body);
    }

    final streamed = await _http.send(req).timeout(const Duration(seconds: 15));
    final raw = await streamed.stream.bytesToString().timeout(const Duration(seconds: 15));
    final dynamic decoded = raw.isNotEmpty ? jsonDecode(raw) : <String, dynamic>{};
    final map = decoded is Map<String, dynamic> ? decoded : <String, dynamic>{'data': decoded};

    if (streamed.statusCode >= 400) {
      final code = map['code']?.toString() ?? 'API_ERROR';
      final msg = map['error']?.toString() ?? 'Request failed (${streamed.statusCode})';
      final err = ApiException(streamed.statusCode, msg, code: code, details: map['details']);
      if (streamed.statusCode == 401 || code == 'TOKEN_REVOKED') {
        onUnauthorized?.call();
      } else if (streamed.statusCode == 403 && code == 'PASSWORD_CHANGE_REQUIRED') {
        onPasswordChangeRequired?.call();
      }
      throw err;
    }
    return map;
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? query,
    bool withAuth = false,
  }) async {
    try {
      return await _requestOnce(method, path, body: body, query: query, withAuth: withAuth);
    } on ApiException {
      rethrow;
    } on TimeoutException {
      if (method == 'GET') {
        await Future<void>.delayed(const Duration(milliseconds: 350));
        return _requestOnce(method, path, body: body, query: query, withAuth: withAuth);
      }
      throw const ApiException(0, 'Request timed out. Please check your internet connection.', code: 'TIMEOUT');
    } on SocketException {
      if (method == 'GET') {
        await Future<void>.delayed(const Duration(milliseconds: 350));
        return _requestOnce(method, path, body: body, query: query, withAuth: withAuth);
      }
      throw const ApiException(0, 'Unable to reach the Edunoxis server. Please check your connection.', code: 'NETWORK_ERROR');
    }
  }

  // ---- Auth & Public ----
  Future<Map<String, dynamic>> fetchAuthConfig() => _request('GET', '/public/auth/config');

  Future<Map<String, dynamic>> fetchPublicSchoolBranding(String schoolCode) =>
      _request('GET', '/public/school-branding/${Uri.encodeComponent(schoolCode.trim().toUpperCase())}');

  Future<Map<String, dynamic>> sendStudentOtp({required String schoolCode, required String phone}) =>
      _request('POST', '/public/auth/otp/send', body: {'schoolCode': schoolCode, 'phone': phone});

  Future<Map<String, dynamic>> loginStudent({required String schoolCode, required String phone, required String otp}) =>
      _request('POST', '/public/auth/login/student', body: {'schoolCode': schoolCode, 'phone': phone, 'otp': otp});

  Future<Map<String, dynamic>> loginTeacher({required String schoolCode, required String username, required String password}) =>
      _request('POST', '/public/auth/login/teacher', body: {'schoolCode': schoolCode, 'username': username, 'password': password});

  Future<Map<String, dynamic>> loginWithGoogleIdToken({required String idToken, String? schoolCode}) =>
      _request('POST', '/public/auth/google', body: {
        'idToken': idToken,
        'portal': 'user',
        if (schoolCode != null && schoolCode.trim().isNotEmpty) 'schoolCode': schoolCode.trim(),
      });

  Future<Map<String, dynamic>> getMe() => _request('GET', '/public/auth/me', withAuth: true);

  Future<Map<String, dynamic>> changePassword({required String currentPassword, required String newPassword}) =>
      _request('POST', '/public/auth/change-password', body: {'currentPassword': currentPassword, 'newPassword': newPassword}, withAuth: true);

  Future<Map<String, dynamic>> logoutAll() => _request('POST', '/public/auth/logout-all', body: {}, withAuth: true);

  // ---- Student / Parent ----
  Future<Map<String, dynamic>> getChildren() => _request('GET', '/student/children', withAuth: true);
  Future<Map<String, dynamic>> switchChild(String studentId) => _request('POST', '/student/children/switch', body: {'studentId': studentId}, withAuth: true);
  Future<Map<String, dynamic>> getStudentOverview() => _request('GET', '/student/overview', withAuth: true);
  Future<Map<String, dynamic>> getStudentAttendance() => _request('GET', '/student/attendance', query: {'limit': '90'}, withAuth: true);
  Future<Map<String, dynamic>> getStudentFees() => _request('GET', '/student/fees', withAuth: true);
  Future<Map<String, dynamic>> createFeeOrder(String feeId) => _request('POST', '/student/fees/$feeId/order', body: {}, withAuth: true);
  Future<Map<String, dynamic>> verifyFeePayment({required String orderId, required String paymentId, required String signature}) =>
      _request('POST', '/student/fees/verify', body: {'orderId': orderId, 'paymentId': paymentId, 'signature': signature}, withAuth: true);
  Future<Map<String, dynamic>> getStudentHomework() => _request('GET', '/student/homework', withAuth: true);
  Future<Map<String, dynamic>> submitHomework(String id) => _request('POST', '/student/homework/$id/submit', body: {}, withAuth: true);
  Future<Map<String, dynamic>> getStudentResults() => _request('GET', '/student/results', withAuth: true);
  Future<Map<String, dynamic>> getStudentDiary() => _request('GET', '/student/diary', withAuth: true);
  Future<Map<String, dynamic>> getStudentLeaves() => _request('GET', '/student/leaves', withAuth: true);
  Future<Map<String, dynamic>> applyStudentLeave({required String fromDate, required String toDate, required String reason}) =>
      _request('POST', '/student/leaves', body: {'fromDate': fromDate, 'toDate': toDate, 'reason': reason}, withAuth: true);
  Future<Map<String, dynamic>> getStudentLibrary() => _request('GET', '/student/library', withAuth: true);
  Future<Map<String, dynamic>> getStudentEvents() => _request('GET', '/student/events', withAuth: true);
  Future<Map<String, dynamic>> getStudentHelpdesk() => _request('GET', '/student/helpdesk', withAuth: true);
  Future<Map<String, dynamic>> createHelpdeskTicket(String message) => _request('POST', '/student/helpdesk', body: {'message': message}, withAuth: true);

  // ---- Teacher ----
  Future<Map<String, dynamic>> getTeacherClasses() => _request('GET', '/teacher/classes', withAuth: true);
  Future<Map<String, dynamic>> getClassStudents(String classId) => _request('GET', '/teacher/classes/$classId/students', withAuth: true);
  Future<Map<String, dynamic>> getTeacherTimetable() => _request('GET', '/teacher/timetable', withAuth: true);
  Future<Map<String, dynamic>> getClassAttendance(String classId, String date) =>
      _request('GET', '/teacher/classes/$classId/attendance', query: {'date': date}, withAuth: true);
  Future<Map<String, dynamic>> getClassAttendanceHistory(String classId) =>
      _request('GET', '/teacher/classes/$classId/attendance/history', query: {'limit': '15'}, withAuth: true);
  Future<Map<String, dynamic>> saveClassAttendance(String classId, {required String date, required Map<String, String> marks}) =>
      _request('PUT', '/teacher/classes/$classId/attendance', body: {'date': date, 'marks': marks}, withAuth: true);
  Future<Map<String, dynamic>> getClassMarks(String classId, {required String exam, required String subject}) =>
      _request('GET', '/teacher/classes/$classId/marks', query: {'exam': exam, 'subject': subject}, withAuth: true);
  Future<Map<String, dynamic>> saveClassMarks(String classId, {required String examName, required String subject, required int maxScore, required Map<String, int> scores}) =>
      _request('PUT', '/teacher/classes/$classId/marks', body: {'examName': examName, 'subject': subject, 'maxScore': maxScore, 'scores': scores}, withAuth: true);
  Future<Map<String, dynamic>> getTeacherHomework() => _request('GET', '/teacher/homework', withAuth: true);
  Future<Map<String, dynamic>> createTeacherHomework({required String classId, required String subject, required String title, required String dueDate}) =>
      _request('POST', '/teacher/homework', body: {'classId': classId, 'subject': subject, 'title': title, 'dueDate': dueDate}, withAuth: true);
  Future<Map<String, dynamic>> getTeacherDiary() => _request('GET', '/teacher/diary', withAuth: true);
  Future<Map<String, dynamic>> postTeacherDiary({required String classId, required String subject, required String toLabel, required String text}) =>
      _request('POST', '/teacher/diary', body: {'classId': classId, 'subject': subject, 'toLabel': toLabel, 'text': text}, withAuth: true);
  Future<Map<String, dynamic>> getTeacherLeaves() => _request('GET', '/teacher/leaves', withAuth: true);
  Future<Map<String, dynamic>> applyStaffLeave({required String leaveType, required String fromDate, required String toDate, String? reason}) =>
      _request('POST', '/teacher/leaves', body: {'leaveType': leaveType, 'fromDate': fromDate, 'toDate': toDate, if (reason != null && reason.isNotEmpty) 'reason': reason}, withAuth: true);
  Future<Map<String, dynamic>> decideStudentLeave(String id, String status) =>
      _request('PATCH', '/teacher/leaves/student/$id', body: {'status': status}, withAuth: true);
  Future<Map<String, dynamic>> getTeacherNotices() => _request('GET', '/teacher/notices', withAuth: true);
}
