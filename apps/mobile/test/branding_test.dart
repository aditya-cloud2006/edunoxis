import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_erp_mobile/data/models.dart';
import 'package:school_erp_mobile/main.dart';
import 'package:school_erp_mobile/services/api_client.dart';
import 'package:school_erp_mobile/state/erp_store.dart';
import 'package:school_erp_mobile/theme/app_theme.dart';
import 'package:school_erp_mobile/widgets/common.dart';

Future<void> _loadInterFonts() async {
  final loader = FontLoader('Inter');
  for (final path in [
    'assets/fonts/Inter-Regular.ttf',
    'assets/fonts/Inter-Medium.ttf',
    'assets/fonts/Inter-SemiBold.ttf',
    'assets/fonts/Inter-Bold.ttf',
  ]) {
    final file = File(path);
    if (file.existsSync()) {
      final bytes = Uint8List.fromList(file.readAsBytesSync());
      loader.addFont(Future.value(ByteData.view(bytes.buffer)));
    }
  }
  await loader.load();
}

Future<void> _capturePng(WidgetTester tester, GlobalKey key, String filename) async {
  await tester.runAsync(() async {
    final dir = Directory('docs/screenshots');
    if (!dir.existsSync()) dir.createSync(recursive: true);
    final boundary = key.currentContext!.findRenderObject() as RenderRepaintBoundary;
    final img = await boundary.toImage(pixelRatio: 2.0);
    final data = await img.toByteData(format: ui.ImageByteFormat.png);
    File('docs/screenshots/$filename').writeAsBytesSync(data!.buffer.asUint8List());
  });
}

void main() {
  testWidgets('BrandedSplashScreen shows institution name, tagline, Powered by Edunoxis, and skips on tap', (WidgetTester tester) async {
    bool continued = false;
    final branding = SchoolBranding.fromJson({
      'code': 'SVM-01',
      'name': 'Saraswati Vidya Mandir (Demo)',
      'displayName': 'Saraswati Vidya Mandir',
      'shortName': 'SVM',
      'tagline': 'Knowledge · Character · Excellence',
      'institutionType': 'SCHOOL',
    });

    await tester.pumpWidget(
      MaterialApp(
        theme: buildAppTheme(Brightness.light),
        home: BrandedSplashScreen(
          branding: branding,
          onContinue: () => continued = true,
        ),
      ),
    );

    expect(find.text('Saraswati Vidya Mandir'), findsOneWidget);
    expect(find.text('Knowledge · Character · Excellence'), findsOneWidget);
    expect(find.text('Powered by Edunoxis'), findsOneWidget);
    expect(find.text('SVM'), findsOneWidget);

    await tester.tap(find.text('Continue →'));
    await tester.pump();
    expect(continued, isTrue);
  });

  testWidgets('LoginScreen previews public school branding on school code input and captures light/dark screenshots', (WidgetTester tester) async {
    await _loadInterFonts();
    final mockClient = MockClient((req) async {
      if (req.url.path.endsWith('/public/school-branding/SVM-01')) {
        return http.Response(
          jsonEncode({
            'branding': {
              'code': 'SVM-01',
              'displayName': 'Saraswati Vidya Mandir',
              'shortName': 'SVM',
              'tagline': 'Knowledge · Character · Excellence',
              'institutionType': 'SCHOOL',
              'labels': {'unit': 'Class', 'unitPlural': 'Classes', 'unitTeacher': 'Class Teacher'},
            }
          }),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      }
      return http.Response(jsonEncode({}), 404);
    });

    final store = ErpStore(
      apiClient: ErpApiClient(baseUrl: 'https://api.example.com/api/v1', httpClient: mockClient),
      persistSession: false,
    );

    final boundaryKey = GlobalKey();
    tester.view.physicalSize = const Size(390 * 2, 844 * 2);
    tester.view.devicePixelRatio = 2.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      RepaintBoundary(
        key: boundaryKey,
        child: SchoolErpApp(store: store, autoRestore: false),
      ),
    );

    await tester.enterText(find.widgetWithText(TextField, 'School Code'), 'SVM-01');
    await tester.pump(const Duration(milliseconds: 300));
    for (var i = 0; i < 10; i++) {
      await tester.pump();
    }
    await tester.pumpAndSettle();

    expect(find.text('Sign in to Saraswati Vidya Mandir'), findsOneWidget);
    expect(find.text('Knowledge · Character · Excellence'), findsOneWidget);
    await _capturePng(tester, boundaryKey, 'branding_login_light.png');

    store.toggleTheme();
    await tester.pumpAndSettle();
    await _capturePng(tester, boundaryKey, 'branding_login_dark.png');
  });

  testWidgets('COLLEGE teacher login shows splash first, then college terminology without logo crash', (WidgetTester tester) async {
    final mockClient = MockClient((req) async {
      final path = req.url.path;
      if (path.endsWith('/public/auth/login/teacher')) {
        return http.Response(
          jsonEncode({
            'token': 'college-t-tok',
            'user': {'id': 't1', 'name': 'Prof. Menon', 'role': 'TEACHER', 'mustChangePassword': false},
            'school': {
              'id': 'col1',
              'code': 'NEC-01',
              'name': 'Nalanda Engineering College',
              'displayName': 'Nalanda Engineering College',
              'shortName': 'NEC',
              'tagline': 'Innovate & Lead',
              'institutionType': 'COLLEGE',
              'brandColor': '#1d4ed8',
              'labels': {'unit': 'Course', 'unitPlural': 'Courses', 'section': 'Semester', 'unitTeacher': 'Faculty Advisor'},
            },
          }),
          200,
        );
      }
      if (path.endsWith('/teacher/classes')) {
        return http.Response(
          jsonEncode({
            'allocations': [
              {'id': 'a1', 'classId': 'c1', 'subject': 'CS-101', 'cls': {'id': 'c1', 'name': 'B.Tech Sem 1', '_count': {'students': 42}}}
            ],
            'classTeacherClasses': [
              {'id': 'c1', 'name': 'B.Tech Sem 1', '_count': {'students': 42}}
            ],
          }),
          200,
        );
      }
      if (path.endsWith('/teacher/timetable')) return http.Response(jsonEncode({'slots': []}), 200);
      if (path.endsWith('/teacher/notices')) return http.Response(jsonEncode({'notices': []}), 200);
      return http.Response(jsonEncode({}), 200);
    });

    final store = ErpStore(
      apiClient: ErpApiClient(baseUrl: 'https://api.example.com/api/v1', httpClient: mockClient),
      persistSession: false,
    );

    final err = await store.signInTeacherRemote('NEC-01', 'p.menon', 'Secret#1234');
    expect(err, isNull);
    expect(store.showBrandSplash, isTrue);

    await tester.pumpWidget(SchoolErpApp(store: store, autoRestore: false));
    await tester.pump();
    // Branded splash renders immediately after login
    expect(find.text('Nalanda Engineering College'), findsOneWidget);
    expect(find.text('Powered by Edunoxis'), findsOneWidget);
    expect(find.text('NEC'), findsOneWidget);

    // Let animation complete cleanly onto TeacherShellScreen
    await tester.pumpAndSettle();
    expect(find.text('Nalanda Engineering College'), findsOneWidget);
    expect(find.text('Courses'), findsOneWidget);
    expect(find.text('Prof. Menon · Faculty Advisor'), findsOneWidget);
  });
}
