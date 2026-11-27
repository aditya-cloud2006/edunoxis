import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_erp_mobile/main.dart';
import 'package:school_erp_mobile/screens/component_gallery_screen.dart';
import 'package:school_erp_mobile/screens/detail_screens.dart';
import 'package:school_erp_mobile/services/api_client.dart';
import 'package:school_erp_mobile/state/erp_store.dart';
import 'package:school_erp_mobile/theme/app_theme.dart';

Future<void> _loadInterFonts() async {
  final fontFiles = [
    'assets/fonts/Inter-Regular.ttf',
    'assets/fonts/Inter-Medium.ttf',
    'assets/fonts/Inter-SemiBold.ttf',
    'assets/fonts/Inter-Bold.ttf',
  ];
  final loader = FontLoader('Inter');
  for (final path in fontFiles) {
    final file = File(path);
    if (file.existsSync()) {
      final bytes = Uint8List.fromList(file.readAsBytesSync());
      loader.addFont(Future.value(ByteData.view(bytes.buffer)));
    }
  }
  await loader.load();

  const iconFontPath = r'C:\Users\ADITYA~1\DOWNLO~1\flutter\bin\cache\artifacts\material_fonts\MaterialIcons-Regular.otf';
  final iconFile = File(iconFontPath);
  if (iconFile.existsSync()) {
    final iconLoader = FontLoader('MaterialIcons');
    final bytes = Uint8List.fromList(iconFile.readAsBytesSync());
    iconLoader.addFont(Future.value(ByteData.view(bytes.buffer)));
    await iconLoader.load();
  }
}

MockClient _createMockClient() {
  return MockClient((req) async {
    final path = req.url.path;
    if (path.endsWith('/public/auth/otp/send')) {
      return http.Response(jsonEncode({'sent': true, 'demoOtp': '123456'}), 200);
    }
    if (path.endsWith('/public/auth/login/student')) {
      return http.Response(
        jsonEncode({
          'token': 'stu-jwt',
          'user': {'id': 'u1', 'name': 'Deepak Gupta', 'role': 'STUDENT_PARENT'},
          'school': {'id': 's1', 'name': 'Saraswati Vidya Mandir', 'code': 'SVM-01'},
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
            'roll': 7,
            'attendancePct': 94,
            'guardianName': 'Deepak Gupta',
            'guardianPhone': '9827010685',
            'cls': {
              'id': 'c1',
              'name': '6-A',
              'classTeacher': {'name': 'Rekha Soni'},
            },
          },
          'pendingHomeworkCount': 2,
          'notices': [
            {
              'id': 'n1',
              'title': 'Annual Sports Day Registration',
              'body': 'Houses submit relay teams by Friday noon.',
              'audience': 'PARENTS',
            },
            {
              'id': 'n2',
              'title': 'Winter Uniform Schedule',
              'body': 'Winter blazer mandatory starting 1 December.',
              'audience': 'ALL',
            },
          ],
          'timetable': [
            {'day': 'Mon', 'time': '08:30 AM', 'subject': 'Mathematics', 'teacher': {'name': 'Rekha Soni'}},
            {'day': 'Mon', 'time': '09:20 AM', 'subject': 'Science', 'teacher': {'name': 'Arvind Verma'}},
            {'day': 'Tue', 'time': '08:30 AM', 'subject': 'English', 'teacher': {'name': 'Meera Joshi'}},
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/student/children')) {
      return http.Response(
        jsonEncode({
          'activeStudentId': 'st1',
          'children': [
            {'id': 'st1', 'admNo': 'ADM2401', 'name': 'Priya Gupta', 'roll': 7, 'cls': {'name': '6-A'}},
            {'id': 'st2', 'admNo': 'ADM2519', 'name': 'Aarav Gupta', 'roll': 12, 'cls': {'name': '3-B'}},
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/student/attendance')) {
      return http.Response(
        jsonEncode({
          'records': [
            {'date': '2026-11-02', 'status': 'PRESENT'},
            {'date': '2026-11-03', 'status': 'PRESENT'},
            {'date': '2026-11-04', 'status': 'LATE'},
            {'date': '2026-11-05', 'status': 'ABSENT'},
            {'date': '2026-11-06', 'status': 'PRESENT'},
            {'date': '2026-11-09', 'status': 'PRESENT'},
            {'date': '2026-11-10', 'status': 'PRESENT'},
            {'date': '2026-11-14', 'status': 'HOLIDAY'},
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/student/fees')) {
      return http.Response(
        jsonEncode({
          'onlinePaymentsEnabled': true,
          'razorpayKeyId': 'rzp_test_123',
          'fees': [
            {
              'id': 'f1',
              'month': 'November 2026',
              'total': 4500,
              'paid': 0,
              'dueDate': '2026-11-10',
              'status': 'DUE',
              'payments': [],
            },
            {
              'id': 'f2',
              'month': 'October 2026',
              'total': 4500,
              'paid': 4500,
              'dueDate': '2026-10-10',
              'status': 'PAID',
              'payments': [
                {'receiptNo': 'RCP-2026-441', 'amount': 4500, 'mode': 'UPI', 'createdAt': '2026-10-08'},
              ],
            },
          ],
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
              'title': 'Fractions & Decimals Worksheet',
              'subject': 'Mathematics',
              'dueDate': '2026-11-30',
              'submittedByMe': false,
              'teacher': {'name': 'Rekha Soni'},
            },
            {
              'id': 'hw2',
              'title': 'Plant Photosynthesis Diagram',
              'subject': 'Science',
              'dueDate': '2026-11-28',
              'submittedByMe': true,
              'teacher': {'name': 'Arvind Verma'},
            },
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/student/results')) {
      return http.Response(
        jsonEncode({
          'results': [
            {
              'academicYear': '2026-27',
              'examName': 'Half Yearly 2026',
              'total': 446,
              'max': 500,
              'pct': 89,
              'subjects': [
                {'subject': 'Mathematics', 'score': 94, 'maxScore': 100},
                {'subject': 'Science', 'score': 91, 'maxScore': 100},
                {'subject': 'English', 'score': 88, 'maxScore': 100},
                {'subject': 'Social Science', 'score': 86, 'maxScore': 100},
                {'subject': 'Hindi', 'score': 87, 'maxScore': 100},
              ],
            },
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/public/auth/login/teacher')) {
      return http.Response(
        jsonEncode({
          'token': 'tch-jwt',
          'user': {'id': 't1', 'name': 'Rajni Gupta', 'role': 'TEACHER', 'mustChangePassword': false},
          'school': {'id': 's1', 'name': 'Saraswati Vidya Mandir', 'code': 'SVM-01'},
        }),
        200,
      );
    }
    if (path.endsWith('/teacher/classes')) {
      return http.Response(
        jsonEncode({
          'allocations': [
            {'id': 'a1', 'classId': 'c1', 'subject': 'Mathematics', 'cls': {'id': 'c1', 'name': '6-B', '_count': {'students': 3}}},
            {'id': 'a2', 'classId': 'c2', 'subject': 'Physics', 'cls': {'id': 'c2', 'name': '7-A', '_count': {'students': 2}}},
          ],
          'classTeacherClasses': [
            {'id': 'c1', 'name': '6-B', '_count': {'students': 3}},
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/teacher/timetable')) {
      return http.Response.bytes(
        utf8.encode(
          jsonEncode({
            'slots': [
              {'day': 'Mon', 'time': '08:30 AM', 'subject': 'Mathematics', 'cls': {'name': '6-B'}},
              {'day': 'Mon', 'time': '10:15 AM', 'subject': 'Physics', 'cls': {'name': '7-A'}},
            ],
          }),
        ),
        200,
        headers: {'content-type': 'application/json; charset=utf-8'},
      );
    }
    if (path.endsWith('/teacher/notices')) {
      return http.Response(
        jsonEncode({
          'notices': [
            {
              'id': 'tn1',
              'title': 'Half Yearly Marks Submission',
              'body': 'Upload all subject scores before Friday 5 PM.',
              'audience': 'STAFF',
            },
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/teacher/classes/c1/students')) {
      return http.Response(
        jsonEncode({
          'students': [
            {'id': 's1', 'admNo': 'ADM2401', 'name': 'Priya Gupta', 'roll': 1, 'attendancePct': 96},
            {'id': 's2', 'admNo': 'ADM2402', 'name': 'Rohan Sharma', 'roll': 2, 'attendancePct': 89},
            {'id': 's3', 'admNo': 'ADM2403', 'name': 'Ananya Verma', 'roll': 3, 'attendancePct': 92},
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/teacher/classes/c1/attendance/history')) {
      return http.Response(
        jsonEncode({
          'history': [
            {
              'date': '2026-11-26',
              'presentCount': 2,
              'absentCount': 1,
              'totalCount': 3,
              'pct': 67,
              'absentNames': ['Rohan Sharma'],
            },
          ],
        }),
        200,
      );
    }
    if (path.endsWith('/teacher/homework')) {
      return http.Response(jsonEncode({'assignments': []}), 200);
    }
    return http.Response(jsonEncode({}), 200);
  });
}

Future<ErpStore> _signedInStudentStore({ThemeMode theme = ThemeMode.light}) async {
  final store = ErpStore(
    apiClient: ErpApiClient(baseUrl: 'https://api.example.com/api/v1', httpClient: _createMockClient()),
    persistSession: false,
  )..setThemeMode(theme);
  final err = await store.signInRemote('SVM-01', '9827010685', '123456');
  expect(err, isNull);
  return store;
}

Future<ErpStore> _signedInTeacherStore({ThemeMode theme = ThemeMode.light}) async {
  final store = ErpStore(
    apiClient: ErpApiClient(baseUrl: 'https://api.example.com/api/v1', httpClient: _createMockClient()),
    persistSession: false,
  )..setThemeMode(theme);
  final err = await store.signInTeacherRemote('SVM-01', 't.rajni', 'Strong-Pass-9');
  expect(err, isNull);
  return store;
}

void main() {
  setUpAll(() async {
    await _loadInterFonts();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel('razorpay_flutter'),
      (_) async => null,
    );
  });

  tearDownAll(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel('razorpay_flutter'),
      null,
    );
  });

  testWidgets('Render key light and dark screen screenshots (360x800)', (tester) async {
    const size = Size(360, 800);
    await tester.binding.setSurfaceSize(size);
    addTearDown(() => tester.binding.setSurfaceSize(null));

    // 1. Login screen (Light & Dark)
    final loggedOut = ErpStore(
      apiClient: ErpApiClient(baseUrl: 'https://api.example.com/api/v1', httpClient: _createMockClient()),
      persistSession: false,
    );
    await tester.pumpWidget(SchoolErpApp(store: loggedOut, autoRestore: false));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/01_login_light.png'));

    loggedOut.setThemeMode(ThemeMode.dark);
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/02_login_dark.png'));

    // 2. Component gallery
    loggedOut.setThemeMode(ThemeMode.light);
    await tester.pumpWidget(
      ErpScope(
        store: loggedOut,
        child: MaterialApp(theme: buildAppTheme(Brightness.light), home: const ComponentGalleryScreen()),
      ),
    );
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/03_component_gallery_light.png'));

    // 3. Student screens (Light)
    final stuLight = await _signedInStudentStore(theme: ThemeMode.light);
    await tester.pumpWidget(SchoolErpApp(key: const ValueKey('stu_light'), store: stuLight, autoRestore: false));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/04_student_home_light.png'));

    await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Attendance')));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/05_student_attendance_light.png'));

    await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Fees')));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/06_student_fees_light.png'));

    await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Homework')));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/07_student_homework_light.png'));

    // 4. Student Dark Home & Results
    final stuDark = await _signedInStudentStore(theme: ThemeMode.dark);
    await tester.pumpWidget(SchoolErpApp(key: const ValueKey('stu_dark'), store: stuDark, autoRestore: false));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/08_student_home_dark.png'));

    await tester.pumpWidget(
      ErpScope(
        store: stuLight,
        child: MaterialApp(theme: buildAppTheme(Brightness.light), home: const ResultsScreen()),
      ),
    );
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/09_student_results_light.png'));

    await tester.pumpWidget(
      ErpScope(
        store: stuDark,
        child: MaterialApp(theme: buildAppTheme(Brightness.dark), home: const ProfileScreen()),
      ),
    );
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/10_student_profile_dark.png'));

    // 5. Teacher Home & Attendance (Light & Dark)
    final tchLight = await _signedInTeacherStore(theme: ThemeMode.light);
    await tester.pumpWidget(SchoolErpApp(key: const ValueKey('tch_light'), store: tchLight, autoRestore: false));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/11_teacher_home_light.png'));

    await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Attendance')));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/12_teacher_attendance_light.png'));

    final tchDark = await _signedInTeacherStore(theme: ThemeMode.dark);
    await tester.pumpWidget(SchoolErpApp(key: const ValueKey('tch_dark'), store: tchDark, autoRestore: false));
    await tester.pumpAndSettle();
    await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Attendance')));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('../docs/screenshots/13_teacher_attendance_dark.png'));
  });

  testWidgets('Small viewport 320x640 at 1.3x text scale has zero layout overflow across portals', (tester) async {
    const compact = Size(320, 640);
    await tester.binding.setSurfaceSize(compact);
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(() {
      tester.binding.setSurfaceSize(null);
      tester.platformDispatcher.clearTextScaleFactorTestValue();
    });

    final stu = await _signedInStudentStore();
    await tester.pumpWidget(SchoolErpApp(store: stu, autoRestore: false));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);

    for (final tab in ['Attendance', 'Fees', 'Homework', 'More']) {
      await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text(tab)));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    }

    final tch = await _signedInTeacherStore();
    await tester.pumpWidget(SchoolErpApp(store: tch, autoRestore: false));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);

    for (final tab in ['Attendance', 'Homework', 'More']) {
      await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text(tab)));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: 'Unexpected layout error on Teacher $tab tab');
    }
  });
}
