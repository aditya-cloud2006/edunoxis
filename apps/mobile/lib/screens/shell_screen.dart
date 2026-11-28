import 'package:flutter/material.dart';
import '../state/erp_store.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import 'detail_screens.dart';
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
    final p = context.palette;

    if (student == null) {
      return const AppScaffold(
        showBack: false,
        title: 'Edunoxis',
        body: SkeletonLoader(itemCount: 4, showHero: true),
      );
    }

    final pages = [
      HomeTab(onSwitchTab: (i) => setState(() => _tab = i)),
      const AttendanceTab(),
      const FeesTab(),
      const HomeworkTab(),
      MoreTab(onSwitchTab: (i) => setState(() => _tab = i)),
    ];

    return AppScaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        titleSpacing: AppSpacing.screenHorizontal(context),
        title: Row(
          children: [
            if (store.schoolBranding != null) ...[
              SchoolBrandAvatar(branding: store.schoolBranding, size: 32),
              const SizedBox(width: AppSpacing.sm),
            ],
            Expanded(
              child: ChildSwitcher(
                student: student,
                children: store.children,
                onSelectChild: (sid) async {
                  try {
                    await store.switchChild(sid);
                    if (context.mounted) showAppSnackBar(context, 'Switched student profile');
                  } catch (e) {
                    if (context.mounted) showAppSnackBar(context, e.toString(), isError: true);
                  }
                },
              ),
            ),
          ],
        ),
        actions: [
          const ThemeToggleIcon(),
          IconButton(
            tooltip: 'Student Profile & Settings',
            icon: const Icon(Icons.person_outline_rounded, size: AppSizes.inlineIcon),
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ProfileScreen()),
            ),
          ),
        ],
      ),
      body: IndexedStack(index: _tab, children: pages),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: p.border, width: AppSizes.borderThin)),
        ),
        child: NavigationBar(
          selectedIndex: _tab,
          animationDuration: AppDurations.normal,
          onDestinationSelected: (i) => setState(() => _tab = i),
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home_rounded),
              label: 'Home',
            ),
            NavigationDestination(
              icon: Icon(Icons.calendar_month_outlined),
              selectedIcon: Icon(Icons.calendar_month_rounded),
              label: 'Attendance',
            ),
            NavigationDestination(
              icon: Icon(Icons.account_balance_wallet_outlined),
              selectedIcon: Icon(Icons.account_balance_wallet_rounded),
              label: 'Fees',
            ),
            NavigationDestination(
              icon: Icon(Icons.assignment_outlined),
              selectedIcon: Icon(Icons.assignment_rounded),
              label: 'Homework',
            ),
            NavigationDestination(
              icon: Icon(Icons.grid_view_outlined),
              selectedIcon: Icon(Icons.grid_view_rounded),
              label: 'More',
            ),
          ],
        ),
      ),
    );
  }
}
