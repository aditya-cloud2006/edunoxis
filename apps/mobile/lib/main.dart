import 'package:flutter/material.dart';
import 'screens/login_screen.dart';
import 'screens/shell_screen.dart';
import 'screens/teacher_screens.dart';
import 'state/erp_store.dart';
import 'theme/app_theme.dart';

void main() {
  runApp(SchoolErpApp());
}

class SchoolErpApp extends StatelessWidget {
  final ErpStore store;

  SchoolErpApp({super.key, ErpStore? store}) : store = store ?? ErpStore();

  @override
  Widget build(BuildContext context) {
    return ErpScope(
      store: store,
      child: AnimatedBuilder(
        animation: store,
        builder: (context, _) {
          Widget home = const LoginScreen();
          if (store.isTeacherAuthenticated) {
            home = const TeacherShellScreen();
          } else if (store.isAuthenticated) {
            home = const AppShellScreen();
          }

          return MaterialApp(
            title: 'Edunoxis',
            debugShowCheckedModeBanner: false,
            themeMode: store.themeMode,
            theme: buildAppTheme(Brightness.light),
            darkTheme: buildAppTheme(Brightness.dark),
            home: home,
          );
        },
      ),
    );
  }
}
