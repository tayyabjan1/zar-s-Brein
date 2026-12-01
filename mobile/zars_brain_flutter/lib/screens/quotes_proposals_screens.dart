import 'package:flutter/material.dart';
import '../models/erp_models.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';

class QuotesScreen extends StatelessWidget {
  final ErpStore store;
  const QuotesScreen({super.key, required this.store});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final c = AppleColors.of(context);
        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: const Text('Quotations'),
            actions: [
              if (store.canEdit('quotes'))
                IconButton(
                  icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
                  onPressed: () async {
                    final q = await store.createQuote();
                    if (context.mounted) {
                      Navigator.push(context, MaterialPageRoute(builder: (_) => QuoteDetailScreen(store: store, quoteId: q.id)));
                    }
                  },
                ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
                childAspectRatio: 1.5,
                children: kQuoteColors.entries.map((e) {
                  final qs = store.quotes.where((q) => q.status == e.key).toList();
                  final tot = qs.fold(0.0, (s, q) => s + q.total);
                  return KpiTile(label: e.key, value: '${qs.length}', detail: store.compactMoney(tot), dotColor: parseHexColor(e.value));
                }).toList(),
              ),
              const SizedBox(height: 14),
              GroupedBox(
                children: store.quotes.isEmpty
                    ? [Padding(padding: const EdgeInsets.all(16), child: Text('No quotations yet', style: TextStyle(color: c.sub)))]
                    : store.quotes.reversed.map((q) {
                        final l = store.leadById(q.leadId);
                        return ListTile(
                          title: Text('${q.quoteNumber} · ${l?.company ?? '—'}', style: const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Row(
                              children: [
                                StatusChip(q.status, parseHexColor(kQuoteColors[q.status] ?? '#8e8e93')),
                                const SizedBox(width: 8),
                                Text(store.fmtDate(q.date), style: TextStyle(color: c.sub, fontSize: 12)),
                              ],
                            ),
                          ),
                          trailing: Text(store.compactMoney(q.total), style: const TextStyle(fontWeight: FontWeight.w600)),
                          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => QuoteDetailScreen(store: store, quoteId: q.id))),
                        );
                      }).toList(),
              ),
            ],
          ),
        );
      },
    );
  }
}

class QuoteDetailScreen extends StatefulWidget {
  final ErpStore store;
  final String quoteId;
  const QuoteDetailScreen({super.key, required this.store, required this.quoteId});

  @override
  State<QuoteDetailScreen> createState() => _QuoteDetailScreenState();
}

class _QuoteDetailScreenState extends State<QuoteDetailScreen> {
  String _seg = 'edit';
  ErpStore get store => widget.store;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final idx = store.quotes.indexWhere((q) => q.id == widget.quoteId);
        if (idx < 0) return Scaffold(appBar: AppBar(), body: const Center(child: Text('Quotation not found')));
        final q = store.quotes[idx];
        final c = AppleColors.of(context);
        final lead = store.leadById(q.leadId);

        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: Text(q.quoteNumber),
            actions: [
              IconButton(
                icon: Icon(Icons.delete_outline, color: c.red),
                onPressed: () {
                  store.deleteQuote(q.id);
                  Navigator.pop(context);
                },
              ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
            children: [
              AppleSegment(items: const [('edit', 'Edit'), ('preview', 'Preview')], selected: _seg, onChanged: (v) => setState(() => _seg = v)),
              const SizedBox(height: 14),
              if (_seg == 'edit') ...[
                GroupedBox(
                  children: [
                    if (store.visibleLeads.isNotEmpty)
                      ListTile(
                        title: const Text('Client'),
                        trailing: DropdownButton<String>(
                          value: store.visibleLeads.any((l) => l.id == q.leadId) ? q.leadId : store.visibleLeads.first.id,
                          underline: const SizedBox.shrink(),
                          items: store.visibleLeads.map((l) => DropdownMenuItem(value: l.id, child: Text(l.company))).toList(),
                          onChanged: (v) {
                            if (v != null) {
                              q.leadId = v;
                              store.saveQuote(q);
                            }
                          },
                        ),
                      ),
                    ListTile(
                      title: const Text('Status'),
                      trailing: DropdownButton<String>(
                        value: kQuoteColors.containsKey(q.status) ? q.status : 'Draft',
                        underline: const SizedBox.shrink(),
                        items: kQuoteColors.keys.map((s) => DropdownMenuItem(value: s, child: Text(s))).toList(),
                        onChanged: (v) {
                          if (v != null) store.setQuoteStatus(q, v);
                        },
                      ),
                    ),
                    ListTile(
                      title: const Text('Date'),
                      trailing: Text(q.date, style: TextStyle(color: c.sub)),
                      onTap: () async {
                        final picked = await showDatePicker(
                          context: context,
                          initialDate: DateTime.tryParse(q.date) ?? DateTime.now(),
                          firstDate: DateTime(2020),
                          lastDate: DateTime(2035),
                        );
                        if (picked != null) {
                          q.date = '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
                          store.saveQuote(q);
                        }
                      },
                    ),
                    ListTile(
                      title: const Text('Valid until'),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(q.validUntil, style: TextStyle(color: c.tint, fontWeight: FontWeight.w500)),
                          const SizedBox(width: 4),
                          Icon(Icons.calendar_today_rounded, size: 15, color: c.tint),
                        ],
                      ),
                      onTap: () async {
                        final picked = await showDatePicker(
                          context: context,
                          initialDate: DateTime.tryParse(q.validUntil) ?? DateTime.now().add(const Duration(days: 15)),
                          firstDate: DateTime(2020),
                          lastDate: DateTime(2035),
                        );
                        if (picked != null) {
                          q.validUntil = '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
                          store.saveQuote(q);
                        }
                      },
                    ),
                  ],
                ),
                SectionHeader('Line items', actionLabel: 'Add line', onAction: () {
                  q.items.add(QuoteLineItem(description: '', quantity: 1, rate: 0));
                  store.saveQuote(q);
                }),
                ...q.items.asMap().entries.map((entry) {
                  final i = entry.key;
                  final item = entry.value;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: AppleCard(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        children: [
                          TextFormField(
                            initialValue: item.description,
                            decoration: const InputDecoration(labelText: 'Item description'),
                            onChanged: (v) {
                              item.description = v;
                              store.saveQuote(q);
                            },
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              Expanded(
                                child: TextFormField(
                                  initialValue: '${item.quantity}',
                                  keyboardType: TextInputType.number,
                                  decoration: const InputDecoration(labelText: 'Qty'),
                                  onChanged: (v) {
                                    item.quantity = double.tryParse(v) ?? 0;
                                    store.saveQuote(q);
                                  },
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: TextFormField(
                                  initialValue: '${item.rate.round()}',
                                  keyboardType: TextInputType.number,
                                  decoration: InputDecoration(labelText: 'Rate (${store.currency})'),
                                  onChanged: (v) {
                                    item.rate = double.tryParse(v) ?? 0;
                                    store.saveQuote(q);
                                  },
                                ),
                              ),
                              IconButton(
                                icon: Icon(Icons.close_rounded, color: c.red),
                                onPressed: () {
                                  q.items.removeAt(i);
                                  store.saveQuote(q);
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
                AppleCard(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          initialValue: '${q.discountPct.round()}',
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Discount %'),
                          onChanged: (v) {
                            q.discountPct = (double.tryParse(v) ?? 0).clamp(0, 100);
                            store.saveQuote(q);
                          },
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextFormField(
                          initialValue: '${q.taxPct.round()}',
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Tax %'),
                          onChanged: (v) {
                            q.taxPct = (double.tryParse(v) ?? 0).clamp(0, 100);
                            store.saveQuote(q);
                          },
                        ),
                      ),
                    ],
                  ),
                ),
                SectionHeader(
                  'Terms & Conditions',
                  actionLabel: 'Reset default',
                  onAction: () {
                    q.notes = kDefaultQuoteTerms;
                    store.saveQuote(q);
                    setState(() {});
                  },
                ),
                AppleCard(
                  padding: const EdgeInsets.all(12),
                  child: TextFormField(
                    key: ValueKey('terms_${q.id}_${q.notes == kDefaultQuoteTerms ? 'def' : 'custom'}'),
                    initialValue: q.notes,
                    maxLines: 9,
                    style: const TextStyle(fontSize: 13, height: 1.45),
                    decoration: const InputDecoration(
                      hintText: 'Terms & Conditions...',
                      border: InputBorder.none,
                      filled: false,
                    ),
                    onChanged: (v) {
                      q.notes = v;
                      store.saveQuote(q);
                    },
                  ),
                ),
              ] else ...[
                AppleCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Quotation', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
                              Text('${q.quoteNumber} · ${store.fmtDateYear(q.date)}', style: TextStyle(color: c.sub, fontSize: 12)),
                            ],
                          ),
                          const Spacer(),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Image.asset('assets/zarstech-logo.png', width: 38, height: 38),
                              const SizedBox(height: 2),
                              Text(store.companyName, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                              if (store.companyAddress.isNotEmpty)
                                Text(store.companyAddress, style: TextStyle(color: c.sub, fontSize: 10.5)),
                            ],
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(child: Text('Prepared for: ${lead?.company ?? '—'}', style: const TextStyle(fontWeight: FontWeight.w600))),
                          Text('Valid: ${store.fmtDate(q.validUntil)}', style: TextStyle(color: c.sub, fontSize: 12)),
                        ],
                      ),
                      Divider(height: 22, color: c.sep),
                      ...q.items.map((it) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Row(
                              children: [
                                Expanded(child: Text(it.description.isEmpty ? 'Item' : it.description)),
                                Text('${it.quantity} × ${store.money(it.rate)}', style: TextStyle(color: c.sub, fontSize: 12.5)),
                              ],
                            ),
                          )),
                      Divider(height: 22, color: c.sep),
                      if (q.discountPct > 0)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Row(
                            children: [
                              Text('Discount ${q.discountPct.round()}%', style: TextStyle(color: c.sub, fontSize: 13)),
                              const Spacer(),
                              Text('− ${store.money(q.discountAmount)}', style: TextStyle(color: c.sub, fontSize: 13)),
                            ],
                          ),
                        ),
                      if (q.taxPct > 0)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Row(
                            children: [
                              Text('Tax ${q.taxPct.round()}%', style: TextStyle(color: c.sub, fontSize: 13)),
                              const Spacer(),
                              Text(store.money(q.taxAmount), style: TextStyle(color: c.sub, fontSize: 13)),
                            ],
                          ),
                        ),
                      Row(
                        children: [
                          const Text('Total', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                          const Spacer(),
                          Text(store.money(q.total), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                        ],
                      ),
                      if (store.bankDetails.trim().isNotEmpty) ...[
                        Divider(height: 24, color: c.sep),
                        const Text('Bank & Payment Details', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 4),
                        Text(store.bankDetails, style: TextStyle(color: c.sub, fontSize: 12, height: 1.45)),
                      ],
                      if (q.notes.trim().isNotEmpty) ...[
                        Divider(height: 24, color: c.sep),
                        const Text('Terms & Conditions', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 6),
                        Text(q.notes, style: TextStyle(color: c.sub, fontSize: 12, height: 1.5)),
                      ],
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 14),
              AppleCard(
                child: Row(
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Total', style: TextStyle(color: c.sub, fontSize: 12)),
                        Text(store.money(q.total), style: TextStyle(color: c.ink, fontSize: 22, fontWeight: FontWeight.w700)),
                      ],
                    ),
                    const Spacer(),
                    if (q.status == 'Draft')
                      FilledButton(onPressed: () => store.setQuoteStatus(q, 'Sent'), child: const Text('Mark sent'))
                    else if (q.status == 'Sent')
                      FilledButton(
                        style: FilledButton.styleFrom(backgroundColor: c.green),
                        onPressed: () => store.setQuoteStatus(q, 'Accepted'),
                        child: const Text('Mark accepted'),
                      ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class ProposalsScreen extends StatelessWidget {
  final ErpStore store;
  const ProposalsScreen({super.key, required this.store});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final c = AppleColors.of(context);
        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: const Text('Proposals'),
            actions: [
              if (store.canEdit('proposals'))
                IconButton(
                  icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
                  onPressed: () async {
                    final p = await store.createProposal();
                    if (context.mounted) {
                      Navigator.push(context, MaterialPageRoute(builder: (_) => ProposalDetailScreen(store: store, proposalId: p.id)));
                    }
                  },
                ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: store.proposals.isEmpty
                ? [AppleCard(child: Center(child: Text('No proposals yet', style: TextStyle(color: c.sub))))]
                : store.proposals.reversed.map((p) {
                    final l = store.leadById(p.leadId);
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: AppleCard(
                        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProposalDetailScreen(store: store, proposalId: p.id))),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Text('${p.proposalNumber} · ${store.fmtDate(p.date)}', style: TextStyle(color: c.sub, fontSize: 12)),
                                const Spacer(),
                                StatusChip(p.status, parseHexColor(kPropColors[p.status] ?? '#8e8e93')),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(p.title, style: TextStyle(color: c.ink, fontSize: 17, fontWeight: FontWeight.w600)),
                            Text(l?.company ?? '—', style: TextStyle(color: c.sub, fontSize: 13.5)),
                          ],
                        ),
                      ),
                    );
                  }).toList(),
          ),
        );
      },
    );
  }
}

class ProposalDetailScreen extends StatefulWidget {
  final ErpStore store;
  final String proposalId;
  const ProposalDetailScreen({super.key, required this.store, required this.proposalId});

  @override
  State<ProposalDetailScreen> createState() => _ProposalDetailScreenState();
}

class _ProposalDetailScreenState extends State<ProposalDetailScreen> {
  String _seg = 'edit';
  ErpStore get store => widget.store;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final idx = store.proposals.indexWhere((p) => p.id == widget.proposalId);
        if (idx < 0) return Scaffold(appBar: AppBar(), body: const Center(child: Text('Proposal not found')));
        final p = store.proposals[idx];
        final c = AppleColors.of(context);
        final lead = store.leadById(p.leadId);

        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: Text(p.proposalNumber),
            actions: [
              IconButton(
                icon: Icon(Icons.delete_outline, color: c.red),
                onPressed: () {
                  store.deleteProposal(p.id);
                  Navigator.pop(context);
                },
              ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
            children: [
              AppleSegment(items: const [('edit', 'Edit'), ('preview', 'Preview')], selected: _seg, onChanged: (v) => setState(() => _seg = v)),
              const SizedBox(height: 14),
              if (_seg == 'edit') ...[
                AppleCard(
                  child: Column(
                    children: [
                      TextFormField(
                        initialValue: p.title,
                        decoration: const InputDecoration(labelText: 'Title'),
                        onChanged: (v) {
                          p.title = v;
                          store.saveProposal(p);
                        },
                      ),
                      const SizedBox(height: 10),
                      TextFormField(
                        initialValue: p.summary,
                        maxLines: 3,
                        decoration: const InputDecoration(labelText: 'Executive summary'),
                        onChanged: (v) {
                          p.summary = v;
                          store.saveProposal(p);
                        },
                      ),
                      const SizedBox(height: 10),
                      TextFormField(
                        initialValue: p.scope,
                        maxLines: 3,
                        decoration: const InputDecoration(labelText: 'Scope of work'),
                        onChanged: (v) {
                          p.scope = v;
                          store.saveProposal(p);
                        },
                      ),
                      const SizedBox(height: 10),
                      TextFormField(
                        initialValue: p.timeline,
                        maxLines: 2,
                        decoration: const InputDecoration(labelText: 'Timeline'),
                        onChanged: (v) {
                          p.timeline = v;
                          store.saveProposal(p);
                        },
                      ),
                      const SizedBox(height: 10),
                      TextFormField(
                        initialValue: p.terms,
                        maxLines: 2,
                        decoration: const InputDecoration(labelText: 'Terms & warranty'),
                        onChanged: (v) {
                          p.terms = v;
                          store.saveProposal(p);
                        },
                      ),
                    ],
                  ),
                ),
              ] else ...[
                AppleCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${p.proposalNumber} · ${store.fmtDateYear(p.date)}', style: TextStyle(color: c.sub, fontSize: 12)),
                                Text(p.title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
                                Text('Prepared for ${lead?.company ?? '—'}', style: TextStyle(color: c.sub)),
                              ],
                            ),
                          ),
                          Image.asset('assets/zarstech-logo.png', width: 42, height: 42),
                        ],
                      ),
                      Divider(height: 22, color: c.sep),
                      _sec('Executive summary', p.summary, c),
                      _sec('Scope of work', p.scope, c),
                      _sec('Timeline', p.timeline, c),
                      _sec('Terms & warranty', p.terms, c),
                    ],
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _sec(String title, String body, AppleColors c) {
    if (body.trim().isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
          const SizedBox(height: 4),
          Text(body, style: TextStyle(color: c.ink, fontSize: 14, height: 1.45)),
        ],
      ),
    );
  }
}
