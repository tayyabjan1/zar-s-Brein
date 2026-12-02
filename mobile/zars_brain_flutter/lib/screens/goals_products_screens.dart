import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/erp_models.dart';
import '../services/erp_store.dart';
import '../theme/apple_theme.dart';
import '../widgets/ios_widgets.dart';

class GoalsScreen extends StatelessWidget {
  final ErpStore store;
  const GoalsScreen({super.key, required this.store});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final c = AppleColors.of(context);
        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: const Text('Goals'),
            actions: [
              if (store.canEdit('goals'))
                IconButton(
                  icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
                  onPressed: () => _showGoalSheet(context),
                ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              if (store.goals.isNotEmpty) ...[
                AppleCard(
                  padding: const EdgeInsets.symmetric(vertical: 20),
                  child: Center(
                    child: ActivityRings(
                      size: 184,
                      strokeWidth: 16,
                      rings: store.goals.take(4).map((g) {
                        final v = store.goalCurrentValue(g);
                        final pct = g.target > 0 ? v / g.target * 100 : 0.0;
                        return (pct, parseHexColor(g.color));
                      }).toList(),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
              ],
              if (store.goals.isEmpty)
                AppleCard(child: Center(child: Text('No goals yet. Tap + to set a target.', style: TextStyle(color: c.sub))))
              else
                ...store.goals.map((g) {
                  final v = store.goalCurrentValue(g);
                  final pct = g.target > 0 ? (v / g.target * 100) : 0.0;
                  final col = parseHexColor(g.color);
                  final fmtV = g.metric == 'revenue' ? store.compactMoney(v) : '${v.round()}';
                  final fmtT = g.metric == 'revenue' ? store.compactMoney(g.target) : '${g.target.round()}';
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: AppleCard(
                      onTap: () => _showGoalSheet(context, existing: g),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(width: 9, height: 9, decoration: BoxDecoration(color: col, shape: BoxShape.circle)),
                              const SizedBox(width: 8),
                              Expanded(child: Text(g.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15.5))),
                              StatusChip(pct >= 50 ? 'On track' : 'In progress', pct >= 50 ? c.green : c.orange),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.baseline,
                            textBaseline: TextBaseline.alphabetic,
                            children: [
                              Text('${pct.round()}%', style: TextStyle(color: col, fontSize: 28, fontWeight: FontWeight.w700)),
                              const Spacer(),
                              Text('$fmtV of $fmtT', style: TextStyle(color: c.sub, fontSize: 13)),
                            ],
                          ),
                          const SizedBox(height: 8),
                          AppleProgressBar(pct: pct, color: col, height: 8),
                        ],
                      ),
                    ),
                  );
                }),
            ],
          ),
        );
      },
    );
  }

  void _showGoalSheet(BuildContext context, {GoalItem? existing}) {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final targetCtrl = TextEditingController(text: existing != null ? '${existing.target.round()}' : '');
    final manualCtrl = TextEditingController(text: existing != null ? '${existing.manualValue.round()}' : '0');
    String metric = existing?.metric ?? 'revenue';
    String color = existing?.color ?? '#30b0c7';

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
              Text(existing == null ? 'New goal' : 'Edit goal', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Goal name')),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: kGoalMetrics.containsKey(metric) ? metric : 'revenue',
                decoration: const InputDecoration(labelText: 'Tracks'),
                items: kGoalMetrics.entries.map((e) => DropdownMenuItem(value: e.key, child: Text(e.value))).toList(),
                onChanged: (v) => setS(() => metric = v ?? 'revenue'),
              ),
              const SizedBox(height: 10),
              TextField(controller: targetCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Target')),
              if (metric == 'manual') ...[
                const SizedBox(height: 10),
                TextField(controller: manualCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Achieved (manual)')),
              ],
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  if (nameCtrl.text.trim().isEmpty) return;
                  if (existing == null) {
                    store.saveGoal(
                      GoalItem(
                        id: store.uid('g'),
                        name: nameCtrl.text.trim(),
                        metric: metric,
                        target: double.tryParse(targetCtrl.text) ?? 0,
                        manualValue: double.tryParse(manualCtrl.text) ?? 0,
                        startDate: store.todayStr(),
                        endDate: store.relDate(90),
                        ownerId: store.currentUser.id,
                        color: color,
                      ),
                      isNew: true,
                    );
                  } else {
                    existing.name = nameCtrl.text.trim();
                    existing.metric = metric;
                    existing.target = double.tryParse(targetCtrl.text) ?? 0;
                    existing.manualValue = double.tryParse(manualCtrl.text) ?? 0;
                    store.saveGoal(existing);
                  }
                  Navigator.pop(ctx);
                },
                child: const Text('Save goal'),
              ),
              if (existing != null) ...[
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () {
                    store.deleteGoal(existing.id);
                    Navigator.pop(ctx);
                  },
                  child: Text('Delete goal', style: TextStyle(color: AppleColors.of(ctx).red)),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class ProductsScreen extends StatefulWidget {
  final ErpStore store;
  const ProductsScreen({super.key, required this.store});

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  String _search = '';
  String _cat = 'all';

  ErpStore get store => widget.store;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final isDark = Theme.of(context).brightness == Brightness.dark;
        final bg = isDark ? const Color(0xFF08060F) : const Color(0xFFF4F1FA);
        final cardBg = isDark ? const Color(0xFF110C1E) : Colors.white;
        final ink = isDark ? Colors.white : const Color(0xFF140E22);
        final sub = isDark ? const Color(0xFFA7A0B5) : const Color(0xFF625B76);
        final acc = isDark ? const Color(0xFFD9B9FF) : const Color(0xFF5420A8);
        final ok = isDark ? const Color(0xFF7FE0B0) : const Color(0xFF127A4B);
        final borderCol = isDark ? const Color(0x28D9B9FF) : const Color(0x225420A8);

        final all = store.products;
        final cats = <String>['all', ...{for (final p in all) p.category}];
        final filtered = all.where((p) {
          if (_cat != 'all' && p.category != _cat) return false;
          if (_search.trim().isEmpty) return true;
          final q = _search.toLowerCase();
          return '${p.name} ${p.tagline} ${p.category} ${p.description}'.toLowerCase().contains(q);
        }).toList();

        final videoCount = all.where((p) => p.videoUrl.isNotEmpty).length;
        final featCount = all.fold<int>(0, (s, p) => s + p.features.length);

        return Scaffold(
          backgroundColor: bg,
          appBar: AppBar(
            backgroundColor: bg,
            title: Text('Products', style: TextStyle(color: ink, fontWeight: FontWeight.w700)),
            actions: [
              if (store.canEdit('products'))
                IconButton(
                  icon: const Icon(Icons.add_circle_rounded, color: Color(0xFF8B35FF)),
                  onPressed: () => showProductSheet(context, store),
                ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              Row(
                children: [
                  Expanded(
                    child: _ztStatCard(cardBg, borderCol, ink, sub, const Color(0xFF8B35FF), 'Software products', '${all.length}', '${all.where((p) => p.status == 'Active').length} active'),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _ztStatCard(cardBg, borderCol, ink, sub, const Color(0xFFB66AFF), 'With demo video', '$videoCount', '$featCount features'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                onChanged: (v) => setState(() => _search = v),
                style: TextStyle(color: ink, fontSize: 14),
                decoration: InputDecoration(
                  hintText: 'Search software products…',
                  hintStyle: TextStyle(color: sub),
                  prefixIcon: Icon(Icons.search_rounded, color: sub, size: 20),
                  filled: true,
                  fillColor: cardBg,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: borderCol)),
                  enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: borderCol)),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                height: 36,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: cats.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (_, i) {
                    final cat = cats[i];
                    final on = _cat == cat;
                    return GestureDetector(
                      onTap: () => setState(() => _cat = cat),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: on ? const Color(0xFF8B35FF) : cardBg,
                          borderRadius: BorderRadius.circular(10),
                          border: on ? null : Border.all(color: borderCol),
                        ),
                        child: Text(
                          cat == 'all' ? 'All' : cat,
                          style: TextStyle(color: on ? Colors.white : ink, fontSize: 12.5, fontWeight: FontWeight.w600),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 14),
              if (filtered.isEmpty)
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(20), border: Border.all(color: borderCol)),
                  child: Center(child: Text('No software products found.', style: TextStyle(color: sub))),
                )
              else
                ...filtered.map((p) {
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: GestureDetector(
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProductDetailScreen(store: store, productId: p.id))),
                      child: Container(
                        decoration: BoxDecoration(
                          color: cardBg,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: borderCol),
                          boxShadow: isDark ? null : const [BoxShadow(color: Color(0x143C1E78), blurRadius: 24, offset: Offset(0, 8))],
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SizedBox(
                              height: 156,
                              width: double.infinity,
                              child: Stack(
                                fit: StackFit.expand,
                                children: [
                                  Container(
                                    decoration: const BoxDecoration(
                                      gradient: LinearGradient(
                                        begin: Alignment.topRight,
                                        end: Alignment.bottomLeft,
                                        colors: [Color(0xFF3E197A), Color(0xFF190B35), Color(0xFF08060F)],
                                      ),
                                    ),
                                    child: p.images.isNotEmpty
                                        ? _productImg(p.images.first)
                                        : Center(child: Opacity(opacity: 0.3, child: Image.asset('assets/zarstech-logo.png', width: 92))),
                                  ),
                                  Positioned(
                                    top: 12,
                                    left: 12,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: const Color(0xB808060F),
                                        borderRadius: BorderRadius.circular(99),
                                        border: Border.all(color: const Color(0x44D9B9FF)),
                                      ),
                                      child: Text(p.category, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600)),
                                    ),
                                  ),
                                  if (p.videoUrl.isNotEmpty)
                                    Positioned(
                                      top: 12,
                                      right: 12,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(99)),
                                        child: const Text('▶ Demo video', style: TextStyle(color: Color(0xFF08060F), fontSize: 11, fontWeight: FontWeight.w700)),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.all(16),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(child: Text(p.name, style: TextStyle(color: ink, fontSize: 18, fontWeight: FontWeight.w700))),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: const Color(0x203CC88C),
                                          borderRadius: BorderRadius.circular(99),
                                          border: Border.all(color: const Color(0x4D3CC88C)),
                                        ),
                                        child: Text(p.status, style: TextStyle(color: ok, fontSize: 11, fontWeight: FontWeight.w600)),
                                      ),
                                    ],
                                  ),
                                  if (p.tagline.isNotEmpty) ...[
                                    const SizedBox(height: 5),
                                    Text(p.tagline, style: TextStyle(color: sub, fontSize: 13, height: 1.4)),
                                  ],
                                  if (p.features.isNotEmpty) ...[
                                    const SizedBox(height: 8),
                                    Wrap(
                                      spacing: 6,
                                      runSpacing: 6,
                                      children: p.features.take(3).map((f) {
                                        return Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: isDark ? const Color(0x10FFFFFF) : const Color(0x105420A8),
                                            borderRadius: BorderRadius.circular(7),
                                          ),
                                          child: Text(f.length > 26 ? '${f.substring(0, 25)}…' : f, style: TextStyle(color: acc, fontSize: 11)),
                                        );
                                      }).toList(),
                                    ),
                                  ],
                                  Divider(height: 22, color: borderCol),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text('Starting price', style: TextStyle(color: sub, fontSize: 11)),
                                            Text(p.price > 0 ? store.money(p.price) : 'Custom', style: TextStyle(color: ink, fontSize: 19, fontWeight: FontWeight.w700)),
                                          ],
                                        ),
                                      ),
                                      OutlinedButton(
                                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProductDetailScreen(store: store, productId: p.id))),
                                        style: OutlinedButton.styleFrom(
                                          foregroundColor: ink,
                                          side: BorderSide(color: borderCol),
                                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
                                        ),
                                        child: const Text('Open'),
                                      ),
                                      const SizedBox(width: 8),
                                      FilledButton(
                                        onPressed: () async {
                                          final txt = _buildProductShareText(p, store.companyName, store.money(p.price), audience: 'client');
                                          await launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(txt)}'), mode: LaunchMode.externalApplication);
                                        },
                                        style: FilledButton.styleFrom(
                                          backgroundColor: const Color(0xFF8B35FF),
                                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
                                        ),
                                        child: const Text('Share'),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }),
            ],
          ),
        );
      },
    );
  }

  Widget _ztStatCard(Color bg, Color border, Color ink, Color sub, Color dot, String label, String val, String note) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(16), border: Border.all(color: border)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(width: 8, height: 8, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
              const SizedBox(width: 6),
              Expanded(child: Text(label, style: TextStyle(color: sub, fontSize: 12), overflow: TextOverflow.ellipsis)),
            ],
          ),
          const SizedBox(height: 6),
          Text(val, style: TextStyle(color: ink, fontSize: 28, fontWeight: FontWeight.w700)),
          Text(note, style: TextStyle(color: sub, fontSize: 11.5)),
        ],
      ),
    );
  }
}

String _buildProductShareText(
  SoftwareProduct p,
  String companyName,
  String formattedPrice, {
  String audience = 'client',
  bool includeVideo = true,
  bool includeFeatures = true,
}) {
  final lines = <String>[];
  if (audience == 'partner') {
    lines.add('Hi! Sharing *${p.name}* from $companyName for your clients.');
    if (p.tagline.isNotEmpty) lines.add(p.tagline);
    if (p.price > 0) lines.add('List price: *$formattedPrice* — partner terms attached.');
  } else {
    lines.add('Hi! Here is *${p.name}* by $companyName.');
    if (p.tagline.isNotEmpty) lines.add(p.tagline);
    if (p.price > 0) lines.add('Starting from *$formattedPrice*.');
  }
  if (includeFeatures && p.features.isNotEmpty) {
    lines.add('\n*Key Features:*');
    for (final f in p.features) {
      lines.add('• $f');
    }
  }
  if (includeVideo && p.videoUrl.isNotEmpty) {
    lines.add('\nWatch the demo: ${p.videoUrl}');
  }
  return lines.join('\n');
}

class ProductDetailScreen extends StatefulWidget {
  final ErpStore store;
  final String productId;
  const ProductDetailScreen({super.key, required this.store, required this.productId});

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  String _mediaTab = 'video';
  int _imgIdx = 0;
  String _audience = 'client';
  bool _incVideo = true;
  bool _incFeats = false;
  bool _following = false;

  ErpStore get store => widget.store;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final idx = store.products.indexWhere((x) => x.id == widget.productId);
        if (idx < 0) return Scaffold(appBar: AppBar(), body: const Center(child: Text('Product not found')));
        final p = store.products[idx];
        final isDark = Theme.of(context).brightness == Brightness.dark;
        final bg = isDark ? const Color(0xFF08060F) : const Color(0xFFF4F1FA);
        final cardBg = isDark ? const Color(0xFF110C1E) : Colors.white;
        final ink = isDark ? Colors.white : const Color(0xFF140E22);
        final sub = isDark ? const Color(0xFFA7A0B5) : const Color(0xFF625B76);
        final acc = isDark ? const Color(0xFFD9B9FF) : const Color(0xFF5420A8);
        final ok = isDark ? const Color(0xFF7FE0B0) : const Color(0xFF127A4B);
        final borderCol = isDark ? const Color(0x28D9B9FF) : const Color(0x225420A8);
        final showVideo = _mediaTab == 'video' && p.videoUrl.isNotEmpty;
        final msg = _buildProductShareText(
          p,
          store.companyName,
          store.money(p.price),
          audience: _audience,
          includeVideo: _incVideo,
          includeFeatures: _incFeats,
        );
        final more = store.products.where((x) => x.id != p.id).take(3).toList();

        return Scaffold(
          backgroundColor: bg,
          appBar: AppBar(
            backgroundColor: bg,
            title: Text(p.name, style: TextStyle(color: ink, fontWeight: FontWeight.w700)),
            actions: [
              IconButton(
                icon: Icon(Icons.edit_outlined, color: acc),
                onPressed: () => showProductSheet(context, store, existing: p),
              ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 36),
            children: [
              // MEDIA CARD
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(22), border: Border.all(color: borderCol)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        _tabPill('Demo video', _mediaTab == 'video', isDark, () => setState(() => _mediaTab = 'video')),
                        const SizedBox(width: 6),
                        _tabPill('Screenshots (${p.images.length})', _mediaTab == 'shots', isDark, () => setState(() => _mediaTab = 'shots')),
                      ],
                    ),
                    const SizedBox(height: 12),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(16),
                      child: AspectRatio(
                        aspectRatio: 16 / 9,
                        child: showVideo
                            ? GestureDetector(
                                onTap: () async {
                                  final u = Uri.tryParse(p.videoUrl);
                                  if (u != null) await launchUrl(u, mode: LaunchMode.externalApplication);
                                },
                                child: Container(
                                  decoration: const BoxDecoration(
                                    gradient: LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [Color(0xFF2E1460), Color(0xFF08060F)],
                                    ),
                                  ),
                                  child: Stack(
                                    children: [
                                      Center(
                                        child: Container(
                                          width: 64,
                                          height: 64,
                                          decoration: const BoxDecoration(
                                            color: Colors.white,
                                            shape: BoxShape.circle,
                                            boxShadow: [BoxShadow(color: Color(0xAA8B35FF), blurRadius: 36)],
                                          ),
                                          child: const Icon(Icons.play_arrow_rounded, color: Color(0xFF08060F), size: 36),
                                        ),
                                      ),
                                      Positioned(
                                        left: 14,
                                        bottom: 12,
                                        child: Text('${p.name} — Demo', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13.5)),
                                      ),
                                      const Positioned(
                                        right: 12,
                                        bottom: 10,
                                        child: Text('Watch ↗', style: TextStyle(color: Color(0xFFD9B9FF), fontWeight: FontWeight.w600, fontSize: 12)),
                                      ),
                                    ],
                                  ),
                                ),
                              )
                            : Container(
                                color: const Color(0xFF190B35),
                                child: p.images.isNotEmpty
                                    ? _productImg(p.images[_imgIdx.clamp(0, p.images.length - 1)])
                                    : Center(child: Image.asset('assets/zarstech-logo.png', width: 90)),
                              ),
                      ),
                    ),
                    if (p.images.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      SizedBox(
                        height: 54,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          itemCount: p.images.length,
                          separatorBuilder: (_, __) => const SizedBox(width: 8),
                          itemBuilder: (_, i) => GestureDetector(
                            onTap: () => setState(() {
                              _mediaTab = 'shots';
                              _imgIdx = i;
                            }),
                            child: Container(
                              width: 72,
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(
                                  color: (_mediaTab == 'shots' && _imgIdx == i) ? const Color(0xFFB66AFF) : borderCol,
                                  width: 2,
                                ),
                              ),
                              clipBehavior: Clip.antiAlias,
                              child: _productImg(p.images[i]),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // HERO INFO + CTA CARD
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [const Color(0x248B35FF), cardBg],
                  ),
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: borderCol),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(color: const Color(0x288B35FF), borderRadius: BorderRadius.circular(99)),
                          child: Text(p.category, style: TextStyle(color: acc, fontSize: 11.5, fontWeight: FontWeight.w600)),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(color: const Color(0x203CC88C), borderRadius: BorderRadius.circular(99)),
                          child: Text(p.status, style: TextStyle(color: ok, fontSize: 11.5, fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(p.name, style: TextStyle(color: ink, fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: -0.6)),
                    if (p.tagline.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(p.tagline, style: TextStyle(color: sub, fontSize: 14.5, height: 1.45)),
                    ],
                    const SizedBox(height: 14),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: isDark ? const Color(0x8C08060F) : const Color(0x105420A8),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: borderCol),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Starting price', style: TextStyle(color: sub, fontSize: 11.5)),
                          Text(p.price > 0 ? store.money(p.price) : 'Custom Pricing', style: TextStyle(color: acc, fontSize: 28, fontWeight: FontWeight.w800)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: FilledButton.icon(
                        style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFF25A162),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
                        ),
                        onPressed: () async {
                          await launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'), mode: LaunchMode.externalApplication);
                        },
                        icon: const Icon(Icons.chat_rounded, size: 18),
                        label: const Text('Share on WhatsApp', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: _buildProductShareText(p, store.companyName, store.money(p.price), audience: _audience)));
                              ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Copied ${p.name} details')));
                            },
                            style: OutlinedButton.styleFrom(foregroundColor: ink, side: BorderSide(color: borderCol)),
                            child: const Text('Copy details'),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () => setState(() => _following = !_following),
                            style: OutlinedButton.styleFrom(
                              backgroundColor: _following ? const Color(0xFF8B35FF) : null,
                              foregroundColor: _following ? Colors.white : ink,
                              side: BorderSide(color: _following ? const Color(0xFF8B35FF) : borderCol),
                            ),
                            child: Text(_following ? 'Following' : 'Follow updates'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              if (p.description.isNotEmpty) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(20), border: Border.all(color: borderCol)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('OVERVIEW', style: TextStyle(color: Color(0xFFB66AFF), fontSize: 11.5, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
                      const SizedBox(height: 10),
                      Text(p.description, style: TextStyle(color: ink, fontSize: 15.5, height: 1.5)),
                    ],
                  ),
                ),
              ],

              if (p.features.isNotEmpty) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(20), border: Border.all(color: borderCol)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('KEY FEATURES (${p.features.length})', style: const TextStyle(color: Color(0xFFB66AFF), fontSize: 11.5, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
                      const SizedBox(height: 12),
                      ...p.features.asMap().entries.map((e) => Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              color: isDark ? const Color(0x0AFFFFFF) : const Color(0x0A5420A8),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: borderCol),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 28,
                                  height: 28,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    color: const Color(0x368B35FF),
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(color: const Color(0x66B66AFF)),
                                  ),
                                  child: Text('${e.key + 1}'.padLeft(2, '0'), style: TextStyle(color: acc, fontSize: 12, fontWeight: FontWeight.w700)),
                                ),
                                const SizedBox(width: 12),
                                Expanded(child: Text(e.value, style: TextStyle(color: ink, fontSize: 14))),
                              ],
                            ),
                          )),
                    ],
                  ),
                ),
              ],

              // SHARE KIT
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(20), border: Border.all(color: borderCol)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Expanded(child: Text('SHARE KIT', style: TextStyle(color: Color(0xFFB66AFF), fontSize: 11.5, fontWeight: FontWeight.w700, letterSpacing: 1.2))),
                        _segMini('Client', _audience == 'client', () => setState(() => _audience = 'client')),
                        const SizedBox(width: 4),
                        _segMini('Partner', _audience == 'partner', () => setState(() => _audience = 'partner')),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0B2A1F),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0x453CC88C)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('WhatsApp message', style: TextStyle(color: Color(0xFF7FE0B0), fontSize: 11.5, fontWeight: FontWeight.w600)),
                          const SizedBox(height: 6),
                          Text(msg, style: const TextStyle(color: Color(0xFFE6F5EE), fontSize: 13, height: 1.5)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: [
                        FilterChip(
                          label: const Text('Demo video'),
                          selected: _incVideo,
                          onSelected: (v) => setState(() => _incVideo = v),
                        ),
                        FilterChip(
                          label: const Text('Feature list'),
                          selected: _incFeats,
                          onSelected: (v) => setState(() => _incFeats = v),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              if (more.isNotEmpty) ...[
                const SizedBox(height: 18),
                Text('More products', style: TextStyle(color: ink, fontSize: 18, fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                ...more.map((mp) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        tileColor: cardBg,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: borderCol)),
                        leading: Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(color: const Color(0xFF190B35), borderRadius: BorderRadius.circular(11)),
                          padding: const EdgeInsets.all(8),
                          child: Image.asset('assets/zarstech-logo.png'),
                        ),
                        title: Text(mp.name, style: TextStyle(color: ink, fontWeight: FontWeight.w700)),
                        subtitle: Text(mp.category, style: TextStyle(color: sub, fontSize: 12)),
                        trailing: Text(mp.price > 0 ? store.compactMoney(mp.price) : 'Custom', style: TextStyle(color: acc, fontWeight: FontWeight.w700)),
                        onTap: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => ProductDetailScreen(store: store, productId: mp.id))),
                      ),
                    )),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _tabPill(String label, bool on, bool isDark, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 7),
        decoration: BoxDecoration(
          color: on ? (isDark ? Colors.white : const Color(0xFF140E22)) : Colors.transparent,
          borderRadius: BorderRadius.circular(9),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: on ? (isDark ? const Color(0xFF08060F) : Colors.white) : (isDark ? const Color(0xFFC9C3D6) : const Color(0xFF4B4560)),
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  Widget _segMini(String label, bool on, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
        decoration: BoxDecoration(
          color: on ? const Color(0xFF8B35FF) : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Text(label, style: TextStyle(color: on ? Colors.white : Colors.grey, fontSize: 12, fontWeight: FontWeight.w600)),
      ),
    );
  }
}

Widget _productImg(String src) {
  if (src.startsWith('data:image/')) {
    try {
      return Image.memory(base64Decode(src.split(',').last), fit: BoxFit.cover);
    } catch (_) {}
  }
  if (src.startsWith('http')) {
    return Image.network(src, fit: BoxFit.cover, errorBuilder: (_, __, ___) => Image.asset('assets/zarstech-logo.png', fit: BoxFit.contain));
  }
  return Container(
    color: const Color(0xFF1C1C1E),
    padding: const EdgeInsets.all(24),
    child: Image.asset('assets/zarstech-logo.png', fit: BoxFit.contain),
  );
}

void showProductSheet(BuildContext context, ErpStore store, {SoftwareProduct? existing}) {
  final nameCtrl = TextEditingController(text: existing?.name ?? '');
  final priceCtrl = TextEditingController(text: existing != null ? '${existing.price.round()}' : '0');
  final tagCtrl = TextEditingController(text: existing?.tagline ?? '');
  final vidCtrl = TextEditingController(text: existing?.videoUrl ?? '');
  final descCtrl = TextEditingController(text: existing?.description ?? '');
  final featCtrl = TextEditingController(text: existing?.features.join('\n') ?? '');
  String cat = existing?.category ?? 'POS Software';
  final imgs = [...(existing?.images ?? <String>[])];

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
              Text(existing == null ? 'New product' : 'Edit product', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Product name *')),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: kProductCats.contains(cat) ? cat : kProductCats.first,
                decoration: const InputDecoration(labelText: 'Category'),
                items: kProductCats.map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
                onChanged: (v) => setS(() => cat = v ?? 'POS Software'),
              ),
              const SizedBox(height: 10),
              TextField(controller: priceCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: 'Starting price (${store.currency})')),
              const SizedBox(height: 10),
              TextField(controller: tagCtrl, decoration: const InputDecoration(labelText: 'Tagline')),
              const SizedBox(height: 10),
              TextField(controller: vidCtrl, decoration: const InputDecoration(labelText: 'Demo video link (YouTube / Google Drive)')),
              const SizedBox(height: 10),
              TextField(controller: descCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Overview')),
              const SizedBox(height: 10),
              TextField(controller: featCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Features (one per line)')),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () async {
                  final picker = ImagePicker();
                  final file = await picker.pickImage(source: ImageSource.gallery, maxWidth: 1000, imageQuality: 78);
                  if (file != null) {
                    final b = await file.readAsBytes();
                    setS(() => imgs.add('data:image/jpeg;base64,${base64Encode(b)}'));
                  }
                },
                icon: const Icon(Icons.add_photo_alternate_outlined),
                label: Text('Add screenshot (${imgs.length} attached)'),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () {
                  if (nameCtrl.text.trim().isEmpty) return;
                  final feats = featCtrl.text.split('\n').map((e) => e.trim()).where((e) => e.isNotEmpty).toList();
                  if (existing == null) {
                    store.saveProduct(
                      SoftwareProduct(
                        id: store.uid('prd'),
                        name: nameCtrl.text.trim(),
                        category: cat,
                        price: double.tryParse(priceCtrl.text) ?? 0,
                        tagline: tagCtrl.text.trim(),
                        description: descCtrl.text.trim(),
                        features: feats,
                        images: imgs,
                        videoUrl: vidCtrl.text.trim(),
                      ),
                      isNew: true,
                    );
                  } else {
                    existing.name = nameCtrl.text.trim();
                    existing.category = cat;
                    existing.price = double.tryParse(priceCtrl.text) ?? 0;
                    existing.tagline = tagCtrl.text.trim();
                    existing.description = descCtrl.text.trim();
                    existing.features = feats;
                    existing.images = imgs;
                    existing.videoUrl = vidCtrl.text.trim();
                    store.saveProduct(existing);
                  }
                  Navigator.pop(ctx);
                },
                child: const Text('Save product'),
              ),
              if (existing != null) ...[
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () {
                    store.deleteProduct(existing.id);
                    Navigator.pop(ctx);
                  },
                  child: Text('Delete product', style: TextStyle(color: AppleColors.of(ctx).red)),
                ),
              ],
            ],
          ),
        ),
      ),
    ),
  );
}
