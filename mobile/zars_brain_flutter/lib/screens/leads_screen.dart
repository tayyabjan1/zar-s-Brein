import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/erp_models.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';
import 'quotes_proposals_screens.dart';

class LeadsScreen extends StatefulWidget {
  final ErpStore store;
  const LeadsScreen({super.key, required this.store});

  @override
  State<LeadsScreen> createState() => _LeadsScreenState();
}

class _LeadsScreenState extends State<LeadsScreen> {
  String _seg = 'board';
  String _stageFilter = 'all';
  String _search = '';

  ErpStore get store => widget.store;

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final all = store.leads.where((l) {
      if (_search.trim().isEmpty) return true;
      final q = _search.toLowerCase();
      return l.company.toLowerCase().contains(q) || l.contactName.toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(
        title: const Text('Leads'),
        actions: [
          if (store.canEdit('leads'))
            IconButton(
              icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
              onPressed: () => showNewLeadSheet(context, store),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => store.pullFromApi(silent: false),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
          children: [
            AppleSegment(
              items: const [('board', 'Board'), ('list', 'List'), ('stages', 'Stages')],
              selected: _seg,
              onChanged: (v) => setState(() => _seg = v),
            ),
            const SizedBox(height: 12),
            if (_seg != 'stages') _buildStageStrip(c),
            if (_seg == 'board') _buildBoard(c, all),
            if (_seg == 'list') _buildList(c, all),
            if (_seg == 'stages') _buildStages(c),
          ],
        ),
      ),
    );
  }

  Widget _buildStageStrip(AppleColors c) {
    final items = <(String id, String name, Color color, List<LeadItem> ls)>[
      ('all', 'All leads', const Color(0xFF8E8E93), store.leads),
      ...store.stages.map((s) => (s.id, s.name, parseHexColor(s.color), store.leads.where((l) => l.stageId == s.id).toList())),
    ];
    return SizedBox(
      height: 82,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: items.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (_, i) {
          final it = items[i];
          final on = _stageFilter == it.$1;
          final tot = it.$4.fold(0.0, (s, l) => s + l.value);
          return GestureDetector(
            onTap: () => setState(() => _stageFilter = (_stageFilter == it.$1 && it.$1 != 'all') ? 'all' : it.$1),
            child: Container(
              width: 132,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: c.cell,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: on ? c.tint : Colors.transparent, width: 1.6),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(width: 7, height: 7, decoration: BoxDecoration(color: it.$3, shape: BoxShape.circle)),
                      const SizedBox(width: 5),
                      Expanded(child: Text(it.$2, style: TextStyle(color: c.sub, fontSize: 11.5), overflow: TextOverflow.ellipsis)),
                    ],
                  ),
                  const Spacer(),
                  Text('${it.$4.length}', style: TextStyle(color: c.ink, fontSize: 20, fontWeight: FontWeight.w700)),
                  Text(store.compactMoney(tot), style: TextStyle(color: c.sub, fontSize: 11)),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildBoard(AppleColors c, List<LeadItem> all) {
    final cols = store.stages.where((s) => _stageFilter == 'all' || s.id == _stageFilter).toList();
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: SizedBox(
        height: MediaQuery.of(context).size.height * 0.62,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: cols.length,
          separatorBuilder: (_, __) => const SizedBox(width: 12),
          itemBuilder: (_, idx) {
            final s = cols[idx];
            final items = all.where((l) => l.stageId == s.id).toList();
            final tot = items.fold(0.0, (sum, l) => sum + l.value);
            return Container(
              width: 280,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: c.cell2.withValues(alpha: 0.45), borderRadius: BorderRadius.circular(18)),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(width: 9, height: 9, decoration: BoxDecoration(color: parseHexColor(s.color), shape: BoxShape.circle)),
                      const SizedBox(width: 7),
                      Expanded(child: Text(s.name, style: TextStyle(color: c.ink, fontWeight: FontWeight.w600, fontSize: 14), overflow: TextOverflow.ellipsis)),
                      Text(store.compactMoney(tot), style: TextStyle(color: c.sub, fontSize: 12, fontWeight: FontWeight.w600)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Expanded(
                    child: ListView(
                      children: [
                        ...items.map((l) => Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: _leadCard(c, l, s),
                            )),
                        if (store.canEdit('leads'))
                          OutlinedButton.icon(
                            onPressed: () => showNewLeadSheet(context, store, stageId: s.id),
                            icon: const Icon(Icons.add, size: 16),
                            label: const Text('Add lead'),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: c.sub,
                              side: BorderSide(color: c.sep),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _leadCard(AppleColors c, LeadItem l, LeadStage s) {
    final owner = store.userById(l.ownerId);
    final creator = store.userById(l.createdById);
    final pd = store.paidForLead(l.id);
    final isLost = s.kind == 'lost';
    return AppleCard(
      padding: const EdgeInsets.all(12),
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => LeadDetailScreen(store: store, leadId: l.id))),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(l.source, style: TextStyle(color: c.sub, fontSize: 11.5)),
              const Spacer(),
              AvatarBadge(name: owner.name, hexColor: owner.color, size: 20),
              const SizedBox(width: 4),
              Text(owner.name.split(' ').first, style: TextStyle(color: c.sub, fontSize: 11.5)),
              const SizedBox(width: 4),
              GestureDetector(
                onTap: () => _showMoveStageSheet(l),
                child: Icon(Icons.more_horiz_rounded, color: c.sub, size: 18),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(l.company, style: TextStyle(color: c.ink, fontSize: 15.5, fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(store.money(l.value), style: TextStyle(color: c.ink, fontSize: 17, fontWeight: FontWeight.w700)),
              const SizedBox(width: 5),
              Text('one-time', style: TextStyle(color: c.sub, fontSize: 11)),
            ],
          ),
          if (l.recurringValue > 0) ...[
            const SizedBox(height: 2),
            Text(
              '+${store.money(l.recurringValue)} / ${l.recurringCycle.toLowerCase()}',
              style: TextStyle(
                color: isLost ? c.sub : c.purple,
                fontSize: 12,
                fontWeight: FontWeight.w600,
                decoration: isLost ? TextDecoration.lineThrough : null,
              ),
            ),
          ],
          if (s.kind == 'won') ...[
            const SizedBox(height: 8),
            AppleProgressBar(pct: pd / (l.value > 0 ? l.value : 1) * 100, color: c.green),
            const SizedBox(height: 4),
            Text('${store.compactMoney(pd)} received', style: TextStyle(color: c.sub, fontSize: 11)),
          ],
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: Text(
                  '${l.contactName} · by ${creator.name.split(' ').first}',
                  style: TextStyle(color: c.sub, fontSize: 11.5),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (l.nextFollowUp.isNotEmpty)
                Text(
                  '↻ ${store.fmtDate(l.nextFollowUp)}',
                  style: TextStyle(color: store.daysDiff(l.nextFollowUp) < 0 ? c.red : c.sub, fontSize: 11.5),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildList(AppleColors c, List<LeadItem> all) {
    final ls = all.where((l) => _stageFilter == 'all' || l.stageId == _stageFilter).toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    return Column(
      children: [
        const SizedBox(height: 12),
        TextField(
          onChanged: (v) => setState(() => _search = v),
          decoration: const InputDecoration(hintText: 'Search leads...', prefixIcon: Icon(Icons.search_rounded, size: 20)),
        ),
        const SizedBox(height: 12),
        GroupedBox(
          children: ls.isEmpty
              ? [Padding(padding: const EdgeInsets.all(16), child: Text('No leads here', style: TextStyle(color: c.sub)))]
              : ls.map((l) {
                  final s = store.stageById(l.stageId);
                  final owner = store.userById(l.ownerId);
                  final creator = store.userById(l.createdById);
                  final isLost = s.kind == 'lost';
                  return ListTile(
                    title: Text(l.company, style: TextStyle(color: c.ink, fontWeight: FontWeight.w600)),
                    subtitle: Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          StatusChip(s.name, parseHexColor(s.color)),
                          Text('${owner.name.split(' ').first} · by ${creator.name.split(' ').first}', style: TextStyle(color: c.sub, fontSize: 12)),
                        ],
                      ),
                    ),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(store.compactMoney(l.value), style: TextStyle(color: c.ink, fontWeight: FontWeight.w600, fontSize: 14)),
                        if (l.recurringValue > 0)
                          Text(
                            '+${store.compactMoney(l.recurringValue)}/${l.recurringCycle.substring(0, 2).toLowerCase()}',
                            style: TextStyle(
                              color: isLost ? c.sub : c.purple,
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              decoration: isLost ? TextDecoration.lineThrough : null,
                            ),
                          ),
                      ],
                    ),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => LeadDetailScreen(store: store, leadId: l.id))),
                  );
                }).toList(),
        ),
      ],
    );
  }

  Widget _buildStages(AppleColors c) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 8, left: 4),
          child: Text('Drag handles to reorder stages · tap to edit', style: TextStyle(color: c.sub, fontSize: 12.5)),
        ),
        Container(
          decoration: BoxDecoration(color: c.cell, borderRadius: BorderRadius.circular(16)),
          clipBehavior: Clip.antiAlias,
          child: ReorderableListView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: store.stages.length,
            onReorder: (oldIndex, newIndex) => store.reorderStages(oldIndex, newIndex),
            itemBuilder: (_, i) {
              final s = store.stages[i];
              final n = store.leads.where((l) => l.stageId == s.id).length;
              return ListTile(
                key: ValueKey(s.id),
                leading: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ReorderableDragStartListener(index: i, child: Icon(Icons.drag_indicator_rounded, color: c.sub)),
                    const SizedBox(width: 6),
                    Container(width: 11, height: 11, decoration: BoxDecoration(color: parseHexColor(s.color), shape: BoxShape.circle)),
                  ],
                ),
                title: Text(s.name, style: TextStyle(color: c.ink, fontWeight: FontWeight.w500)),
                subtitle: Text('${s.probability}% · ${s.kind.toUpperCase()} · $n leads', style: TextStyle(color: c.sub, fontSize: 12)),
                trailing: IconButton(
                  icon: Icon(Icons.delete_outline_rounded, color: store.stages.length <= 1 ? c.sub : c.red, size: 20),
                  onPressed: store.stages.length <= 1 ? null : () => _confirmDeleteStage(s),
                ),
                onTap: () => _showStageSheet(existing: s),
              );
            },
          ),
        ),
        const SizedBox(height: 14),
        FilledButton.icon(
          onPressed: () => _showStageSheet(),
          icon: const Icon(Icons.add),
          label: const Text('Add stage'),
          style: FilledButton.styleFrom(
            backgroundColor: c.tint,
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
        ),
      ],
    );
  }

  void _showMoveStageSheet(LeadItem l) {
    showModalBottomSheet(
      context: context,
      builder: (_) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Move ${l.company}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            ...store.stages.where((s) => s.id != l.stageId).map((s) => ListTile(
                  leading: Container(width: 10, height: 10, decoration: BoxDecoration(color: parseHexColor(s.color), shape: BoxShape.circle)),
                  title: Text(s.name),
                  onTap: () {
                    final old = l.stageId;
                    l.stageId = s.id;
                    store.updateLead(l, oldStageId: old);
                    Navigator.pop(context);
                  },
                )),
          ],
        ),
      ),
    );
  }

  void _confirmDeleteStage(LeadStage s) {
    final moved = store.leads.where((l) => l.stageId == s.id).length;
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        title: Text('Delete "${s.name}"?'),
        content: Text(moved > 0 ? '$moved lead(s) in this stage will move to the first remaining stage.' : 'Remove this pipeline stage?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppleColors.of(context).red),
            onPressed: () {
              store.deleteStage(s.id);
              Navigator.pop(context);
            },
            child: const Text('Delete'),
          ),
        ],
      ),
    );
  }

  void _showStageSheet({LeadStage? existing}) {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final probCtrl = TextEditingController(text: '${existing?.probability ?? 50}');
    String kind = existing?.kind ?? 'open';
    String color = existing?.color ?? kStagePalette[store.stages.length % kStagePalette.length];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => Padding(
          padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(existing == null ? 'New stage' : 'Edit stage', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Stage name')),
              const SizedBox(height: 10),
              TextField(controller: probCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Win probability %')),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: kind,
                decoration: const InputDecoration(labelText: 'Type'),
                items: const [
                  DropdownMenuItem(value: 'open', child: Text('Open')),
                  DropdownMenuItem(value: 'won', child: Text('Won')),
                  DropdownMenuItem(value: 'lost', child: Text('Lost')),
                ],
                onChanged: (v) => setS(() => kind = v ?? 'open'),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: kStagePalette.map((hex) {
                  final sel = hex == color;
                  return GestureDetector(
                    onTap: () => setS(() => color = hex),
                    child: Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: parseHexColor(hex),
                        shape: BoxShape.circle,
                        border: sel ? Border.all(color: Colors.white, width: 2.5) : null,
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  if (nameCtrl.text.trim().isEmpty) return;
                  final prob = (int.tryParse(probCtrl.text) ?? 50).clamp(0, 100);
                  if (existing == null) {
                    store.addStage(LeadStage(
                      id: store.uid('s'),
                      name: nameCtrl.text.trim(),
                      probability: prob,
                      kind: kind,
                      color: color,
                      tag: '',
                      sortOrder: store.stages.length,
                    ));
                  } else {
                    existing.name = nameCtrl.text.trim();
                    existing.probability = prob;
                    existing.kind = kind;
                    existing.color = color;
                    store.updateStage(existing);
                  }
                  Navigator.pop(ctx);
                },
                child: const Text('Save stage'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class LeadDetailScreen extends StatefulWidget {
  final ErpStore store;
  final String leadId;
  const LeadDetailScreen({super.key, required this.store, required this.leadId});

  @override
  State<LeadDetailScreen> createState() => _LeadDetailScreenState();
}

class _LeadDetailScreenState extends State<LeadDetailScreen> {
  final _noteCtrl = TextEditingController();

  ErpStore get store => widget.store;

  @override
  void dispose() {
    _noteCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final l = store.leadById(widget.leadId);
        if (l == null) {
          return Scaffold(appBar: AppBar(), body: const Center(child: Text('Lead not found')));
        }
        final c = AppleColors.of(context);
        final st = store.stageById(l.stageId);
        final isLost = st.kind == 'lost';
        final pd = store.paidForLead(l.id);
        final leadPays = store.payments.where((p) => p.leadId == l.id).toList()
          ..sort((a, b) => b.date.compareTo(a.date));
        final linkedQuotes = store.quotes.where((q) => q.leadId == l.id).toList();
        final creator = store.userById(l.createdById);

        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: Text(l.company),
            actions: [
              IconButton(
                icon: Icon(Icons.edit_outlined, color: c.tint),
                onPressed: () => showNewLeadSheet(context, store, existing: l),
              ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
            children: [
              Row(
                children: [
                  Expanded(
                    child: AppleCard(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Install / Impl.', style: TextStyle(color: c.sub, fontSize: 12, fontWeight: FontWeight.w600)),
                          const SizedBox(height: 4),
                          Text(store.money(l.value), style: TextStyle(color: c.ink, fontSize: 20, fontWeight: FontWeight.w700)),
                          Text('One-time payment', style: TextStyle(color: c.sub, fontSize: 11)),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Opacity(
                      opacity: isLost ? 0.55 : 1,
                      child: AppleCard(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Recurring revenue', style: TextStyle(color: c.sub, fontSize: 12, fontWeight: FontWeight.w600)),
                            const SizedBox(height: 4),
                            Text(
                              store.money(l.recurringValue),
                              style: TextStyle(
                                color: isLost ? c.sub : c.purple,
                                fontSize: 20,
                                fontWeight: FontWeight.w700,
                                decoration: isLost ? TextDecoration.lineThrough : null,
                              ),
                            ),
                            Text(isLost ? 'Not counted (Lost)' : '${l.recurringCycle} · Active', style: TextStyle(color: c.sub, fontSize: 11)),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  _qaBtn(c, Icons.phone_rounded, 'Call', () => _launch('tel:${l.phone.replaceAll(' ', '')}')),
                  const SizedBox(width: 8),
                  _qaBtn(c, Icons.sms_rounded, 'Message', () => _launch('sms:${l.phone.replaceAll(' ', '')}')),
                  const SizedBox(width: 8),
                  _qaBtn(c, Icons.mail_outline_rounded, 'Email', () => _launch('mailto:${l.email}')),
                  const SizedBox(width: 8),
                  _qaBtn(c, Icons.description_outlined, 'Quote', () async {
                    final q = await store.createQuote(leadId: l.id);
                    if (context.mounted) {
                      Navigator.push(context, MaterialPageRoute(builder: (_) => QuoteDetailScreen(store: store, quoteId: q.id)));
                    }
                  }),
                ],
              ),
              const SectionHeader('Stage'),
              SizedBox(
                height: 38,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: store.stages.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 6),
                  itemBuilder: (_, i) {
                    final s = store.stages[i];
                    final cur = s.id == l.stageId;
                    final col = parseHexColor(s.color);
                    return ChoiceChip(
                      selected: cur,
                      label: Text(s.name, style: TextStyle(color: cur ? Colors.white : c.ink, fontSize: 12.5, fontWeight: FontWeight.w600)),
                      selectedColor: col,
                      backgroundColor: c.cell,
                      side: BorderSide.none,
                      onSelected: (_) {
                        final old = l.stageId;
                        l.stageId = s.id;
                        store.updateLead(l, oldStageId: old);
                      },
                    );
                  },
                ),
              ),
              const SectionHeader('Details'),
              GroupedBox(
                children: [
                  ListTile(title: const Text('Contact'), trailing: Text(l.contactName, style: TextStyle(color: c.sub))),
                  ListTile(
                    title: const Text('Assigned to'),
                    trailing: DropdownButton<String>(
                      value: store.team.any((u) => u.id == l.ownerId) ? l.ownerId : store.team.first.id,
                      underline: const SizedBox.shrink(),
                      items: store.team.map((u) => DropdownMenuItem(value: u.id, child: Text(u.name))).toList(),
                      onChanged: (v) {
                        if (v == null || v == l.ownerId) return;
                        final old = l.ownerId;
                        l.ownerId = v;
                        store.updateLead(l, oldOwnerId: old);
                      },
                    ),
                  ),
                  ListTile(
                    title: const Text('Created by'),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        AvatarBadge(name: creator.name, hexColor: creator.color, size: 22),
                        const SizedBox(width: 6),
                        Text('${creator.name}${l.createdDate.isNotEmpty ? ' · ${store.fmtDate(l.createdDate)}' : ''}', style: TextStyle(color: c.sub)),
                      ],
                    ),
                  ),
                  ListTile(title: const Text('Source'), trailing: Text(l.source, style: TextStyle(color: c.sub))),
                  ListTile(title: const Text('Phone'), trailing: Text(l.phone.isEmpty ? '—' : l.phone, style: TextStyle(color: c.sub))),
                  ListTile(title: const Text('Email'), trailing: Text(l.email.isEmpty ? '—' : l.email, style: TextStyle(color: c.sub))),
                  ListTile(title: const Text('Follow-up'), trailing: Text(l.nextFollowUp.isEmpty ? '—' : store.fmtDate(l.nextFollowUp), style: TextStyle(color: c.sub))),
                ],
              ),
              SectionHeader('Payments', actionLabel: 'Record', onAction: () => showRecordPaymentSheet(context, store, leadId: l.id)),
              AppleCard(
                child: Column(
                  children: [
                    AppleProgressBar(pct: pd / (l.value > 0 ? l.value : 1) * 100, color: c.green, height: 8),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Text('${store.money(pd)} received', style: TextStyle(color: c.ink, fontSize: 13, fontWeight: FontWeight.w600)),
                        const Spacer(),
                        Text('${store.money((l.value - pd).clamp(0, double.infinity))} left', style: TextStyle(color: c.sub, fontSize: 13)),
                      ],
                    ),
                  ],
                ),
              ),
              if (leadPays.isNotEmpty) ...[
                const SizedBox(height: 10),
                GroupedBox(
                  children: leadPays.map((p) {
                    final isRec = p.paymentType == 'Recurring';
                    final lbl = isRec ? 'Recurring${p.billingCycle.isNotEmpty ? ' · ${p.billingCycle}' : ''}' : 'One-time';
                    return Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(store.money(p.amount), style: TextStyle(color: c.green, fontSize: 16, fontWeight: FontWeight.w700)),
                              const SizedBox(width: 8),
                              StatusChip(lbl, isRec ? c.purple : c.green),
                              const Spacer(),
                              IconButton(
                                icon: Icon(Icons.delete_outline, color: c.red, size: 18),
                                onPressed: () => store.deletePayment(p.id),
                              ),
                            ],
                          ),
                          Text('${p.method} · ${store.fmtDate(p.date)}${p.attachmentName.isNotEmpty ? ' · 📎 ${p.attachmentName}' : ''}', style: TextStyle(color: c.sub, fontSize: 12)),
                          if (p.attachmentData.startsWith('data:image/')) ...[
                            const SizedBox(height: 8),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(10),
                              child: Image.memory(
                                base64Decode(p.attachmentData.split(',').last),
                                height: 130,
                                width: double.infinity,
                                fit: BoxFit.cover,
                              ),
                            ),
                          ],
                        ],
                      ),
                    );
                  }).toList(),
                ),
              ],
              SectionHeader('Quotations', actionLabel: 'New', onAction: () async {
                final q = await store.createQuote(leadId: l.id);
                if (context.mounted) {
                  Navigator.push(context, MaterialPageRoute(builder: (_) => QuoteDetailScreen(store: store, quoteId: q.id)));
                }
              }),
              GroupedBox(
                children: linkedQuotes.isEmpty
                    ? [Padding(padding: const EdgeInsets.all(14), child: Text('No quotations yet', style: TextStyle(color: c.sub)))]
                    : linkedQuotes.map((q) => ListTile(
                          title: Row(
                            children: [
                              Text(q.quoteNumber, style: const TextStyle(fontWeight: FontWeight.w600)),
                              const SizedBox(width: 8),
                              StatusChip(q.status, parseHexColor(kQuoteColors[q.status] ?? '#8e8e93')),
                            ],
                          ),
                          trailing: Text(store.compactMoney(q.total), style: const TextStyle(fontWeight: FontWeight.w600)),
                          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => QuoteDetailScreen(store: store, quoteId: q.id))),
                        )).toList(),
              ),
              const SectionHeader('Notes & activity'),
              GroupedBox(
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _noteCtrl,
                            decoration: const InputDecoration(hintText: 'Add a note or call summary...', filled: false),
                          ),
                        ),
                        IconButton(
                          icon: Icon(Icons.send_rounded, color: c.tint),
                          onPressed: () {
                            if (_noteCtrl.text.trim().isEmpty) return;
                            store.addLeadNote(l, _noteCtrl.text.trim());
                            _noteCtrl.clear();
                          },
                        ),
                      ],
                    ),
                  ),
                  ...l.activities.map((a) => ListTile(
                        dense: true,
                        title: Text(a.text, style: const TextStyle(fontSize: 14)),
                        trailing: Text(store.fmtDate(a.date), style: TextStyle(color: c.sub, fontSize: 12)),
                      )),
                ],
              ),
              const SizedBox(height: 18),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: c.red,
                  side: BorderSide(color: c.red.withValues(alpha: 0.4)),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () {
                  store.deleteLead(l.id);
                  Navigator.pop(context);
                },
                child: const Text('Delete lead', style: TextStyle(fontWeight: FontWeight.w600)),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _qaBtn(AppleColors c, IconData icon, String label, VoidCallback onTap) => Expanded(
        child: AppleCard(
          onTap: onTap,
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Icon(icon, color: c.tint, size: 20),
              const SizedBox(height: 4),
              Text(label, style: TextStyle(color: c.tint, fontSize: 11.5, fontWeight: FontWeight.w600)),
            ],
          ),
        ),
      );

  Future<void> _launch(String uri) async {
    final u = Uri.tryParse(uri);
    if (u != null) await launchUrl(u);
  }
}

void showNewLeadSheet(BuildContext context, ErpStore store, {String? stageId, LeadItem? existing}) {
  final compCtrl = TextEditingController(text: existing?.company ?? '');
  final nameCtrl = TextEditingController(text: existing?.contactName ?? '');
  final valCtrl = TextEditingController(text: existing != null ? '${existing.value.round()}' : '');
  final recCtrl = TextEditingController(text: existing != null ? '${existing.recurringValue.round()}' : '');
  final phoneCtrl = TextEditingController(text: existing?.phone ?? '');
  final emailCtrl = TextEditingController(text: existing?.email ?? '');
  final nextCtrl = TextEditingController(text: existing?.nextFollowUp ?? store.relDate(2));
  String stId = existing?.stageId ?? stageId ?? (store.stages.isNotEmpty ? store.stages.first.id : 's1');
  String ownerId = existing?.ownerId ?? (store.currentUserId.isNotEmpty ? store.currentUserId : store.team.first.id);
  String src = existing?.source ?? 'Referral';
  String recCycle = existing?.recurringCycle ?? 'Monthly';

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
              Text(existing == null ? 'New lead' : 'Edit lead', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              TextField(controller: compCtrl, decoration: const InputDecoration(labelText: 'Company *')),
              const SizedBox(height: 10),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Contact person *')),
              const SizedBox(height: 10),
              TextField(controller: valCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: 'Install / Impl. (${store.currency} · One-time)')),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: recCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: 'Recurring (${store.currency})'))),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: recCycle,
                      decoration: const InputDecoration(labelText: 'Cycle'),
                      items: const ['Monthly', 'Quarterly', 'Yearly'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
                      onChanged: (v) => setS(() => recCycle = v ?? 'Monthly'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: store.stages.any((s) => s.id == stId) ? stId : store.stages.first.id,
                decoration: const InputDecoration(labelText: 'Stage'),
                items: store.stages.map((s) => DropdownMenuItem(value: s.id, child: Text(s.name))).toList(),
                onChanged: (v) => setS(() => stId = v ?? stId),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: store.team.any((u) => u.id == ownerId) ? ownerId : store.team.first.id,
                decoration: const InputDecoration(labelText: 'Assigned to'),
                items: store.team.map((u) => DropdownMenuItem(value: u.id, child: Text(u.name))).toList(),
                onChanged: (v) => setS(() => ownerId = v ?? ownerId),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: kLeadSources.contains(src) ? src : kLeadSources.first,
                decoration: const InputDecoration(labelText: 'Source'),
                items: kLeadSources.map((s) => DropdownMenuItem(value: s, child: Text(s))).toList(),
                onChanged: (v) => setS(() => src = v ?? 'Referral'),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone'))),
                  const SizedBox(width: 10),
                  Expanded(child: TextField(controller: emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email'))),
                ],
              ),
              const SizedBox(height: 10),
              TextField(controller: nextCtrl, decoration: const InputDecoration(labelText: 'Follow-up (YYYY-MM-DD)')),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  if (compCtrl.text.trim().isEmpty) return;
                  if (existing == null) {
                    store.addLead(LeadItem(
                      id: store.uid('l'),
                      company: compCtrl.text.trim(),
                      contactName: nameCtrl.text.trim(),
                      value: double.tryParse(valCtrl.text) ?? 0,
                      recurringValue: double.tryParse(recCtrl.text) ?? 0,
                      recurringCycle: recCycle,
                      stageId: stId,
                      ownerId: ownerId,
                      createdById: store.currentUserId,
                      source: src,
                      phone: phoneCtrl.text.trim(),
                      email: emailCtrl.text.trim(),
                      createdDate: store.todayStr(),
                      nextFollowUp: nextCtrl.text.trim(),
                      activities: [],
                    ));
                  } else {
                    final oldStage = existing.stageId;
                    final oldOwner = existing.ownerId;
                    existing.company = compCtrl.text.trim();
                    existing.contactName = nameCtrl.text.trim();
                    existing.value = double.tryParse(valCtrl.text) ?? 0;
                    existing.recurringValue = double.tryParse(recCtrl.text) ?? 0;
                    existing.recurringCycle = recCycle;
                    existing.stageId = stId;
                    existing.ownerId = ownerId;
                    existing.source = src;
                    existing.phone = phoneCtrl.text.trim();
                    existing.email = emailCtrl.text.trim();
                    existing.nextFollowUp = nextCtrl.text.trim();
                    store.updateLead(existing, oldStageId: oldStage, oldOwnerId: oldOwner);
                  }
                  Navigator.pop(ctx);
                },
                child: Text(existing == null ? 'Add lead' : 'Save changes'),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

void showRecordPaymentSheet(BuildContext context, ErpStore store, {String? leadId}) {
  if (store.leads.isEmpty) {
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Add a lead first — payments are for leads only')));
    return;
  }
  String selLead = leadId ?? store.leads.first.id;
  final l = store.leadById(selLead);
  final rem = l != null ? (l.value - store.paidForLead(l.id)).clamp(0, double.infinity) : 0.0;
  final amtCtrl = TextEditingController(text: rem > 0 ? '${rem.round()}' : '');
  final dateCtrl = TextEditingController(text: store.todayStr());
  String method = 'Bank transfer';
  String ptype = 'One-time';
  String cycle = 'Monthly';
  String attName = '';
  String attData = '';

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
              const Text('Record lead payment', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: selLead,
                decoration: const InputDecoration(labelText: 'Lead'),
                items: store.leads.map((x) => DropdownMenuItem(value: x.id, child: Text(x.company))).toList(),
                onChanged: (v) => setS(() => selLead = v ?? selLead),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: ptype,
                decoration: const InputDecoration(labelText: 'Revenue type'),
                items: const [
                  DropdownMenuItem(value: 'One-time', child: Text('One-time payment (Install / Impl.)')),
                  DropdownMenuItem(value: 'Recurring', child: Text('Recurring revenue')),
                ],
                onChanged: (v) => setS(() => ptype = v ?? 'One-time'),
              ),
              if (ptype == 'Recurring') ...[
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: cycle,
                  decoration: const InputDecoration(labelText: 'Billing cycle'),
                  items: const ['Monthly', 'Quarterly', 'Yearly'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
                  onChanged: (v) => setS(() => cycle = v ?? 'Monthly'),
                ),
              ],
              const SizedBox(height: 10),
              TextField(controller: amtCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: 'Amount (${store.currency})')),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: dateCtrl, decoration: const InputDecoration(labelText: 'Date'))),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: method,
                      decoration: const InputDecoration(labelText: 'Method'),
                      items: const ['Bank transfer', 'Cheque', 'Cash', 'Card'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
                      onChanged: (v) => setS(() => method = v ?? 'Bank transfer'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: () async {
                  final picker = ImagePicker();
                  final file = await picker.pickImage(source: ImageSource.gallery, maxWidth: 1000, imageQuality: 78);
                  if (file != null) {
                    final bytes = await file.readAsBytes();
                    setS(() {
                      attName = file.name;
                      attData = 'data:image/jpeg;base64,${base64Encode(bytes)}';
                    });
                  }
                },
                icon: const Icon(Icons.attach_file_rounded, size: 18),
                label: Text(attName.isEmpty ? 'Attach receipt photo' : '📎 $attName'),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  final amt = double.tryParse(amtCtrl.text) ?? 0;
                  if (amt <= 0) return;
                  store.addPayment(PaymentItem(
                    id: store.uid('y'),
                    leadId: selLead,
                    amount: amt,
                    date: dateCtrl.text.trim().isEmpty ? store.todayStr() : dateCtrl.text.trim(),
                    method: method,
                    paymentType: ptype,
                    billingCycle: ptype == 'Recurring' ? cycle : '',
                    attachmentName: attName,
                    attachmentData: attData,
                  ));
                  Navigator.pop(ctx);
                },
                child: const Text('Save payment'),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
