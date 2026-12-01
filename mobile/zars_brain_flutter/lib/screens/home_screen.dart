import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';
import 'goals_products_screens.dart';
import 'leads_screen.dart';
import 'projects_screen.dart';
import 'users_notifs_screens.dart';

class HomeScreen extends StatelessWidget {
  final ErpStore store;
  final ValueChanged<String> onGoTab;
  final VoidCallback onQuickAdd;

  const HomeScreen({
    super.key,
    required this.store,
    required this.onGoTab,
    required this.onQuickAdd,
  });

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final f = store.calcFinance();
    final vTasks = store.visibleTasks;
    final vLeads = store.visibleLeads;
    final openTasks = vTasks.where((t) => t.status != 'done').toList();
    final overdueCount = openTasks.where((t) => store.daysDiff(t.dueDate) < 0).length;
    final soon = openTasks.where((t) => store.daysDiff(t.dueDate) <= 7).toList()
      ..sort((a, b) => a.dueDate.compareTo(b.dueDate));
    final visibleActs = store.activity.where((a) => store.canSeeActivity(a.text)).take(6).toList();

    final sFin = store.canView('finance');
    final sProj = store.canView('projects');
    final sLead = store.canView('leads');
    final sGoal = store.canView('goals');
    final sProd = store.canView('products');

    final tiles = <Widget>[];
    if (sFin) {
      tiles.add(KpiTile(
        label: 'Expected',
        value: store.compactMoney(f.expectedTotal),
        detail: 'Quotation + Near + Dev',
        dotColor: c.indigo,
        onTap: () => onGoTab('finance'),
      ));
      tiles.add(KpiTile(
        label: 'Received',
        value: store.compactMoney(f.received),
        detail: '1x ${store.compactMoney(f.oneTimeReceived)} · Rec ${store.compactMoney(f.activeRecurring)}',
        dotColor: c.green,
        onTap: () => onGoTab('finance'),
      ));
    }
    if (sProj) {
      tiles.add(KpiTile(
        label: 'Open tasks',
        value: '${openTasks.length}',
        detail: overdueCount > 0 ? '$overdueCount overdue' : 'None overdue',
        detailColor: overdueCount > 0 ? c.red : c.sub,
        dotColor: c.tint,
        onTap: () => onGoTab('projects'),
      ));
    }
    if (sLead) {
      tiles.add(KpiTile(
        label: 'Open leads',
        value: '${f.openLeads.length}',
        detail: sFin ? '${store.compactMoney(f.pipeline)} pipeline' : '${vLeads.length} total leads',
        dotColor: c.orange,
        onTap: () => onGoTab('leads'),
      ));
    }
    if (sProd && tiles.length < 4) {
      tiles.add(KpiTile(
        label: 'Products',
        value: '${store.products.length}',
        detail: 'Ready to share',
        dotColor: c.teal,
        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProductsScreen(store: store))),
      ));
    }
    if (sGoal && tiles.length < 4) {
      tiles.add(KpiTile(
        label: 'Goals',
        value: '${store.goals.length}',
        detail: 'Active targets',
        dotColor: c.pink,
        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => GoalsScreen(store: store))),
      ));
    }

    final months = store.lastSixMonths();
    final inVals = months
        .map((m) => store.payments.where((p) => p.leadId.isNotEmpty && p.date.startsWith(m.$1)).fold(0.0, (s, p) => s + p.amount))
        .toList();
    final outVals = months
        .map((m) => store.expenses.where((e) => e.date.startsWith(m.$1)).fold(0.0, (s, e) => s + e.amount))
        .toList();

    return Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => store.pullFromApi(silent: false),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
            children: [
              Row(
                children: [
                  Image.asset('assets/zarstech-logo.png', width: 28, height: 28, fit: BoxFit.contain),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          DateFormat('EEEE, d MMMM').format(DateTime.now()),
                          style: TextStyle(color: c.sub, fontSize: 12.5, fontWeight: FontWeight.w500),
                        ),
                        Text(
                          'Today',
                          style: TextStyle(color: c.ink, fontSize: 28, fontWeight: FontWeight.w700, letterSpacing: -0.7),
                        ),
                      ],
                    ),
                  ),
                  ThemePillSwitch(isDark: store.themeMode == ThemeMode.dark, onToggle: store.toggleTheme),
                  const SizedBox(width: 6),
                  Stack(
                    children: [
                      IconButton(
                        icon: Icon(Icons.notifications_none_rounded, color: c.ink),
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => NotificationsScreen(store: store))),
                      ),
                      if (store.unreadNotifs > 0)
                        Positioned(
                          right: 10,
                          top: 10,
                          child: Container(width: 8, height: 8, decoration: BoxDecoration(color: c.red, shape: BoxShape.circle)),
                        ),
                    ],
                  ),
                  IconButton(
                    icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
                    onPressed: onQuickAdd,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (tiles.isNotEmpty)
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 1.45,
                  children: tiles,
                ),
              if (sGoal && store.goals.isNotEmpty) ...[
                const SizedBox(height: 14),
                AppleCard(
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => GoalsScreen(store: store))),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text('Goals', style: TextStyle(color: c.ink, fontSize: 16, fontWeight: FontWeight.w600)),
                          const Spacer(),
                          Icon(Icons.chevron_right_rounded, color: c.sub, size: 20),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          ActivityRings(
                            size: 108,
                            strokeWidth: 11,
                            rings: store.goals.take(3).map((g) {
                              final v = store.goalCurrentValue(g);
                              final pct = g.target > 0 ? (v / g.target * 100) : 0.0;
                              return (pct, parseHexColor(g.color));
                            }).toList(),
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: store.goals.take(3).map((g) {
                                final v = store.goalCurrentValue(g);
                                final fmtV = g.metric == 'revenue' ? store.compactMoney(v) : '${v.round()}';
                                final fmtT = g.metric == 'revenue' ? store.compactMoney(g.target) : '${g.target.round()}';
                                return Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(g.name, style: TextStyle(color: c.sub, fontSize: 12), overflow: TextOverflow.ellipsis),
                                      RichText(
                                        text: TextSpan(
                                          children: [
                                            TextSpan(text: fmtV, style: TextStyle(color: parseHexColor(g.color), fontSize: 16, fontWeight: FontWeight.w700)),
                                            TextSpan(text: ' / $fmtT', style: TextStyle(color: c.sub, fontSize: 12)),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              }).toList(),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
              if (sFin) ...[
                const SizedBox(height: 14),
                AppleCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text('Cash flow', style: TextStyle(color: c.ink, fontSize: 16, fontWeight: FontWeight.w600)),
                          const Spacer(),
                          _dotLabel(c.green, 'In', c),
                          const SizedBox(width: 10),
                          _dotLabel(c.orange, 'Out', c),
                        ],
                      ),
                      const SizedBox(height: 12),
                      BarChartWidget(
                        labels: months.map((m) => m.$2).toList(),
                        series: [(c.green, inVals), (c.orange, outVals)],
                      ),
                    ],
                  ),
                ),
              ],
              if (sProj) ...[
                const SectionHeader('Due this week'),
                GroupedBox(
                  children: soon.isEmpty
                      ? [Padding(padding: const EdgeInsets.all(16), child: Text('Nothing due this week', style: TextStyle(color: c.sub)))]
                      : soon.take(5).map((t) {
                          final u = store.userById(t.assignedToId);
                          final p = store.projectById(t.projectId);
                          final d = store.daysDiff(t.dueDate);
                          return ListTile(
                            leading: AvatarBadge(name: u.name, hexColor: u.color, size: 32),
                            title: Text(t.title, style: TextStyle(color: c.ink, fontSize: 15, fontWeight: FontWeight.w500)),
                            subtitle: Text(p?.name ?? 'Project', style: TextStyle(color: c.sub, fontSize: 12.5)),
                            trailing: Text(
                              d < 0 ? '${-d}d late' : d == 0 ? 'Today' : store.fmtDate(t.dueDate),
                              style: TextStyle(color: d < 0 ? c.red : d == 0 ? c.orange : c.sub, fontSize: 12.5, fontWeight: FontWeight.w600),
                            ),
                            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => TaskDetailScreen(store: store, taskId: t.id))),
                          );
                        }).toList(),
                ),
              ],
              const SectionHeader('Recent activity'),
              GroupedBox(
                children: visibleActs.isEmpty
                    ? [Padding(padding: const EdgeInsets.all(16), child: Text('No recent activity yet', style: TextStyle(color: c.sub)))]
                    : visibleActs
                        .map((a) => ListTile(
                              dense: true,
                              title: Text(a.text, style: TextStyle(color: c.ink, fontSize: 14)),
                              trailing: Text(store.fmtDate(a.date), style: TextStyle(color: c.sub, fontSize: 12)),
                            ))
                        .toList(),
              ),
              if (sLead && vLeads.isNotEmpty) ...[
                const SectionHeader('Latest leads'),
                GroupedBox(
                  children: vLeads.reversed.take(3).map((l) {
                    final st = store.stageById(l.stageId);
                    return ListTile(
                      title: Text(l.company, style: TextStyle(color: c.ink, fontWeight: FontWeight.w600)),
                      subtitle: StatusChip(st.name, parseHexColor(st.color)),
                      trailing: Text(store.compactMoney(l.value), style: TextStyle(color: c.ink, fontWeight: FontWeight.w600)),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => LeadDetailScreen(store: store, leadId: l.id))),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _dotLabel(Color dot, String text, AppleColors c) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(width: 7, height: 7, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
          const SizedBox(width: 4),
          Text(text, style: TextStyle(color: c.sub, fontSize: 12)),
        ],
      );
}
