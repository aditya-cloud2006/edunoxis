import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:school_erp_mobile/screens/component_gallery_screen.dart';
import 'package:school_erp_mobile/state/erp_store.dart';
import 'package:school_erp_mobile/theme/app_theme.dart';
import 'package:school_erp_mobile/widgets/common.dart';

Widget _wrap(Widget child, {ThemeMode mode = ThemeMode.light, double textScale = 1.0, Size size = const Size(360, 800)}) {
  return MediaQuery(
    data: MediaQueryData(size: size, textScaler: TextScaler.linear(textScale)),
    child: MaterialApp(
      theme: buildAppTheme(Brightness.light),
      darkTheme: buildAppTheme(Brightness.dark),
      themeMode: mode,
      home: Scaffold(body: SingleChildScrollView(padding: const EdgeInsets.all(AppSpacing.lg), child: child)),
    ),
  );
}

void main() {
  testWidgets('StatusChip renders semantic labels and icons cleanly across light and dark modes', (tester) async {
    for (final mode in [ThemeMode.light, ThemeMode.dark]) {
      await tester.pumpWidget(
        _wrap(
          const Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              StatusChip('PAID'),
              StatusChip('DUE'),
              StatusChip('OVERDUE'),
              StatusChip('PRESENT'),
              StatusChip('ABSENT'),
              StatusChip('LATE'),
            ],
          ),
          mode: mode,
        ),
      );
      expect(find.text('Paid'), findsOneWidget);
      expect(find.text('Due'), findsOneWidget);
      expect(find.text('Overdue'), findsOneWidget);
      expect(find.text('Present'), findsOneWidget);
      expect(find.text('Absent'), findsOneWidget);
      expect(find.text('Late'), findsOneWidget);
    }
  });

  testWidgets('PrimaryButton handles tap when idle and disables tap while loading', (tester) async {
    var tapped = 0;
    await tester.pumpWidget(
      _wrap(
        Column(
          children: [
            PrimaryButton(label: 'Continue', onPressed: () => tapped++),
            const SizedBox(height: AppSpacing.md),
            PrimaryButton(label: 'Saving', loading: true, onPressed: () => tapped++),
          ],
        ),
      ),
    );

    await tester.tap(find.text('Continue'));
    await tester.pump();
    expect(tapped, 1);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    await tester.tap(find.byType(FilledButton).last);
    await tester.pump();
    expect(tapped, 1);
  });

  testWidgets('EmptyState and ErrorState render content and trigger callbacks', (tester) async {
    var emptyActionTapped = false;
    var retryTapped = false;

    await tester.pumpWidget(
      _wrap(
        Column(
          children: [
            EmptyState(
              title: 'No homework assigned',
              message: 'Assignments posted by teachers appear here.',
              actionLabel: 'Refresh',
              onAction: () => emptyActionTapped = true,
            ),
            const SizedBox(height: AppSpacing.lg),
            ErrorState(
              message: 'Network timeout',
              onRetry: () => retryTapped = true,
            ),
          ],
        ),
      ),
    );

    expect(find.text('No homework assigned'), findsOneWidget);
    expect(find.text('Network timeout'), findsOneWidget);

    await tester.tap(find.text('Refresh'));
    await tester.pump();
    expect(emptyActionTapped, isTrue);

    await tester.tap(find.text('Retry'));
    await tester.pump();
    expect(retryTapped, isTrue);
  });

  testWidgets('OtpInput captures 6 digits, emits updates, and fires onCompleted', (tester) async {
    var latest = '';
    var completed = false;

    await tester.pumpWidget(
      _wrap(
        OtpInput(
          onChanged: (v) => latest = v,
          onCompleted: () => completed = true,
        ),
      ),
    );

    final fields = find.byType(TextField);
    expect(fields, findsNWidgets(6));

    const digits = ['1', '2', '3', '4', '5', '6'];
    for (var i = 0; i < digits.length; i++) {
      await tester.enterText(fields.at(i), digits[i]);
      await tester.pump();
    }

    expect(latest, '123456');
    expect(completed, isTrue);
  });

  testWidgets('ComponentGalleryScreen renders without overflow on 320x640 at 1.3x text scale', (tester) async {
    await tester.binding.setSurfaceSize(const Size(320, 640));
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(() {
      tester.binding.setSurfaceSize(null);
      tester.platformDispatcher.clearTextScaleFactorTestValue();
    });

    await tester.pumpWidget(
      ErpScope(
        store: ErpStore(persistSession: false),
        child: MaterialApp(
          theme: buildAppTheme(Brightness.light),
          home: const ComponentGalleryScreen(),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Design System Gallery'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
