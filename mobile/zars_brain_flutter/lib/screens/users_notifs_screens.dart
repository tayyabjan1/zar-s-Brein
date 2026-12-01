import 'package:flutter/material.dart';
import '../models/erp_models.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';

class UsersScreen extends StatelessWidget {
  final ErpStore store;
  const UsersScreen({super.key, required this.store});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final c = AppleColors.of(context);
        final activeCount = store.team.where((u) => u.isActive).length;
        final adminCount = store.team.where((u) => u.systemRole == 'Admin').length;

        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: const Text('Users & Access'),
            actions: [
              if (store.canEdit('users'))
                IconButton(
                  icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
                  onPressed: () => _showUserSheet(context),
                ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              Row(
                children: [
                  Expanded(child: KpiTile(label: 'Total users', value: '${store.team.length}', detail: 'ZarsTech team', dotColor: c.tint)),
                  const SizedBox(width: 10),
                  Expanded(child: KpiTile(label: 'Active', value: '$activeCount', detail: '$adminCount admins', dotColor: c.green)),
                ],
              ),
              SectionHeader(
                'Departments',
                actionLabel: store.canEdit('users') ? 'Add' : null,
                onAction: store.canEdit('users') ? () => _showAddDeptDialog(context) : null,
              ),
              AppleCard(
                padding: const EdgeInsets.all(12),
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: store.departments.map((d) {
                    return InputChip(
                      label: Text(d, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500)),
                      onDeleted: store.canEdit('users') && store.departments.length > 1
                          ? () {
                              final next = store.departments.where((x) => x != d).toList();
                              store.saveDepartments(next);
                            }
                          : null,
                    );
                  }).toList(),
                ),
              ),
              const SectionHeader('Team members'),
              GroupedBox(
                children: store.team.map((u) {
                  final roleCol = u.systemRole == 'Admin' ? c.pink : u.systemRole == 'Manager' ? c.tint : c.green;
                  return ListTile(
                    leading: AvatarBadge(name: u.name, hexColor: u.color, size: 34),
                    title: Text('${u.name}${u.id == store.currentUserId ? ' (You)' : ''}', style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('@${u.username} · ${u.role} · ${u.department}', style: TextStyle(color: c.sub, fontSize: 12)),
                    trailing: StatusChip(u.isActive ? u.systemRole : 'Disabled', u.isActive ? roleCol : c.sub),
                    onTap: store.canEdit('users') ? () => _showUserSheet(context, existing: u) : null,
                  );
                }).toList(),
              ),
            ],
          ),
        );
      },
    );
  }

  void _showAddDeptDialog(BuildContext context) {
    final ctrl = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New department'),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Department name (e.g. Development)'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              final d = ctrl.text.trim();
              if (d.isNotEmpty) {
                store.saveDepartments([...store.departments, d]);
              }
              Navigator.pop(ctx);
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  void _showUserSheet(BuildContext context, {TeamMember? existing}) {
    final isNew = existing == null;
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final userCtrl = TextEditingController(text: existing?.username ?? '');
    final emailCtrl = TextEditingController(text: existing?.email ?? '');
    final roleCtrl = TextEditingController(text: existing?.role ?? 'Team member');
    final passCtrl = TextEditingController();
    final deptOpts = <String>{'General', ...store.departments, if (existing != null && existing.department.isNotEmpty) existing.department}.toList();
    String dept = existing?.department ?? (deptOpts.contains('Development') ? 'Development' : deptOpts.first);
    String sysRole = existing?.systemRole ?? 'Member';
    bool active = existing?.isActive ?? true;
    Map<String, String> acc = sysRole == 'Admin'
        ? defaultModuleAccess('Admin')
        : {...defaultModuleAccess(sysRole), ...(existing?.moduleAccess ?? {})};

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) {
          final isAdm = sysRole == 'Admin';
          return Padding(
            padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 24),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(isNew ? 'New user' : existing.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 12),
                  TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full name *')),
                  const SizedBox(height: 10),
                  TextField(controller: userCtrl, decoration: const InputDecoration(labelText: 'Username *')),
                  const SizedBox(height: 10),
                  TextField(controller: emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
                  const SizedBox(height: 10),
                  TextField(controller: roleCtrl, decoration: const InputDecoration(labelText: 'Job title')),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: deptOpts.contains(dept) ? dept : deptOpts.first,
                    decoration: const InputDecoration(labelText: 'Department'),
                    items: deptOpts.map((d) => DropdownMenuItem(value: d, child: Text(d))).toList(),
                    onChanged: (v) => setS(() => dept = v ?? deptOpts.first),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: sysRole,
                    decoration: const InputDecoration(labelText: 'Role'),
                    items: const [
                      DropdownMenuItem(value: 'Admin', child: Text('Admin (Full all)')),
                      DropdownMenuItem(value: 'Manager', child: Text('Manager')),
                      DropdownMenuItem(value: 'Member', child: Text('Member')),
                    ],
                    onChanged: (v) => setS(() {
                      sysRole = v ?? 'Member';
                      acc = defaultModuleAccess(sysRole);
                    }),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: passCtrl,
                    obscureText: true,
                    decoration: InputDecoration(labelText: isNew ? 'Password *' : 'New password (leave blank to keep)'),
                  ),
                  if (!isNew)
                    SwitchListTile(
                      title: const Text('Account active'),
                      value: active,
                      onChanged: (v) => setS(() => active = v),
                    ),
                  const SectionHeader('Module access'),
                  ...kAllModules.map((m) {
                    final val = isAdm ? 'full' : (acc[m.key] ?? 'none');
                    return Row(
                      children: [
                        Expanded(child: Text(m.label, style: const TextStyle(fontSize: 14))),
                        DropdownButton<String>(
                          value: val,
                          underline: const SizedBox.shrink(),
                          items: const [
                            DropdownMenuItem(value: 'none', child: Text('None')),
                            DropdownMenuItem(value: 'view', child: Text('View')),
                            DropdownMenuItem(value: 'full', child: Text('Full')),
                          ],
                          onChanged: isAdm ? null : (v) => setS(() => acc[m.key] = v ?? 'none'),
                        ),
                      ],
                    );
                  }),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: () async {
                      final target = existing ??
                          TeamMember(
                            id: store.uid('u'),
                            name: '',
                            role: 'Team member',
                            color: '#0071e3',
                            username: '',
                            email: '',
                            systemRole: sysRole,
                            isActive: true,
                            moduleAccess: acc,
                          );
                      target.name = nameCtrl.text.trim();
                      target.username = userCtrl.text.trim().toLowerCase();
                      target.email = emailCtrl.text.trim().toLowerCase();
                      target.role = roleCtrl.text.trim().isEmpty ? 'Team member' : roleCtrl.text.trim();
                      target.department = dept;
                      target.systemRole = sysRole;
                      target.isActive = active;
                      target.moduleAccess = isAdm ? defaultModuleAccess('Admin') : {...acc};

                      final err = await store.saveUser(target, isNew: isNew, newPassword: passCtrl.text);
                      if (!ctx.mounted) return;
                      if (err != null) {
                        ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(err)));
                      } else {
                        Navigator.pop(ctx);
                      }
                    },
                    child: const Text('Save user'),
                  ),
                  if (!isNew && existing.id != store.currentUserId) ...[
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: () async {
                        final err = await store.deleteUser(existing.id);
                        if (!ctx.mounted) return;
                        if (err != null) {
                          ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(err)));
                        } else {
                          Navigator.pop(ctx);
                        }
                      },
                      child: Text('Delete user', style: TextStyle(color: AppleColors.of(ctx).red)),
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class NotificationsScreen extends StatelessWidget {
  final ErpStore store;
  const NotificationsScreen({super.key, required this.store});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final c = AppleColors.of(context);
        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: const Text('Notifications'),
            actions: [
              if (store.notifications.isNotEmpty)
                TextButton(onPressed: store.clearNotifs, child: const Text('Clear')),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              SectionHeader(
                'Recent alerts',
                actionLabel: store.unreadNotifs > 0 ? 'Mark all read' : null,
                onAction: store.markAllNotifsRead,
              ),
              GroupedBox(
                children: store.notifications.isEmpty
                    ? [Padding(padding: const EdgeInsets.all(16), child: Text('No alerts yet.', style: TextStyle(color: c.sub)))]
                    : store.notifications.map((n) => ListTile(
                          leading: Container(width: 10, height: 10, decoration: BoxDecoration(color: parseHexColor(n.color), shape: BoxShape.circle)),
                          title: Text(n.title, style: TextStyle(fontWeight: n.read ? FontWeight.w500 : FontWeight.w700)),
                          subtitle: Text(n.body, style: TextStyle(color: c.sub, fontSize: 13)),
                          trailing: Text(n.time, style: TextStyle(color: c.sub, fontSize: 12)),
                        )).toList(),
              ),
            ],
          ),
        );
      },
    );
  }
}
