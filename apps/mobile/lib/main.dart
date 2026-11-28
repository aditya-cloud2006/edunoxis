import 'package:flutter/material.dart';
import 'screens/login_screen.dart';
import 'screens/shell_screen.dart';
import 'screens/teacher_screens.dart';
import 'state/erp_store.dart';
import 'theme/app_theme.dart';
import 'widgets/common.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(SchoolErpApp());
}

class SchoolErpApp extends StatefulWidget {
  final ErpStore store;
  final bool autoRestore;

  SchoolErpApp({super.key, ErpStore? store, this.autoRestore = true})
      : store = store ?? ErpStore();

  @override
  State<SchoolErpApp> createState() => _SchoolErpAppState();
}

class _SchoolErpAppState extends State<SchoolErpApp> {
  @override
  void initState() {
    super.initState();
    if (widget.autoRestore) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        widget.store.restoreSession();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    return ErpScope(
      store: store,
      child: AnimatedBuilder(
        animation: store,
        builder: (context, _) {
          Widget home = const LoginScreen();
          if (store.isRestoring) {
            home = const Scaffold(body: Center(child: CircularProgressIndicator()));
          } else if (store.mustChangePassword) {
            home = const ForcePasswordChangeScreen();
          } else if (store.showBrandSplash && store.schoolBranding != null && (store.isAuthenticated || store.isTeacherAuthenticated)) {
            home = BrandedSplashScreen(
              branding: store.schoolBranding!,
              onContinue: store.dismissBrandSplash,
            );
          } else if (store.isTeacherAuthenticated) {
            home = const TeacherShellScreen();
          } else if (store.isAuthenticated) {
            home = const AppShellScreen();
          }

          final accent = store.brandAccentColor;
          final appTitle = store.schoolBranding?.shortName.isNotEmpty == true
              ? '${store.schoolBranding!.shortName} - Campus'
              : 'Edunoxis';

          return MaterialApp(
            title: appTitle,
            debugShowCheckedModeBanner: false,
            themeMode: store.themeMode,
            theme: buildAppTheme(Brightness.light, brandColor: accent),
            darkTheme: buildAppTheme(Brightness.dark, brandColor: accent),
            home: home,
          );
        },
      ),
    );
  }
}
