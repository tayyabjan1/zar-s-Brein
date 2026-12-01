import 'package:flutter/material.dart';
import '../models/erp_models.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';

const _kStatuses = [
  ('todo', 'To do', Color(0xFF8E8E93)),
  ('doing', 'In progress', Color(0xFF0A84FF)),
  ('review', 'Review', Color(0xFFFF9F0A)),
  ('done', 'Done', Color(0xFF30B14C)),
];

class ProjectsScreen extends StatefulWidget {
  final ErpStore store;
  const ProjectsScreen({super.key, required this.store});

  @override
  State<ProjectsScreen> createState() => _ProjectsScreenState();
}

class _ProjectsScreenState extends State<ProjectsScreen> {
  String _seg = 'board';
  String _projFilter = 'all';

  ErpStore get store => widget.store;

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final ts = store.visibleTasks.where((t) => _projFilter == 'all' || t.projectId == _projFilter).toList();

    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(
        title: const Text('Projects'),
        actions: [
          if (store.canEdit('projects'))
            IconButton(
              icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
              onPressed: () => showNewTaskSheet(context, store),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => store.pullFromApi(silent: false),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
          children: [
            AppleSegment(
              items: const [
                ('board', 'Board'),
                ('list', 'List'),
                ('projects', 'Projects'),
                ('team', 'Team'),
              ],
              selected: _seg,
              onChanged: (v) => setState(() => _seg = v),
            ),
            if (_seg == 'board' || _seg == 'list') ...[
              const SizedBox(height: 10),
              SizedBox(
                height: 36,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        selected: _projFilter == 'all',
                        label: const Text('All projects', style: TextStyle(fontSize: 12.5)),
                        onSelected: (_) => setState(() => _projFilter = 'all'),
                      ),
                    ),
                    ...store.projects.map((p) => Padding(
                          padding: const EdgeInsets.only(right: 6),
                          child: ChoiceChip(
                            selected: _projFilter == p.id,
                            label: Text(p.name.split(' — ').first, style: const TextStyle(fontSize: 12.5)),
                            onSelected: (_) => setState(() => _projFilter = p.id),
                          ),
                        )),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 12),
            if (_seg == 'board') _buildBoard(c, ts),
            if (_seg == 'list') ..._buildList(c, ts),
            if (_seg == 'projects') ..._buildProjects(c),
            if (_seg == 'team') ..._buildTeam(c),
          ],
        ),
      ),
    );
  }

  Widget _buildBoard(AppleColors c, List<ProjectTask> ts) {
    return SizedBox(
      height: MediaQuery.of(context).size.height * 0.62,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: _kStatuses.length,
        separatorBuilder: (_, __) => const SizedBox(width: 12),
        itemBuilder: (_, i) {
          final (key, label, col) = _kStatuses[i];
          final items = ts.where((t) => t.status == key).toList();
          return Container(
            width: 272,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: c.cell2.withValues(alpha: 0.45), borderRadius: BorderRadius.circular(18)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(width: 9, height: 9, decoration: BoxDecoration(color: col, shape: BoxShape.circle)),
                    const SizedBox(width: 7),
                    Text(label, style: TextStyle(color: c.ink, fontWeight: FontWeight.w600, fontSize: 14)),
                    const Spacer(),
                    Text('${items.length}', style: TextStyle(color: c.sub, fontSize: 12.5, fontWeight: FontWeight.w600)),
                  ],
                ),
                const SizedBox(height: 10),
                Expanded(
                  child: ListView(
                    children: [
                      ...items.map((t) {
                        final p = store.projectById(t.projectId);
                        final pCol = parseHexColor(p?.color ?? '#0a84ff');
                        final u = store.userById(t.assignedToId);
                        final doneSubs = t.subtasks.where((s) => s.done).length;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: AppleCard(
                            padding: const EdgeInsets.all(12),
                            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => TaskDetailScreen(store: store, taskId: t.id))),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    if (t.clientName.isNotEmpty)
                                      StatusChip(t.clientName, c.purple)
                                    else if (p != null)
                                      StatusChip(p.name.split(' — ').first, pCol),
                                    const Spacer(),
                                    Container(
                                      width: 8,
                                      height: 8,
                                      decoration: BoxDecoration(
                                        color: t.priority == 'High' ? c.red : t.priority == 'Medium' ? c.orange : c.sub,
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Text(t.title, style: TextStyle(color: c.ink, fontSize: 14.5, fontWeight: FontWeight.w600)),
                                if (t.description.trim().isNotEmpty) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    t.description.trim(),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(color: c.sub, fontSize: 11.5),
                                  ),
                                ],
                                const SizedBox(height: 8),
                                AppleProgressBar(pct: t.progressPct.toDouble(), color: pCol),
                                const SizedBox(height: 8),
                                Row(
                                  children: [
                                    AvatarBadge(name: u.name, hexColor: u.color, size: 22),
                                    const SizedBox(width: 6),
                                    Text('${t.progressPct}%', style: TextStyle(color: c.sub, fontSize: 12)),
                                    if (t.subtasks.isNotEmpty) ...[
                                      const SizedBox(width: 8),
                                      Text('☑ $doneSubs/${t.subtasks.length}', style: TextStyle(color: c.sub, fontSize: 12)),
                                    ],
                                    const Spacer(),
                                    Text(
                                      store.fmtDate(t.dueDate),
                                      style: TextStyle(color: t.status != 'done' && store.daysDiff(t.dueDate) < 0 ? c.red : c.sub, fontSize: 11.5),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                      if (store.canEdit('projects'))
                        OutlinedButton.icon(
                          onPressed: () => showNewTaskSheet(context, store, status: key, projectId: _projFilter == 'all' ? null : _projFilter),
                          icon: const Icon(Icons.add, size: 16),
                          label: const Text('Add task'),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  List<Widget> _buildList(AppleColors c, List<ProjectTask> ts) {
    final out = <Widget>[];
    for (final (key, label, col) in _kStatuses) {
      final items = ts.where((t) => t.status == key).toList();
      if (items.isEmpty) continue;
      out.add(SectionHeader('$label · ${items.length}'));
      out.add(GroupedBox(
        children: items.map((t) {
          final u = store.userById(t.assignedToId);
          return ListTile(
            title: Text(t.title, style: const TextStyle(fontWeight: FontWeight.w500)),
            subtitle: Text('${u.name} · ${store.fmtDate(t.dueDate)}', style: TextStyle(color: c.sub, fontSize: 12.5)),
            trailing: ActivityRings(size: 32, strokeWidth: 4, rings: [(t.progressPct.toDouble(), col)]),
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => TaskDetailScreen(store: store, taskId: t.id))),
          );
        }).toList(),
      ));
    }
    if (out.isEmpty) {
      out.add(AppleCard(child: Center(child: Text('No tasks yet. Tap + to create one.', style: TextStyle(color: c.sub)))));
    }
    return out;
  }

  List<Widget> _buildProjects(AppleColors c) {
    return [
      ...store.projects.map((p) {
        final pt = store.visibleTasks.where((t) => t.projectId == p.id).toList();
        final pc = store.projectPct(p.id);
        final col = parseHexColor(p.color);
        return Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: AppleCard(
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProjectDetailScreen(store: store, projectId: p.id))),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    StatusChip(p.client.isEmpty ? 'Internal' : p.client, col),
                    const Spacer(),
                    Text(store.daysDiff(p.dueDate) >= 0 ? '${store.daysDiff(p.dueDate)} days left' : 'Past due', style: TextStyle(color: c.sub, fontSize: 12)),
                  ],
                ),
                const SizedBox(height: 10),
                Text(p.name, style: TextStyle(color: c.ink, fontSize: 17, fontWeight: FontWeight.w600)),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Text('$pc%', style: TextStyle(color: c.ink, fontSize: 22, fontWeight: FontWeight.w700)),
                    const Spacer(),
                    Text('${pt.where((t) => t.status == 'done').length}/${pt.length} tasks', style: TextStyle(color: c.sub, fontSize: 12.5)),
                  ],
                ),
                const SizedBox(height: 6),
                AppleProgressBar(pct: pc.toDouble(), color: col),
              ],
            ),
          ),
        );
      }),
      if (store.canEdit('projects'))
        FilledButton.icon(
          onPressed: _showNewProjectSheet,
          icon: const Icon(Icons.add),
          label: const Text('New project'),
          style: FilledButton.styleFrom(
            backgroundColor: c.tint,
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
        ),
    ];
  }

  List<Widget> _buildTeam(AppleColors c) {
    return [
      GroupedBox(
        children: store.team.map((u) {
          final mt = store.tasks.where((t) => t.assignedToId == u.id).toList();
          final open = mt.where((t) => t.status != 'done').length;
          final pct = mt.isEmpty ? 0.0 : mt.fold<int>(0, (s, t) => s + t.progressPct) / mt.length;
          return ListTile(
            leading: AvatarBadge(name: u.name, hexColor: u.color, size: 36),
            title: Text(u.name, style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text('${u.role} · $open open', style: TextStyle(color: c.sub, fontSize: 12.5)),
            trailing: ActivityRings(size: 32, strokeWidth: 4, rings: [(pct, parseHexColor(u.color))]),
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => MemberDetailScreen(store: store, memberId: u.id))),
          );
        }).toList(),
      ),
    ];
  }

  void _showNewProjectSheet() {
    final nameCtrl = TextEditingController();
    final clientCtrl = TextEditingController(text: 'Internal');
    final startCtrl = TextEditingController(text: store.todayStr());
    final dueCtrl = TextEditingController(text: store.relDate(60));
    String color = '#0a84ff';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('New project', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Project name *')),
            const SizedBox(height: 10),
            TextField(controller: clientCtrl, decoration: const InputDecoration(labelText: 'Client')),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(child: TextField(controller: startCtrl, decoration: const InputDecoration(labelText: 'Start date'))),
                const SizedBox(width: 10),
                Expanded(child: TextField(controller: dueCtrl, decoration: const InputDecoration(labelText: 'Due date'))),
              ],
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () {
                if (nameCtrl.text.trim().isEmpty) return;
                store.addProject(ProjectItem(
                  id: store.uid('p'),
                  name: nameCtrl.text.trim(),
                  client: clientCtrl.text.trim(),
                  color: color,
                  startDate: startCtrl.text.trim(),
                  dueDate: dueCtrl.text.trim(),
                  members: [store.currentUser.id],
                  milestones: [],
                ));
                Navigator.pop(ctx);
              },
              child: const Text('Create project'),
            ),
          ],
        ),
      ),
    );
  }
}

class TaskDetailScreen extends StatefulWidget {
  final ErpStore store;
  final String taskId;
  const TaskDetailScreen({super.key, required this.store, required this.taskId});

  @override
  State<TaskDetailScreen> createState() => _TaskDetailScreenState();
}

class _TaskDetailScreenState extends State<TaskDetailScreen> {
  final _subCtrl = TextEditingController();
  final _noteCtrl = TextEditingController();
  String? _logFor;
  int? _logPct;

  ErpStore get store => widget.store;

  @override
  void dispose() {
    _subCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final idx = store.tasks.indexWhere((t) => t.id == widget.taskId);
        if (idx < 0) return Scaffold(appBar: AppBar(), body: const Center(child: Text('Task not found')));
        final t = store.tasks[idx];
        final c = AppleColors.of(context);
        final p = store.projectById(t.projectId);
        final pCol = parseHexColor(p?.color ?? '#0a84ff');
        final logForId = _logFor ?? t.assignedToId;
        final logPctVal = _logPct ?? t.progressPct;

        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(title: const Text('Task')),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  if (p != null) StatusChip(p.name, pCol),
                  if (t.clientName.isNotEmpty) StatusChip('Client: ${t.clientName}', c.purple),
                ],
              ),
              const SizedBox(height: 8),
              Text(t.title, style: TextStyle(color: c.ink, fontSize: 22, fontWeight: FontWeight.w700)),
              if (t.description.trim().isNotEmpty) ...[
                const SizedBox(height: 10),
                AppleCard(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Requirements & Description', style: TextStyle(color: c.sub, fontSize: 12, fontWeight: FontWeight.w600)),
                      const SizedBox(height: 6),
                      Text(t.description, style: TextStyle(color: c.ink, fontSize: 13.5, height: 1.45)),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 12),
              AppleSegment(
                items: const [('todo', 'To do'), ('doing', 'Doing'), ('review', 'Review'), ('done', 'Done')],
                selected: t.status,
                onChanged: (k) {
                  t.status = k;
                  if (k == 'done') t.progressPct = 100;
                  store.updateTask(t);
                },
              ),
              const SizedBox(height: 12),
              AppleCard(
                child: Column(
                  children: [
                    Row(
                      children: [
                        const Text('Progress', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
                        const Spacer(),
                        Text('${t.progressPct}%', style: TextStyle(color: pCol, fontSize: 22, fontWeight: FontWeight.w700)),
                      ],
                    ),
                    Slider(
                      value: t.progressPct.toDouble(),
                      min: 0,
                      max: 100,
                      divisions: 20,
                      activeColor: pCol,
                      onChanged: (v) {
                        t.progressPct = v.round();
                        if (t.progressPct == 100) t.status = 'done';
                        store.updateTask(t);
                      },
                    ),
                  ],
                ),
              ),
              const SectionHeader('Details'),
              GroupedBox(
                children: [
                  ListTile(
                    title: const Text('Assignee'),
                    trailing: DropdownButton<String>(
                      value: store.team.any((u) => u.id == t.assignedToId) ? t.assignedToId : store.team.first.id,
                      underline: const SizedBox.shrink(),
                      items: store.team.map((u) => DropdownMenuItem(value: u.id, child: Text(u.name))).toList(),
                      onChanged: (v) {
                        if (v != null) {
                          t.assignedToId = v;
                          store.updateTask(t);
                        }
                      },
                    ),
                  ),
                  ListTile(title: const Text('Priority'), trailing: Text(t.priority, style: TextStyle(color: c.sub))),
                  ListTile(title: const Text('Due date'), trailing: Text(store.fmtDateYear(t.dueDate), style: TextStyle(color: c.sub))),
                ],
              ),
              SectionHeader('Checklist (${t.subtasks.where((s) => s.done).length}/${t.subtasks.length})'),
              GroupedBox(
                children: [
                  ...t.subtasks.map((s) => CheckboxListTile(
                        value: s.done,
                        title: Text(s.title, style: TextStyle(decoration: s.done ? TextDecoration.lineThrough : null)),
                        onChanged: (_) {
                          s.done = !s.done;
                          store.updateTask(t);
                        },
                      )),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                    child: Row(
                      children: [
                        Expanded(child: TextField(controller: _subCtrl, decoration: const InputDecoration(hintText: 'Add checklist item', filled: false))),
                        IconButton(
                          icon: Icon(Icons.add_circle, color: c.tint),
                          onPressed: () {
                            if (_subCtrl.text.trim().isEmpty) return;
                            t.subtasks.add(TaskSubtask(title: _subCtrl.text.trim(), done: false));
                            _subCtrl.clear();
                            store.updateTask(t);
                          },
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SectionHeader('Log update (on behalf of)'),
              AppleCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    DropdownButtonFormField<String>(
                      initialValue: store.team.any((u) => u.id == logForId) ? logForId : store.team.first.id,
                      decoration: const InputDecoration(labelText: 'On behalf of'),
                      items: store.team.map((u) => DropdownMenuItem(value: u.id, child: Text(u.name))).toList(),
                      onChanged: (v) => setState(() => _logFor = v),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        const Text('Progress %'),
                        Expanded(
                          child: Slider(
                            value: logPctVal.toDouble(),
                            min: 0,
                            max: 100,
                            divisions: 20,
                            onChanged: (v) => setState(() => _logPct = v.round()),
                          ),
                        ),
                        Text('$logPctVal%', style: const TextStyle(fontWeight: FontWeight.w700)),
                      ],
                    ),
                    TextField(controller: _noteCtrl, decoration: const InputDecoration(labelText: 'What changed?')),
                    const SizedBox(height: 10),
                    FilledButton(
                      onPressed: () {
                        store.logTaskUpdate(t, logForId, logPctVal, _noteCtrl.text.trim());
                        _noteCtrl.clear();
                      },
                      child: const Text('Add update'),
                    ),
                  ],
                ),
              ),
              const SectionHeader('History'),
              GroupedBox(
                children: t.logs.isEmpty
                    ? [Padding(padding: const EdgeInsets.all(14), child: Text('No updates yet', style: TextStyle(color: c.sub)))]
                    : t.logs.map((l) {
                        final forU = store.userById(l.forMemberId);
                        final byU = store.userById(l.enteredById);
                        return ListTile(
                          leading: AvatarBadge(name: forU.name, hexColor: forU.color, size: 30),
                          title: Text('${forU.name} · ${l.progressPct}%', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                          subtitle: Text(
                            '${l.enteredById != l.forMemberId ? 'Entered by ${byU.name}\n' : ''}${l.note}',
                            style: TextStyle(color: c.sub, fontSize: 12.5),
                          ),
                          trailing: Text(store.fmtDate(l.date), style: TextStyle(color: c.sub, fontSize: 12)),
                        );
                      }).toList(),
              ),
              const SizedBox(height: 18),
              OutlinedButton(
                style: OutlinedButton.styleFrom(foregroundColor: c.red, side: BorderSide(color: c.red.withValues(alpha: 0.4))),
                onPressed: () {
                  store.deleteTask(t.id);
                  Navigator.pop(context);
                },
                child: const Text('Delete task'),
              ),
            ],
          ),
        );
      },
    );
  }
}

class ProjectDetailScreen extends StatelessWidget {
  final ErpStore store;
  final String projectId;
  const ProjectDetailScreen({super.key, required this.store, required this.projectId});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final p = store.projectById(projectId);
        if (p == null) return Scaffold(appBar: AppBar(), body: const Center(child: Text('Project not found')));
        final c = AppleColors.of(context);
        final col = parseHexColor(p.color);
        final pc = store.projectPct(p.id);
        final pt = store.visibleTasks.where((t) => t.projectId == p.id).toList();

        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(title: Text(p.name.split(' — ').first)),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              Center(
                child: Column(
                  children: [
                    ActivityRings(
                      size: 136,
                      strokeWidth: 14,
                      rings: [(pc.toDouble(), col)],
                      center: Text('$pc%', style: TextStyle(color: c.ink, fontSize: 28, fontWeight: FontWeight.w700)),
                    ),
                    const SizedBox(height: 10),
                    Text(p.name, style: TextStyle(color: c.ink, fontSize: 20, fontWeight: FontWeight.w700)),
                    Text('${p.client} · ${store.fmtDate(p.startDate)} – ${store.fmtDateYear(p.dueDate)}', style: TextStyle(color: c.sub, fontSize: 13)),
                  ],
                ),
              ),
              SectionHeader('Milestones', actionLabel: 'Add', onAction: () => _addMilestone(context, p)),
              GroupedBox(
                children: p.milestones.isEmpty
                    ? [Padding(padding: const EdgeInsets.all(14), child: Text('No milestones yet', style: TextStyle(color: c.sub)))]
                    : p.milestones.map((m) => CheckboxListTile(
                          value: m.done,
                          title: Text(m.name, style: TextStyle(decoration: m.done ? TextDecoration.lineThrough : null)),
                          subtitle: Text(store.fmtDate(m.dueDate), style: TextStyle(color: c.sub, fontSize: 12)),
                          onChanged: (_) => store.toggleMilestone(p, m),
                        )).toList(),
              ),
              SectionHeader('Tasks · ${pt.length}', actionLabel: 'Add', onAction: () => showNewTaskSheet(context, store, projectId: p.id)),
              GroupedBox(
                children: pt.isEmpty
                    ? [Padding(padding: const EdgeInsets.all(14), child: Text('No tasks in this project', style: TextStyle(color: c.sub)))]
                    : pt.map((t) => ListTile(
                          title: Text(t.title),
                          subtitle: Text(store.userById(t.assignedToId).name, style: TextStyle(color: c.sub, fontSize: 12)),
                          trailing: ActivityRings(size: 30, strokeWidth: 4, rings: [(t.progressPct.toDouble(), col)]),
                          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => TaskDetailScreen(store: store, taskId: t.id))),
                        )).toList(),
              ),
            ],
          ),
        );
      },
    );
  }

  void _addMilestone(BuildContext context, ProjectItem p) {
    final nameCtrl = TextEditingController();
    final dueCtrl = TextEditingController(text: store.relDate(14));
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('New milestone', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Milestone name')),
            const SizedBox(height: 10),
            TextField(controller: dueCtrl, decoration: const InputDecoration(labelText: 'Due date')),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () {
                if (nameCtrl.text.trim().isEmpty) return;
                store.addMilestone(p, ProjectMilestone(id: store.uid('m'), name: nameCtrl.text.trim(), dueDate: dueCtrl.text.trim(), done: false));
                Navigator.pop(ctx);
              },
              child: const Text('Add milestone'),
            ),
          ],
        ),
      ),
    );
  }
}

class MemberDetailScreen extends StatelessWidget {
  final ErpStore store;
  final String memberId;
  const MemberDetailScreen({super.key, required this.store, required this.memberId});

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final u = store.userById(memberId);
    final mt = store.tasks.where((t) => t.assignedToId == u.id).toList();
    final open = mt.where((t) => t.status != 'done').toList();
    final overdue = open.where((t) => store.daysDiff(t.dueDate) < 0).length;

    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(title: Text(u.name.split(' ').first)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: [
          Center(
            child: Column(
              children: [
                AvatarBadge(name: u.name, hexColor: u.color, size: 72),
                const SizedBox(height: 10),
                Text(u.name, style: TextStyle(color: c.ink, fontSize: 22, fontWeight: FontWeight.w700)),
                Text(u.role, style: TextStyle(color: c.sub, fontSize: 14)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(child: KpiTile(label: 'Open', value: '${open.length}', detail: 'Tasks', dotColor: c.tint)),
              const SizedBox(width: 8),
              Expanded(child: KpiTile(label: 'Done', value: '${mt.length - open.length}', detail: 'Completed', dotColor: c.green)),
              const SizedBox(width: 8),
              Expanded(child: KpiTile(label: 'Overdue', value: '$overdue', detail: 'Late', dotColor: c.red, detailColor: overdue > 0 ? c.red : c.sub)),
            ],
          ),
          const SectionHeader('Open tasks'),
          GroupedBox(
            children: open.isEmpty
                ? [Padding(padding: const EdgeInsets.all(14), child: Text('No open tasks', style: TextStyle(color: c.sub)))]
                : open.map((t) => ListTile(
                      title: Text(t.title),
                      subtitle: Text('${t.progressPct}% · ${store.fmtDate(t.dueDate)}', style: TextStyle(color: c.sub, fontSize: 12)),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => TaskDetailScreen(store: store, taskId: t.id))),
                    )).toList(),
          ),
        ],
      ),
    );
  }
}

void showNewTaskSheet(BuildContext context, ErpStore store, {String? status, String? projectId}) {
  final titleCtrl = TextEditingController();
  final dueCtrl = TextEditingController(text: store.relDate(7));
  final descCtrl = TextEditingController();
  String selProj = projectId ?? (store.projects.isNotEmpty ? store.projects.first.id : '');
  String selWho = store.currentUser.id;
  String selStatus = status ?? 'todo';
  String selPri = 'Medium';

  showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setS) => Padding(
        padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('New task', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'Task title *')),
              const SizedBox(height: 10),
              if (store.projects.isNotEmpty) ...[
                DropdownButtonFormField<String>(
                  initialValue: store.projects.any((p) => p.id == selProj) ? selProj : store.projects.first.id,
                  decoration: const InputDecoration(labelText: 'Project'),
                  items: store.projects.map((p) => DropdownMenuItem(value: p.id, child: Text(p.name))).toList(),
                  onChanged: (v) => setS(() => selProj = v ?? selProj),
                ),
                const SizedBox(height: 10),
              ],
              DropdownButtonFormField<String>(
                initialValue: store.team.any((u) => u.id == selWho) ? selWho : store.team.first.id,
                decoration: const InputDecoration(labelText: 'Assign to'),
                items: store.team.map((u) => DropdownMenuItem(value: u.id, child: Text(u.name))).toList(),
                onChanged: (v) => setS(() => selWho = v ?? selWho),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: selStatus,
                      decoration: const InputDecoration(labelText: 'Status'),
                      items: _kStatuses.map((s) => DropdownMenuItem(value: s.$1, child: Text(s.$2))).toList(),
                      onChanged: (v) => setS(() => selStatus = v ?? 'todo'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: selPri,
                      decoration: const InputDecoration(labelText: 'Priority'),
                      items: const ['High', 'Medium', 'Low'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
                      onChanged: (v) => setS(() => selPri = v ?? 'Medium'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(controller: dueCtrl, decoration: const InputDecoration(labelText: 'Due date (YYYY-MM-DD)')),
              const SizedBox(height: 10),
              TextField(controller: descCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Description')),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  if (titleCtrl.text.trim().isEmpty) return;
                  store.addTask(ProjectTask(
                    id: store.uid('t'),
                    projectId: selProj,
                    title: titleCtrl.text.trim(),
                    assignedToId: selWho,
                    status: selStatus,
                    priority: selPri,
                    dueDate: dueCtrl.text.trim(),
                    progressPct: selStatus == 'done' ? 100 : 0,
                    description: descCtrl.text.trim(),
                    subtasks: [],
                    logs: [],
                  ));
                  Navigator.pop(ctx);
                },
                child: const Text('Create task'),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
