import 'package:flutter/material.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';
import 'goals_products_screens.dart';
import 'quotes_proposals_screens.dart';
import 'users_notifs_screens.dart';

class MoreScreen extends StatelessWidget {
  final ErpStore store;
  const MoreScreen({super.key, required this.store});

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final cur = store.currentUser;

    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(title: const Text('More')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          GroupedBox(
            children: [
              _row(
                context,
                Icons.notifications_rounded,
                c.red,
                'Notifications',
                store.unreadNotifs > 0 ? '${store.unreadNotifs} new' : '${store.notifications.length}',
                () => Navigator.push(context, MaterialPageRoute(builder: (_) => NotificationsScreen(store: store))),
              ),
              if (store.canView('products'))
                _row(
                  context,
                  Icons.inventory_2_rounded,
                  c.teal,
                  'Software products',
                  '${store.products.length}',
                  () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProductsScreen(store: store))),
                ),
              if (store.canView('quotes'))
                _row(
                  context,
                  Icons.description_rounded,
                  c.indigo,
                  'Quotations',
                  '${store.quotes.length}',
                  () => Navigator.push(context, MaterialPageRoute(builder: (_) => QuotesScreen(store: store))),
                ),
              if (store.canView('proposals'))
                _row(
                  context,
                  Icons.assignment_turned_in_rounded,
                  c.orange,
                  'Proposals',
                  '${store.proposals.length}',
                  () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProposalsScreen(store: store))),
                ),
              if (store.canView('goals'))
                _row(
                  context,
                  Icons.track_changes_rounded,
                  c.pink,
                  'Goals',
                  '${store.goals.length}',
                  () => Navigator.push(context, MaterialPageRoute(builder: (_) => GoalsScreen(store: store))),
                ),
              if (store.canView('users'))
                _row(
                  context,
                  Icons.group_rounded,
                  c.tint,
                  'Users & access',
                  '${store.team.length}',
                  () => Navigator.push(context, MaterialPageRoute(builder: (_) => UsersScreen(store: store))),
                ),
            ],
          ),
          const SizedBox(height: 16),
          GroupedBox(
            children: [
              ListTile(
                leading: AvatarBadge(name: cur.name, hexColor: cur.color, size: 34),
                title: Text(cur.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text('${cur.systemRole} · @${cur.username}', style: TextStyle(color: c.sub, fontSize: 12.5)),
              ),
              ListTile(
                title: const Text('Appearance'),
                trailing: Text(store.themeMode == ThemeMode.dark ? 'Dark' : 'Light', style: TextStyle(color: c.sub)),
                onTap: store.toggleTheme,
              ),
              ListTile(
                title: const Text('Server sync'),
                subtitle: Text(store.apiUrl.isEmpty ? 'Offline mode' : store.apiUrl, style: TextStyle(color: c.sub, fontSize: 12)),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => _showServerDialog(context),
              ),
              ListTile(
                title: const Text('Sync now'),
                trailing: store.syncing
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : Text('Refresh', style: TextStyle(color: c.tint, fontWeight: FontWeight.w600)),
                onTap: () async {
                  final ok = await store.pullFromApi(silent: false);
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(ok ? 'Synced with Zar\'s Brain server' : 'Could not reach server')),
                    );
                  }
                },
              ),
              ListTile(
                title: Text('Sign out', style: TextStyle(color: c.red, fontWeight: FontWeight.w600)),
                onTap: () => store.signOut(),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _row(BuildContext context, IconData icon, Color bg, String title, String value, VoidCallback onTap) {
    final c = AppleColors.of(context);
    return ListTile(
      leading: Container(
        width: 30,
        height: 30,
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
        child: Icon(icon, color: Colors.white, size: 17),
      ),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w500)),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(value, style: TextStyle(color: c.sub, fontSize: 14)),
          const SizedBox(width: 4),
          Icon(Icons.chevron_right_rounded, color: c.sub, size: 18),
        ],
      ),
      onTap: onTap,
    );
  }

  void _showServerDialog(BuildContext context) {
    final ctrl = TextEditingController(text: store.apiUrl);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Server sync URL'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(hintText: 'http://192.168.1.x:5270 or https://...'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              store.setServerUrl(ctrl.text);
              Navigator.pop(ctx);
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }
}
