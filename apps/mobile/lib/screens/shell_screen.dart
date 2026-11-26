import 'package:flutter/material.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import 'tab_screens.dart';

class AppShellScreen extends StatefulWidget {
  const AppShellScreen({super.key});

  @override
  State<AppShellScreen> createState() => _AppShellScreenState();
}

class _AppShellScreenState extends State<AppShellScreen> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final student = store.currentStudent;
    final c = ErpColors.of(context);

    if (student == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final pages = [
      HomeTab(onSwitchTab: (i) => setState(() => _tab = i)),
      const AttendanceTab(),
      const FeesTab(),
      const HomeworkTab(),
      MoreTab(onSwitchTab: (i) => setState(() => _tab = i)),
    ];

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 14,
        title: Row(
          children: [
            CircleAvatar(
              radius: 17,
              backgroundColor: c.red,
              child: Text(
                student.name.isNotEmpty ? student.name[0] : 'S',
                style: TextStyle(color: c.onRed, fontWeight: FontWeight.w700, fontSize: 13),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(student.name, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                  Text(
                    'Class ${student.className} · Roll ${student.roll}',
                    style: TextStyle(fontSize: 11, color: c.muted, fontWeight: FontWeight.w400),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          if (store.children.length > 1)
            PopupMenuButton<String>(
              tooltip: 'Switch Child',
              icon: const Icon(Icons.switch_account_outlined),
              onSelected: (sid) => store.switchChild(sid),
              itemBuilder: (_) => store.children
                  .map((ch) => PopupMenuItem(value: ch.id, child: Text('${ch.name} (${ch.className})')))
                  .toList(),
            ),
          const ThemeToggleIcon(),
          IconButton(
            tooltip: 'Sign Out',
            icon: const Icon(Icons.logout),
            onPressed: store.signOut,
          ),
        ],
      ),
      body: pages[_tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.calendar_month_outlined), selectedIcon: Icon(Icons.calendar_month), label: 'Attendance'),
          NavigationDestination(icon: Icon(Icons.currency_rupee), label: 'Fees'),
          NavigationDestination(icon: Icon(Icons.edit_note), label: 'Homework'),
          NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view), label: 'More'),
        ],
      ),
    );
  }
}
