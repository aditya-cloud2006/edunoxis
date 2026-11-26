import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:school_erp_mobile/main.dart';
import 'package:school_erp_mobile/state/erp_store.dart';

void main() {
  testWidgets(
    'Student/Parent OTP sign-in, fee payment, and homework submission',
    (WidgetTester tester) async {
      final store = ErpStore();
      await tester.pumpWidget(SchoolErpApp(store: store));

      expect(find.text('Send OTP'), findsOneWidget);
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();

      expect(find.text('Sign In'), findsOneWidget);
      await tester.tap(find.text('Sign In'));
      await tester.pumpAndSettle();

      expect(find.text('Priya Gupta'), findsOneWidget);
      expect(find.text('Pending Homework'), findsOneWidget);

      await tester.tap(
        find.descendant(
          of: find.byType(NavigationBar),
          matching: find.text('Fees'),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Fees & Receipts'), findsOneWidget);

      await tester.tap(find.text('Pay Now (UPI / Card)'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay ₹4,500'));
      await tester.pumpAndSettle();
      expect(find.text('Receipt · RCP-2706'), findsOneWidget);
      await tester.tap(find.text('Close'));
      await tester.pumpAndSettle();
      expect(find.text('All Dues Cleared'), findsOneWidget);

      await tester.tap(
        find.descendant(
          of: find.byType(NavigationBar),
          matching: find.text('Homework'),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Upload & Submit').first);
      await tester.pumpAndSettle();
      expect(find.text('Submitted'), findsWidgets);

      await tester.tap(find.byIcon(Icons.dark_mode_outlined));
      await tester.pumpAndSettle();
      expect(store.isDark, isTrue);
    },
  );

  testWidgets('Teacher sign-in, attendance save, and homework publish', (
    WidgetTester tester,
  ) async {
    final store = ErpStore();
    await tester.pumpWidget(SchoolErpApp(store: store));

    await tester.tap(find.text('Teacher'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Sign In as Teacher'));
    await tester.pumpAndSettle();

    expect(find.text('Welcome, Rajni Gupta'), findsOneWidget);

    await tester.tap(
      find.descendant(
        of: find.byType(NavigationBar),
        matching: find.text('Attendance'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('Taking Attendance For:'), findsOneWidget);
    final verticalList = find.byType(Scrollable).first;
    await tester.scrollUntilVisible(find.textContaining('Save Attendance ('), 200, scrollable: verticalList);
    await tester.tap(find.textContaining('Save Attendance ('));
    await tester.pumpAndSettle();
    expect(find.textContaining('Attendance saved for Class 6-B'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Previous Attendance · Class 6-B'), 200, scrollable: verticalList);
    expect(find.text('Previous Attendance · Class 6-B'), findsOneWidget);

    await tester.tap(
      find.descendant(
        of: find.byType(NavigationBar),
        matching: find.text('Homework'),
      ),
    );
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Algebra Practice Sheet');
    await tester.tap(find.widgetWithText(FilledButton, 'Publish Homework'));
    await tester.pumpAndSettle();
    expect(find.text('Algebra Practice Sheet'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.logout));
    await tester.pumpAndSettle();
    expect(find.text('Send OTP'), findsOneWidget);
  });
}
