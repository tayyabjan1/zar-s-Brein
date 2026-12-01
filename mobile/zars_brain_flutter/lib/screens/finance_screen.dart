import 'package:flutter/material.dart';
import '../models/erp_models.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';
import 'leads_screen.dart';

class FinanceScreen extends StatefulWidget {
  final ErpStore store;
  const FinanceScreen({super.key, required this.store});

  @override
  State<FinanceScreen> createState() => _FinanceScreenState();
}

class _FinanceScreenState extends State<FinanceScreen> {
  String _seg = 'overview';
  String _fromDate = '';
  String _toDate = '';
  ErpStore get store => widget.store;

  bool _inRange(String iso) {
    if (_fromDate.isNotEmpty && iso.compareTo(_fromDate) < 0) return false;
    if (_toDate.isNotEmpty && iso.compareTo(_toDate) > 0) return false;
    return true;
  }

  Future<void> _pickDate(bool isFrom) async {
    final cur = isFrom ? _fromDate : _toDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.tryParse(cur) ?? DateTime.now(),
      firstDate: DateTime(2020),
      lastDate: DateTime(2035),
    );
    if (picked != null) {
      final iso = '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
      setState(() {
        if (isFrom) {
          _fromDate = iso;
        } else {
          _toDate = iso;
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final f = store.calcFinance(fromDate: _fromDate, toDate: _toDate);

    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(
        title: const Text('Finance'),
        actions: [
          if (store.canEdit('finance'))
            IconButton(
              icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
              onPressed: _showAddMenu,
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
                ('overview', 'Overview'),
                ('income', 'Income'),
                ('expenses', 'Expenses'),
                ('marketing', 'Marketing'),
              ],
              selected: _seg,
              onChanged: (v) => setState(() => _seg = v),
            ),
            const SizedBox(height: 10),
            AppleCard(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.date_range_rounded, size: 16, color: c.tint),
                      const SizedBox(width: 6),
                      Text('Date Filter', style: TextStyle(color: c.sub, fontSize: 12, fontWeight: FontWeight.w600)),
                      const Spacer(),
                      GestureDetector(
                        onTap: () {
                          final now = DateTime.now();
                          setState(() {
                            _fromDate = '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}-01';
                            _toDate = store.todayStr();
                          });
                        },
                        child: Text('This Month', style: TextStyle(color: c.tint, fontSize: 12, fontWeight: FontWeight.w600)),
                      ),
                      const SizedBox(width: 10),
                      GestureDetector(
                        onTap: () => setState(() {
                          _fromDate = store.relDate(-30);
                          _toDate = store.todayStr();
                        }),
                        child: Text('Last 30d', style: TextStyle(color: c.tint, fontSize: 12, fontWeight: FontWeight.w600)),
                      ),
                      if (_fromDate.isNotEmpty || _toDate.isNotEmpty) ...[
                        const SizedBox(width: 10),
                        GestureDetector(
                          onTap: () => setState(() {
                            _fromDate = '';
                            _toDate = '';
                          }),
                          child: Text('Clear', style: TextStyle(color: c.red, fontSize: 12, fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => _pickDate(true),
                          style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10)),
                          child: Text(_fromDate.isEmpty ? 'From: Any' : 'From: $_fromDate', style: const TextStyle(fontSize: 12)),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => _pickDate(false),
                          style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10)),
                          child: Text(_toDate.isEmpty ? 'To: Any' : 'To: $_toDate', style: const TextStyle(fontSize: 12)),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            if (_seg == 'overview') ..._buildOverview(c, f),
            if (_seg == 'income') ..._buildIncome(c, f),
            if (_seg == 'expenses') ..._buildExpenses(c, f),
            if (_seg == 'marketing') ..._buildMarketing(c, f),
          ],
        ),
      ),
    );
  }

  List<Widget> _buildOverview(AppleColors c, FinanceSummary f) {
    final months = store.lastSixMonths();
    final inVals = months
        .map((m) => store.payments.where((p) => p.leadId.isNotEmpty && p.date.startsWith(m.$1)).fold(0.0, (s, p) => s + p.amount))
        .toList();
    final outVals = months
        .map((m) => store.expenses.where((e) => e.date.startsWith(m.$1)).fold(0.0, (s, e) => s + e.amount))
        .toList();
    final cats = kExpenseCats.map((cat) {
      final v = store.expenses.where((e) => e.category == cat && _inRange(e.date)).fold(0.0, (s, e) => s + e.amount);
      return (cat, v, parseHexColor(kExpenseColors[cat] ?? '#8e8e93'));
    }).toList();

    return [
      AppleCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(width: 8, height: 8, decoration: BoxDecoration(color: c.indigo, shape: BoxShape.circle)),
                const SizedBox(width: 6),
                Text('Expected revenue', style: TextStyle(color: c.sub, fontSize: 13, fontWeight: FontWeight.w600)),
                const Spacer(),
                Text('One-time sum', style: TextStyle(color: c.sub, fontSize: 12)),
              ],
            ),
            const SizedBox(height: 6),
            Text(store.money(f.expectedTotal), style: TextStyle(color: c.ink, fontSize: 28, fontWeight: FontWeight.w700, letterSpacing: -0.6)),
            Divider(height: 20, color: c.sep),
            _rowStat(c.indigo, 'Quotation shared', store.money(f.quoteSharedVal), c),
            const SizedBox(height: 6),
            _rowStat(c.orange, 'Near closing', store.money(f.nearClosingVal), c),
            const SizedBox(height: 6),
            _rowStat(c.tint, 'Development / Installation', store.money(f.devInstallVal), c),
          ],
        ),
      ),
      const SizedBox(height: 12),
      AppleCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(width: 8, height: 8, decoration: BoxDecoration(color: c.purple, shape: BoxShape.circle)),
                const SizedBox(width: 6),
                Text('Recurring revenue', style: TextStyle(color: c.sub, fontSize: 13, fontWeight: FontWeight.w600)),
                const Spacer(),
                Text('Active leads', style: TextStyle(color: c.sub, fontSize: 12)),
              ],
            ),
            const SizedBox(height: 6),
            Text(store.money(f.activeRecurring), style: TextStyle(color: c.purple, fontSize: 28, fontWeight: FontWeight.w700, letterSpacing: -0.6)),
            Divider(height: 20, color: c.sep),
            _rowStat(c.purple, 'Active (non-lost) leads', '${f.activeRecurringCount}', c),
            const SizedBox(height: 6),
            _rowStat(c.green, 'Collected recurring', store.money(f.recurringReceived), c),
          ],
        ),
      ),
      const SizedBox(height: 12),
      AppleCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(width: 8, height: 8, decoration: BoxDecoration(color: c.green, shape: BoxShape.circle)),
                const SizedBox(width: 6),
                Text('Payments received', style: TextStyle(color: c.sub, fontSize: 13, fontWeight: FontWeight.w600)),
                const Spacer(),
                Text('Lead payments', style: TextStyle(color: c.sub, fontSize: 12)),
              ],
            ),
            const SizedBox(height: 6),
            Text(store.money(f.received), style: TextStyle(color: c.ink, fontSize: 28, fontWeight: FontWeight.w700, letterSpacing: -0.6)),
            Divider(height: 20, color: c.sep),
            _rowStat(c.green, 'One-time (Install / Impl.)', store.money(f.oneTimeReceived), c),
            const SizedBox(height: 6),
            _rowStat(c.purple, 'Recurring', store.money(f.recurringReceived), c),
          ],
        ),
      ),
      const SizedBox(height: 12),
      Row(
        children: [
          Expanded(child: KpiTile(label: 'Expenses', value: store.compactMoney(f.expenses), detail: 'Total expenses', dotColor: c.orange)),
          const SizedBox(width: 10),
          Expanded(
            child: KpiTile(
              label: 'Net cash',
              value: store.compactMoney(f.netCash),
              detail: f.netCash >= 0 ? 'Positive' : 'Negative',
              detailColor: f.netCash >= 0 ? c.green : c.red,
              dotColor: c.sub,
            ),
          ),
        ],
      ),
      const SizedBox(height: 12),
      AppleCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('In vs out', style: TextStyle(color: c.ink, fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            BarChartWidget(labels: months.map((m) => m.$2).toList(), series: [(c.green, inVals), (c.orange, outVals)]),
          ],
        ),
      ),
      const SizedBox(height: 12),
      AppleCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Expenses by category', style: TextStyle(color: c.ink, fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            Row(
              children: [
                DonutChartWidget(parts: cats, centerText: store.compactMoney(f.expenses), centerSub: 'total'),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    children: cats.map((x) => Padding(
                          padding: const EdgeInsets.only(bottom: 5),
                          child: _rowStat(x.$3, x.$1, store.compactMoney(x.$2), c),
                        )).toList(),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    ];
  }

  List<Widget> _buildIncome(AppleColors c, FinanceSummary f) {
    final receivables = f.wonLeads.where((l) => store.paidForLead(l.id) < l.value).toList();
    final leadPays = store.payments.where((p) => p.leadId.isNotEmpty && _inRange(p.date)).toList()
      ..sort((a, b) => b.date.compareTo(a.date));

    return [
      SectionHeader('Receivables · ${store.compactMoney(f.outstanding)}'),
      GroupedBox(
        children: receivables.isEmpty
            ? [Padding(padding: const EdgeInsets.all(16), child: Text('All collected', style: TextStyle(color: c.sub)))]
            : receivables.map((l) {
                final pd = store.paidForLead(l.id);
                return Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(l.company, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15))),
                          TextButton(
                            onPressed: () => showRecordPaymentSheet(context, store, leadId: l.id),
                            child: const Text('Record'),
                          ),
                        ],
                      ),
                      AppleProgressBar(pct: pd / (l.value > 0 ? l.value : 1) * 100, color: c.green),
                      const SizedBox(height: 5),
                      Text('${store.compactMoney(pd)} of ${store.compactMoney(l.value)} · ${store.compactMoney(l.value - pd)} due', style: TextStyle(color: c.sub, fontSize: 12)),
                    ],
                  ),
                );
              }).toList(),
      ),
      SectionHeader('Lead payments received', actionLabel: 'Record', onAction: () => showRecordPaymentSheet(context, store)),
      GroupedBox(
        children: leadPays.isEmpty
            ? [Padding(padding: const EdgeInsets.all(16), child: Text('No lead payments recorded yet', style: TextStyle(color: c.sub)))]
            : leadPays.map((p) {
                final l = store.leadById(p.leadId);
                final isRec = p.paymentType == 'Recurring';
                final lbl = isRec ? 'Recurring${p.billingCycle.isNotEmpty ? ' · ${p.billingCycle}' : ''}' : 'One-time';
                return ListTile(
                  title: Wrap(
                    spacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(l?.company ?? 'Lead', style: const TextStyle(fontWeight: FontWeight.w600)),
                      StatusChip(lbl, isRec ? c.purple : c.green),
                    ],
                  ),
                  subtitle: Text('${store.fmtDateYear(p.date)} · ${p.method}${p.attachmentData.isNotEmpty ? ' · 📎' : ''}', style: TextStyle(color: c.sub, fontSize: 12)),
                  trailing: Text(store.money(p.amount), style: TextStyle(color: c.green, fontWeight: FontWeight.w700)),
                  onLongPress: () => store.deletePayment(p.id),
                );
              }).toList(),
      ),
    ];
  }

  List<Widget> _buildExpenses(AppleColors c, FinanceSummary f) {
    final exps = store.expenses.where((e) => _inRange(e.date)).toList()..sort((a, b) => b.date.compareTo(a.date));
    return [
      SectionHeader('All expenses', actionLabel: 'Add', onAction: () => _showExpenseSheet()),
      GroupedBox(
        children: exps.isEmpty
            ? [Padding(padding: const EdgeInsets.all(16), child: Text('No expenses recorded yet', style: TextStyle(color: c.sub)))]
            : exps.map((e) => ListTile(
                  leading: Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(color: parseHexColor(kExpenseColors[e.category] ?? '#8e8e93'), borderRadius: BorderRadius.circular(8)),
                    child: const Icon(Icons.receipt_long_rounded, color: Colors.white, size: 17),
                  ),
                  title: Text(e.description.isEmpty ? e.category : e.description, style: const TextStyle(fontWeight: FontWeight.w500)),
                  subtitle: Text('${e.category} · ${store.fmtDateYear(e.date)}', style: TextStyle(color: c.sub, fontSize: 12)),
                  trailing: Text(store.money(e.amount), style: const TextStyle(fontWeight: FontWeight.w600)),
                  onTap: () => _showExpenseSheet(existing: e),
                )).toList(),
      ),
    ];
  }

  List<Widget> _buildMarketing(AppleColors c, FinanceSummary f) {
    return [
      GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        childAspectRatio: 1.5,
        children: [
          KpiTile(label: 'Budget', value: store.compactMoney(f.mktBudget), detail: 'All channels', dotColor: c.sub),
          KpiTile(label: 'Spent', value: store.compactMoney(f.mktSpent), detail: '${(f.mktSpent / (f.mktBudget > 0 ? f.mktBudget : 1) * 100).round()}% used', dotColor: c.orange),
          KpiTile(label: 'Leads', value: '${f.mktLeads}', detail: 'From marketing', dotColor: c.indigo),
          KpiTile(label: 'Cost / lead', value: store.compactMoney(f.mktSpent / (f.mktLeads > 0 ? f.mktLeads : 1)), detail: 'Average', dotColor: c.purple),
        ],
      ),
      SectionHeader('Channels', actionLabel: 'Add', onAction: () => _showChannelSheet()),
      GroupedBox(
        children: store.channels.isEmpty
            ? [Padding(padding: const EdgeInsets.all(16), child: Text('No marketing channels yet', style: TextStyle(color: c.sub)))]
            : store.channels.map((ch) => Padding(
                  padding: const EdgeInsets.all(14),
                  child: InkWell(
                    onTap: () => _showChannelSheet(existing: ch),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(child: Text(ch.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15))),
                            Text('${ch.leadsGenerated} leads', style: TextStyle(color: c.sub, fontSize: 12)),
                          ],
                        ),
                        const SizedBox(height: 8),
                        AppleProgressBar(pct: ch.spent / (ch.budget > 0 ? ch.budget : 1) * 100, color: ch.spent > ch.budget ? c.red : c.orange),
                        const SizedBox(height: 5),
                        Text('${store.compactMoney(ch.spent)} of ${store.compactMoney(ch.budget)}', style: TextStyle(color: c.sub, fontSize: 12)),
                      ],
                    ),
                  ),
                )).toList(),
      ),
    ];
  }

  Widget _rowStat(Color dot, String label, String val, AppleColors c) => Row(
        children: [
          Container(width: 7, height: 7, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
          const SizedBox(width: 7),
          Expanded(child: Text(label, style: TextStyle(color: c.sub, fontSize: 13))),
          Text(val, style: TextStyle(color: c.ink, fontSize: 13.5, fontWeight: FontWeight.w600)),
        ],
      );

  void _showAddMenu() {
    showModalBottomSheet(
      context: context,
      builder: (_) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(leading: const Icon(Icons.payments_outlined), title: const Text('Record lead payment'), onTap: () { Navigator.pop(context); showRecordPaymentSheet(context, store); }),
            ListTile(leading: const Icon(Icons.receipt_long_outlined), title: const Text('Add expense'), onTap: () { Navigator.pop(context); _showExpenseSheet(); }),
            ListTile(leading: const Icon(Icons.campaign_outlined), title: const Text('Add marketing channel'), onTap: () { Navigator.pop(context); _showChannelSheet(); }),
          ],
        ),
      ),
    );
  }

  void _showExpenseSheet({ExpenseItem? existing}) {
    String cat = existing?.category ?? 'Equipment';
    final amtCtrl = TextEditingController(text: existing != null ? '${existing.amount.round()}' : '');
    final dateCtrl = TextEditingController(text: existing?.date ?? store.todayStr());
    final descCtrl = TextEditingController(text: existing?.description ?? '');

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
              Text(existing == null ? 'Add expense' : 'Edit expense', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: kExpenseCats.contains(cat) ? cat : kExpenseCats.first,
                decoration: const InputDecoration(labelText: 'Category'),
                items: kExpenseCats.map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
                onChanged: (v) => setS(() => cat = v ?? 'Office'),
              ),
              const SizedBox(height: 10),
              TextField(controller: amtCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: 'Amount (${store.currency})')),
              const SizedBox(height: 10),
              TextField(controller: dateCtrl, decoration: const InputDecoration(labelText: 'Date (YYYY-MM-DD)')),
              const SizedBox(height: 10),
              TextField(controller: descCtrl, decoration: const InputDecoration(labelText: 'Description')),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  final amt = double.tryParse(amtCtrl.text) ?? 0;
                  if (amt <= 0) return;
                  if (existing == null) {
                    store.saveExpense(ExpenseItem(id: store.uid('e'), category: cat, amount: amt, date: dateCtrl.text.trim(), description: descCtrl.text.trim()), isNew: true);
                  } else {
                    existing.category = cat;
                    existing.amount = amt;
                    existing.date = dateCtrl.text.trim();
                    existing.description = descCtrl.text.trim();
                    store.saveExpense(existing);
                  }
                  Navigator.pop(ctx);
                },
                child: const Text('Save expense'),
              ),
              if (existing != null) ...[
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () {
                    store.deleteExpense(existing.id);
                    Navigator.pop(ctx);
                  },
                  child: Text('Delete expense', style: TextStyle(color: AppleColors.of(ctx).red)),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  void _showChannelSheet({MarketingChannel? existing}) {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final budCtrl = TextEditingController(text: existing != null ? '${existing.budget.round()}' : '');
    final spCtrl = TextEditingController(text: existing != null ? '${existing.spent.round()}' : '');
    final ldCtrl = TextEditingController(text: existing != null ? '${existing.leadsGenerated}' : '0');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(existing == null ? 'New channel' : 'Edit channel', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Channel name')),
            const SizedBox(height: 10),
            TextField(controller: budCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: 'Budget (${store.currency})')),
            const SizedBox(height: 10),
            TextField(controller: spCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: 'Spent (${store.currency})')),
            const SizedBox(height: 10),
            TextField(controller: ldCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Leads generated')),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () {
                if (nameCtrl.text.trim().isEmpty) return;
                if (existing == null) {
                  store.saveChannel(
                    MarketingChannel(
                      id: store.uid('c'),
                      name: nameCtrl.text.trim(),
                      budget: double.tryParse(budCtrl.text) ?? 0,
                      spent: double.tryParse(spCtrl.text) ?? 0,
                      leadsGenerated: int.tryParse(ldCtrl.text) ?? 0,
                    ),
                    isNew: true,
                  );
                } else {
                  existing.name = nameCtrl.text.trim();
                  existing.budget = double.tryParse(budCtrl.text) ?? 0;
                  existing.spent = double.tryParse(spCtrl.text) ?? 0;
                  existing.leadsGenerated = int.tryParse(ldCtrl.text) ?? 0;
                  store.saveChannel(existing);
                }
                Navigator.pop(ctx);
              },
              child: const Text('Save channel'),
            ),
            if (existing != null) ...[
              const SizedBox(height: 8),
              TextButton(
                onPressed: () {
                  store.deleteChannel(existing.id);
                  Navigator.pop(ctx);
                },
                child: Text('Delete channel', style: TextStyle(color: AppleColors.of(ctx).red)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
