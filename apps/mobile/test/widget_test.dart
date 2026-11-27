import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_erp_mobile/main.dart';
import 'package:school_erp_mobile/services/api_client.dart';
import 'package:school_erp_mobile/state/erp_store.dart';

void main() {
  testWidgets(
    'Student/Parent OTP sign-in, Home (no fees), Fees screen, and Homework submission via mocked HTTP',
    (WidgetTester tester) async {
      bool homeworkSubmitted = false;
      final mockClient = MockClient((req) async {
        final path = req.url.path;
        if (path.endsWith('/public/auth/otp/send')) {
          return http.Response(jsonEncode({'sent': true, 'demoOtp': '1234'}), 200);
        }
        if (path.endsWith('/public/auth/login/student')) {
          return http.Response(
            jsonEncode({
              'token': 'stu-jwt-token',
              'user': {'id': 'u1', 'name': 'Deepak Gupta', 'role': 'STUDENT_PARENT'},
              'school': {'id': 's1', 'name': 'Test Academy', 'code': 'TST-01'},
            }),
            200,
          );
        }
        if (path.endsWith('/student/overview')) {
          return http.Response(
            jsonEncode({
              'student': {
                'id': 'st1',
                'admNo': 'ADM2401',
                'name': 'Priya Gupta',
                'roll': 1,
                'attendancePct': 94,
                'guardianName': 'Deepak Gupta',
                'guardianPhone': '9827010685',
                'cls': {
                  'id': 'c1',
                  'name': '6-A',
                  'classTeacher': {'name': 'Rekha Soni'},
                },
              },
              'pendingHomeworkCount': homeworkSubmitted ? 0 : 1,
              'notices': [],
              'timetable': [],
            }),
            200,
          );
        }
        if (path.endsWith('/student/children')) {
          return http.Response(jsonEncode({'children': [], 'activeStudentId': 'st1'}), 200);
        }
        if (path.endsWith('/student/fees')) {
          return http.Response(
            jsonEncode({
              'fees': [
                {'id': 'f1', 'month': 'November 2026', 'total': 4500, 'paid': 0, 'dueDate': '2026-11-10', 'status': 'DUE', 'payments': []}
              ],
              'onlinePaymentsEnabled': true,
              'razorpayKeyId': 'rzp_test_123',
            }),
            200,
          );
        }
        if (path.endsWith('/student/homework')) {
          return http.Response(
            jsonEncode({
              'homework': [
                {
                  'id': 'hw1',
                  'title': 'Fractions Worksheet',
                  'subject': 'Maths',
                  'dueDate': '2026-11-30',
                  'submittedByMe': homeworkSubmitted,
                  'teacher': {'name': 'Rekha Soni'},
                }
              ]
            }),
            200,
          );
        }
        if (path.endsWith('/student/homework/hw1/submit')) {
          homeworkSubmitted = true;
          return http.Response(jsonEncode({'submission': {'id': 'sub1'}}), 201);
        }
        if (path.endsWith('/public/auth/logout-all')) {
          return http.Response(jsonEncode({'loggedOutEverywhere': true}), 200);
        }
        return http.Response(jsonEncode({}), 200);
      });

      final store = ErpStore(apiClient: ErpApiClient(baseUrl: 'https://api.example.com/api/v1', httpClient: mockClient), persistSession: false);
      await tester.pumpWidget(SchoolErpApp(store: store, autoRestore: false));

      await tester.enterText(find.widgetWithText(TextField, 'School Code'), 'TST-01');
      await tester.enterText(find.widgetWithText(TextField, 'Registered Guardian Mobile'), '9827010685');
      await tester.ensureVisible(find.text('Send OTP'));
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Verify & Sign In'));
      await tester.tap(find.text('Verify & Sign In'));
      await tester.pumpAndSettle();

      expect(store.isAuthenticated, isTrue);
      expect(find.text('Priya Gupta'), findsOneWidget);
      expect(find.text('Homework'), findsWidgets);
      expect(find.text('₹4,500'), findsNothing); // Fee balance must NOT show on Home overview

      await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Fees')));
      await tester.pumpAndSettle();
      expect(find.text('November 2026'), findsOneWidget);

      await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Homework')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mark Submitted'));
      await tester.pumpAndSettle();
      expect(find.text('Submitted'), findsOneWidget);
    },
  );

  testWidgets(
    'Teacher login, attendance save, and homework publish via mocked HTTP',
    (WidgetTester tester) async {
      final hwList = <Map<String, dynamic>>[];
      final mockClient = MockClient((req) async {
        final path = req.url.path;
        if (path.endsWith('/public/auth/login/teacher')) {
          return http.Response(
            jsonEncode({
              'token': 'tch-jwt-token',
              'user': {'id': 't1', 'name': 'Rajni Gupta', 'role': 'TEACHER', 'mustChangePassword': false},
              'school': {'id': 's1', 'name': 'Test Academy', 'code': 'TST-01'},
            }),
            200,
          );
        }
        if (path.endsWith('/teacher/classes')) {
          return http.Response(
            jsonEncode({
              'allocations': [
                {'id': 'a1', 'classId': 'c1', 'subject': 'Maths', 'cls': {'id': 'c1', 'name': '6-B', '_count': {'students': 1}}}
              ],
              'classTeacherClasses': [
                {'id': 'c1', 'name': '6-B', '_count': {'students': 1}}
              ],
            }),
            200,
          );
        }
        if (path.endsWith('/teacher/timetable')) return http.Response(jsonEncode({'slots': []}), 200);
        if (path.endsWith('/teacher/notices')) return http.Response(jsonEncode({'notices': []}), 200);
        if (path.endsWith('/teacher/classes/c1/students')) {
          return http.Response(jsonEncode({'students': [{'id': 'st1', 'admNo': 'ADM1', 'name': 'Priya Gupta', 'roll': 1, 'attendancePct': 94}]}), 200);
        }
        if (path.endsWith('/teacher/classes/c1/attendance/history')) return http.Response(jsonEncode({'history': []}), 200);
        if (path.endsWith('/teacher/classes/c1/attendance')) return http.Response(jsonEncode({'ok': true, 'count': 1}), 200);
        if (path.endsWith('/teacher/homework') && req.method == 'POST') {
          final body = jsonDecode(req.body) as Map<String, dynamic>;
          hwList.add({'id': 'hw1', 'title': body['title'], 'subject': body['subject'], 'dueDate': body['dueDate'], 'cls': {'name': '6-B'}, '_count': {'submissions': 0}});
          return http.Response(jsonEncode({'assignment': hwList.last}), 201);
        }
        if (path.endsWith('/teacher/homework')) return http.Response(jsonEncode({'assignments': hwList}), 200);
        if (path.endsWith('/public/auth/logout-all')) return http.Response(jsonEncode({'loggedOutEverywhere': true}), 200);
        return http.Response(jsonEncode({}), 200);
      });

      final store = ErpStore(apiClient: ErpApiClient(baseUrl: 'https://api.example.com/api/v1', httpClient: mockClient), persistSession: false);
      await tester.pumpWidget(SchoolErpApp(store: store, autoRestore: false));

      await tester.tap(find.text('Teacher'));
      await tester.pumpAndSettle();

      await tester.enterText(find.widgetWithText(TextField, 'School Code'), 'TST-01');
      await tester.enterText(find.widgetWithText(TextField, 'Teacher Username'), 't.rajni');
      await tester.enterText(find.widgetWithText(TextField, 'Password'), 'Strong-Pass-9');
      await tester.ensureVisible(find.text('Sign In as Teacher'));
      await tester.tap(find.text('Sign In as Teacher'));
      await tester.pumpAndSettle();

      expect(store.isTeacherAuthenticated, isTrue);
      expect(find.text('Welcome, Rajni Gupta'), findsOneWidget);

      await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Attendance')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Save Attendance (1)'));
      await tester.pumpAndSettle();
      expect(find.text('Attendance saved for Class 6-B'), findsOneWidget);

      await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Homework')));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Homework Title'), 'Algebra Practice Sheet');
      await tester.tap(find.widgetWithText(FilledButton, 'Publish Homework'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Algebra Practice Sheet'), findsOneWidget);

      await tester.tap(find.byIcon(Icons.logout));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Sign Out'));
      await tester.pumpAndSettle();
      expect(find.text('Send OTP'), findsOneWidget);
    },
  );
}
