import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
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

    final upd = store.availableUpdate;
    final showUpdateBar = store.hasAppUpdate && !store.updateBannerDismissed && upd != null;

    return Scaffold(
      body: Column(
        children: [
          if (showUpdateBar)
            SafeArea(
              bottom: false,
              child: Container(
                margin: const EdgeInsets.fromLTRB(12, 8, 12, 4),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFF5420A8), Color(0xFF8B35FF)]),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.system_update_rounded, color: Colors.white, size: 22),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Update v${upd.latestVersion} available', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13.5)),
                          if (upd.releaseNotes.isNotEmpty)
                            Text(upd.releaseNotes, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white70, fontSize: 11.5)),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF5420A8),
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        minimumSize: Size.zero,
                      ),
                      onPressed: () async {
                        final u = Uri.tryParse(upd.apkUrl);
                        if (u != null) await launchUrl(u, mode: LaunchMode.externalApplication);
                      },
                      child: const Text('Update', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5)),
                    ),
                    if (!upd.mandatory)
                      IconButton(
                        icon: const Icon(Icons.close_rounded, color: Colors.white70, size: 18),
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                        onPressed: store.dismissUpdateBanner,
                      ),
                  ],
                ),
              ),
            ),
          if (store.lastSyncError.isNotEmpty)
            SafeArea(
              bottom: false,
              child: Container(
                margin: const EdgeInsets.fromLTRB(12, 6, 12, 0),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: c.red.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: c.red.withValues(alpha: 0.35)),
                ),
                child: Row(
                  children: [
                    Icon(Icons.cloud_off_rounded, color: c.red, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(store.lastSyncError, style: TextStyle(color: c.red, fontSize: 12, fontWeight: FontWeight.w600)),
                    ),
                    TextButton(
                      onPressed: () => store.pullFromApi(silent: false),
                      child: const Text('Retry', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
                    ),
                  ],
                ),
              ),
            ),
          Expanded(child: screen),
        ],
      ),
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
