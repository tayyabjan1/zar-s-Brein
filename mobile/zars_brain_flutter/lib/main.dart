import 'package:flutter/material.dart';
import 'screens/finance_screen.dart';
import 'screens/goals_products_screens.dart';
import 'screens/home_screen.dart';
import 'screens/leads_screen.dart';
import 'screens/login_screen.dart';
import 'screens/more_screen.dart';
import 'screens/projects_screen.dart';
import 'services/erp_store.dart';
import 'theme/apple_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ZarsBrainApp());
}

class ZarsBrainApp extends StatefulWidget {
  const ZarsBrainApp({super.key});

  @override
  State<ZarsBrainApp> createState() => _ZarsBrainAppState();
}

class _ZarsBrainAppState extends State<ZarsBrainApp> {
  final ErpStore _store = ErpStore();

  @override
  void initState() {
    super.initState();
    _store.init();
  }

  @override
  void dispose() {
    _store.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _store,
      builder: (context, _) {
        return MaterialApp(
          title: "Zar's Brain",
          debugShowCheckedModeBanner: false,
          theme: buildAppleTheme(Brightness.light),
          darkTheme: buildAppleTheme(Brightness.dark),
          themeMode: _store.themeMode,
          home: _store.loading
              ? const Scaffold(body: Center(child: CircularProgressIndicator()))
              : _store.isSignedIn
                  ? MainShell(store: _store)
                  : LoginScreen(store: _store),
        );
      },
    );
  }
}

class MainShell extends StatefulWidget {
  final ErpStore store;
  const MainShell({super.key, required this.store});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  String _tabKey = 'home';

  ErpStore get store => widget.store;

  void _showQuickAdd(BuildContext context) {
    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (store.canEdit('projects'))
              ListTile(
                leading: const Icon(Icons.task_alt_rounded),
                title: const Text('New task'),
                onTap: () {
                  Navigator.pop(ctx);
                  showNewTaskSheet(context, store);
                },
              ),
            if (store.canEdit('leads'))
              ListTile(
                leading: const Icon(Icons.filter_alt_outlined),
                title: const Text('New lead'),
                onTap: () {
                  Navigator.pop(ctx);
                  showNewLeadSheet(context, store);
                },
              ),
            if (store.canEdit('products'))
              ListTile(
                leading: const Icon(Icons.inventory_2_outlined),
                title: const Text('New software product'),
                onTap: () {
                  Navigator.pop(ctx);
                  showProductSheet(context, store);
                },
              ),
            if (store.canEdit('finance'))
              ListTile(
                leading: const Icon(Icons.payments_outlined),
                title: const Text('Record lead payment'),
                onTap: () {
                  Navigator.pop(ctx);
                  showRecordPaymentSheet(context, store);
                },
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final tabs = <(String key, String label, IconData icon)>[
      if (store.canView('dashboard')) ('home', 'Home', Icons.home_rounded),
      if (store.canView('projects')) ('projects', 'Projects', Icons.checklist_rounded),
      if (store.canView('leads')) ('leads', 'Leads', Icons.filter_alt_rounded),
      if (store.canView('finance')) ('finance', 'Finance', Icons.show_chart_rounded),
      ('more', 'More', Icons.more_horiz_rounded),
    ];

    if (!tabs.any((t) => t.$1 == _tabKey)) {
      _tabKey = tabs.first.$1;
    }
    final activeIdx = tabs.indexWhere((t) => t.$1 == _tabKey);

    Widget screen;
    switch (_tabKey) {
      case 'home':
        screen = HomeScreen(
          store: store,
          onGoTab: (k) => setState(() => _tabKey = k),
          onQuickAdd: () => _showQuickAdd(context),
        );
        break;
      case 'projects':
        screen = ProjectsScreen(store: store);
        break;
      case 'leads':
        screen = LeadsScreen(store: store);
        break;
      case 'finance':
        screen = FinanceScreen(store: store);
        break;
      default:
        screen = MoreScreen(store: store);
    }

    return Scaffold(
      body: screen,
      bottomNavigationBar: NavigationBar(
        selectedIndex: activeIdx < 0 ? 0 : activeIdx,
        backgroundColor: c.cell,
        indicatorColor: c.tint.withValues(alpha: 0.14),
        onDestinationSelected: (i) => setState(() => _tabKey = tabs[i].$1),
        destinations: tabs
            .map((t) => NavigationDestination(
                  icon: Icon(t.$3, color: c.sub),
                  selectedIcon: Icon(t.$3, color: c.tint),
                  label: t.$2,
                ))
            .toList(),
      ),
    );
  }
}
