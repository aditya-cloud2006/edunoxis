import 'dart:convert';
import 'dart:io';

/// Lightweight zero-dependency HTTP API client for School ERP backend.
/// Automatically falls back gracefully when offline or during widget tests.
class ErpApiClient {
  String baseUrl;
  String? authToken;

  ErpApiClient({
    this.baseUrl = const String.fromEnvironment(
      'API_URL',
      defaultValue: 'http://10.0.2.2:4000/api/v1',
    ),
  });

  Uri _uri(String path) => Uri.parse('$baseUrl$path');

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool withAuth = false,
  }) async {
    if (Platform.environment['FLUTTER_TEST'] == 'true') {
      throw const SocketException('Test harness offline fallback');
    }
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 4);
    try {
      final req = await client.openUrl(method, _uri(path));
      req.headers.set(HttpHeaders.contentTypeHeader, 'application/json');
      if (withAuth && authToken != null && authToken!.isNotEmpty) {
        req.headers.set(HttpHeaders.authorizationHeader, 'Bearer $authToken');
      }
      if (body != null) {
        req.write(jsonEncode(body));
      }
      final resp = await req.close().timeout(const Duration(seconds: 6));
      final raw = await utf8.decodeStream(resp);
      final parsed = raw.isNotEmpty ? (jsonDecode(raw) as Map<String, dynamic>) : <String, dynamic>{};
      if (resp.statusCode >= 400) {
        throw ApiException(resp.statusCode, (parsed['error'] as String?) ?? 'Request failed');
      }
      return parsed;
    } finally {
      client.close(force: true);
    }
  }

  Future<Map<String, dynamic>> fetchAuthConfig() => _request('GET', '/public/auth/config');

  Future<Map<String, dynamic>> sendStudentOtp({
    required String schoolCode,
    required String phone,
  }) =>
      _request('POST', '/public/auth/otp/send', body: {
        'schoolCode': schoolCode,
        'phone': phone,
      });

  Future<Map<String, dynamic>> loginStudent({
    required String schoolCode,
    required String phone,
    required String otp,
  }) =>
      _request('POST', '/public/auth/login/student', body: {
        'schoolCode': schoolCode,
        'phone': phone,
        'otp': otp,
      });

  Future<Map<String, dynamic>> loginTeacher({
    required String schoolCode,
    required String username,
    required String password,
  }) =>
      _request('POST', '/public/auth/login/teacher', body: {
        'schoolCode': schoolCode,
        'username': username,
        'password': password,
      });

  Future<Map<String, dynamic>> loginWithGoogleIdToken({
    required String idToken,
    String? schoolCode,
  }) =>
      _request('POST', '/public/auth/google', body: {
        'idToken': idToken,
        'portal': 'user',
        if (schoolCode != null && schoolCode.trim().isNotEmpty) 'schoolCode': schoolCode.trim(),
      });
}

class ApiException implements Exception {
  final int statusCode;
  final String message;

  const ApiException(this.statusCode, this.message);

  @override
  String toString() => message;
}
