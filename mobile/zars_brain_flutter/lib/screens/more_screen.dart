import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/erp_models.dart';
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
              if (cur.systemRole == 'Admin')
                _row(
                  context,
                  Icons.business_rounded,
                  c.indigo,
                  'Company Profile',
                  'Admin',
                  () => Navigator.push(context, MaterialPageRoute(builder: (_) => CompanyProfileScreen(store: store))),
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
                  await store.checkAppUpdate();
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          ok
                              ? 'Synced · ${store.leads.length} leads, ${store.products.length} products, ${store.tasks.length} tasks'
                              : (store.lastSyncError.isNotEmpty ? store.lastSyncError : 'Could not reach server'),
                        ),
                      ),
                    );
                  }
                },
              ),
              ListTile(
                title: const Text('App version & updates'),
                subtitle: Text(
                  store.hasAppUpdate
                      ? 'v$kAppVersion → v${store.availableUpdate!.latestVersion} available'
                      : 'v$kAppVersion (Build $kAppBuildNumber) · Up to date',
                  style: TextStyle(color: store.hasAppUpdate ? const Color(0xFF8B35FF) : c.sub, fontSize: 12),
                ),
                trailing: Text(
                  store.hasAppUpdate ? 'Install' : 'Check',
                  style: TextStyle(color: store.hasAppUpdate ? const Color(0xFF8B35FF) : c.tint, fontWeight: FontWeight.w700),
                ),
                onTap: () async {
                  if (store.hasAppUpdate && store.availableUpdate != null) {
                    final u = Uri.tryParse(store.availableUpdate!.apkUrl);
                    if (u != null) await launchUrl(u, mode: LaunchMode.externalApplication);
                    return;
                  }
                  final hasUpd = await store.checkAppUpdate(forceNotify: true);
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          hasUpd
                              ? 'Update v${store.availableUpdate!.latestVersion} available! Tap Install.'
                              : 'Zar\'s Brain v$kAppVersion is up to date.',
                        ),
                      ),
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

class CompanyProfileScreen extends StatefulWidget {
  final ErpStore store;
  const CompanyProfileScreen({super.key, required this.store});

  @override
  State<CompanyProfileScreen> createState() => _CompanyProfileScreenState();
}

class _CompanyProfileScreenState extends State<CompanyProfileScreen> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _tagCtrl;
  late final TextEditingController _addrCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _webCtrl;
  late final TextEditingController _taxCtrl;
  late final TextEditingController _currCtrl;
  late final TextEditingController _bankCtrl;
  late final TextEditingController _termsCtrl;
  bool _saving = false;

  ErpStore get store => widget.store;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: store.companyName);
    _tagCtrl = TextEditingController(text: store.companyTagline);
    _addrCtrl = TextEditingController(text: store.companyAddress);
    _phoneCtrl = TextEditingController(text: store.companyPhone);
    _emailCtrl = TextEditingController(text: store.companyEmail);
    _webCtrl = TextEditingController(text: store.companyWebsite);
    _taxCtrl = TextEditingController(text: store.companyTaxId);
    _currCtrl = TextEditingController(text: store.currency);
    _bankCtrl = TextEditingController(text: store.bankDetails);
    _termsCtrl = TextEditingController(text: store.defaultQuoteTerms);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _tagCtrl.dispose();
    _addrCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    _webCtrl.dispose();
    _taxCtrl.dispose();
    _currCtrl.dispose();
    _bankCtrl.dispose();
    _termsCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    if (store.currentUser.systemRole != 'Admin') {
      return Scaffold(appBar: AppBar(title: const Text('Company Profile')), body: const Center(child: Text('Admin access only')));
    }

    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(
        title: const Text('Company Profile'),
        actions: [
          TextButton(
            onPressed: _saving ? null : _save,
            child: Text(_saving ? 'Saving...' : 'Save', style: const TextStyle(fontWeight: FontWeight.w700)),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          const SectionHeader('Identity & Currency'),
          AppleCard(
            child: Column(
              children: [
                TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Company Name *')),
                const SizedBox(height: 10),
                TextField(controller: _tagCtrl, decoration: const InputDecoration(labelText: 'Tagline / Subtitle')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: _taxCtrl, decoration: const InputDecoration(labelText: 'Tax / NTN No.'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: _currCtrl, decoration: const InputDecoration(labelText: 'Currency (e.g. Rs)'))),
                  ],
                ),
              ],
            ),
          ),
          const SectionHeader('Contact & Location'),
          AppleCard(
            child: Column(
              children: [
                TextField(controller: _addrCtrl, decoration: const InputDecoration(labelText: 'Office Address')),
                const SizedBox(height: 10),
                TextField(controller: _phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone / WhatsApp')),
                const SizedBox(height: 10),
                TextField(controller: _emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Official Email')),
                const SizedBox(height: 10),
                TextField(controller: _webCtrl, decoration: const InputDecoration(labelText: 'Website')),
              ],
            ),
          ),
          const SectionHeader('Bank & Payment Details'),
          AppleCard(
            child: TextField(
              controller: _bankCtrl,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'Bank Name, Account Title & IBAN'),
            ),
          ),
          SectionHeader(
            'Default Quotation Terms & Conditions',
            actionLabel: 'Reset default',
            onAction: () => setState(() => _termsCtrl.text = kDefaultQuoteTerms),
          ),
          AppleCard(
            child: TextField(
              controller: _termsCtrl,
              maxLines: 8,
              style: const TextStyle(fontSize: 12.5, height: 1.45),
              decoration: const InputDecoration(border: InputBorder.none, filled: false),
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _saving ? null : _save,
            style: FilledButton.styleFrom(
              backgroundColor: c.tint,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
            child: Text(_saving ? 'Saving...' : 'Save Company Profile'),
          ),
        ],
      ),
    );
  }

  Future<void> _save() async {
    if (_nameCtrl.text.trim().isEmpty) return;
    setState(() => _saving = true);
    final ok = await store.saveCompanyProfile(
      name: _nameCtrl.text,
      tagline: _tagCtrl.text,
      address: _addrCtrl.text,
      phone: _phoneCtrl.text,
      email: _emailCtrl.text,
      website: _webCtrl.text,
      taxId: _taxCtrl.text,
      curr: _currCtrl.text,
      bank: _bankCtrl.text,
      quoteTerms: _termsCtrl.text,
    );
    if (!mounted) return;
    setState(() => _saving = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(ok ? 'Company profile saved' : 'Saved locally')),
    );
    Navigator.pop(context);
  }
}
