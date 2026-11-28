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

class ProductsScreen extends StatelessWidget {
  final ErpStore store;
  const ProductsScreen({super.key, required this.store});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final c = AppleColors.of(context);
        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: const Text('Software Products'),
            actions: [
              if (store.canEdit('products'))
                IconButton(
                  icon: Icon(Icons.add_circle_outline_rounded, color: c.tint),
                  onPressed: () => showProductSheet(context, store),
                ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: store.products.isEmpty
                ? [AppleCard(child: Center(child: Text('No software products yet. Tap + to add one.', style: TextStyle(color: c.sub))))]
                : store.products.map((p) {
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 14),
                      child: AppleCard(
                        padding: EdgeInsets.zero,
                        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProductDetailScreen(store: store, productId: p.id))),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            ClipRRect(
                              borderRadius: const BorderRadius.vertical(top: Radius.circular(16)),
                              child: SizedBox(
                                height: 150,
                                width: double.infinity,
                                child: _productImg(p.images.isNotEmpty ? p.images.first : ''),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(child: Text(p.name, style: TextStyle(color: c.ink, fontSize: 17, fontWeight: FontWeight.w700))),
                                      Text(p.price > 0 ? store.compactMoney(p.price) : 'Custom', style: TextStyle(color: c.tint, fontWeight: FontWeight.w700)),
                                    ],
                                  ),
                                  if (p.tagline.isNotEmpty) ...[
                                    const SizedBox(height: 4),
                                    Text(p.tagline, style: TextStyle(color: c.sub, fontSize: 13)),
                                  ],
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      StatusChip(p.category, parseHexColor(kProductColors[p.category] ?? '#0a84ff')),
                                      const Spacer(),
                                      Text('${p.features.length} features · ${p.images.length} photos', style: TextStyle(color: c.sub, fontSize: 12)),
                                    ],
                                  ),
                                ],
                              ),
                            ),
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

class ProductDetailScreen extends StatelessWidget {
  final ErpStore store;
  final String productId;
  const ProductDetailScreen({super.key, required this.store, required this.productId});

  String _shareText(SoftwareProduct p) {
    final lines = ['*${p.name}* — ${store.companyName}'];
    if (p.tagline.isNotEmpty) lines.add(p.tagline);
    if (p.price > 0) lines.add('\nStarting from: *${store.money(p.price)}*');
    if (p.description.isNotEmpty) lines.add('\n${p.description}');
    if (p.features.isNotEmpty) {
      lines.add('\n*Key Features:*');
      for (final f in p.features) {
        lines.add('• $f');
      }
    }
    if (p.videoUrl.isNotEmpty) lines.add('\n*Demo Video:* ${p.videoUrl}');
    return lines.join('\n');
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final idx = store.products.indexWhere((x) => x.id == productId);
        if (idx < 0) return Scaffold(appBar: AppBar(), body: const Center(child: Text('Product not found')));
        final p = store.products[idx];
        final c = AppleColors.of(context);
        return Scaffold(
          backgroundColor: c.bg,
          appBar: AppBar(
            title: Text(p.name),
            actions: [
              IconButton(
                icon: Icon(Icons.edit_outlined, color: c.tint),
                onPressed: () => showProductSheet(context, store, existing: p),
              ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
            children: [
              if (p.images.isNotEmpty)
                SizedBox(
                  height: 200,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: p.images.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 10),
                    itemBuilder: (_, i) => ClipRRect(
                      borderRadius: BorderRadius.circular(16),
                      child: SizedBox(width: MediaQuery.of(context).size.width * 0.82, child: _productImg(p.images[i])),
                    ),
                  ),
                ),
              const SizedBox(height: 14),
              Align(alignment: Alignment.centerLeft, child: StatusChip(p.category, parseHexColor(kProductColors[p.category] ?? '#0a84ff'))),
              const SizedBox(height: 6),
              Text(p.name, style: TextStyle(color: c.ink, fontSize: 24, fontWeight: FontWeight.w700)),
              if (p.tagline.isNotEmpty) Text(p.tagline, style: TextStyle(color: c.sub, fontSize: 14)),
              const SizedBox(height: 6),
              Text(p.price > 0 ? store.money(p.price) : 'Custom Pricing', style: TextStyle(color: c.ink, fontSize: 22, fontWeight: FontWeight.w700)),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(backgroundColor: const Color(0xFF25D366)),
                      onPressed: () async {
                        final u = Uri.parse('https://wa.me/?text=${Uri.encodeComponent(_shareText(p))}');
                        await launchUrl(u, mode: LaunchMode.externalApplication);
                      },
                      icon: const Icon(Icons.chat_rounded, size: 18),
                      label: const Text('WhatsApp'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: _shareText(p)));
                        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Copied ${p.name} details')));
                      },
                      icon: const Icon(Icons.copy_rounded, size: 18),
                      label: const Text('Copy'),
                    ),
                  ),
                ],
              ),
              if (p.videoUrl.isNotEmpty) ...[
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () async {
                    final u = Uri.tryParse(p.videoUrl);
                    if (u != null) await launchUrl(u, mode: LaunchMode.externalApplication);
                  },
                  icon: const Icon(Icons.play_circle_outline_rounded),
                  label: const Text('Watch demo video ↗'),
                ),
              ],
              if (p.description.isNotEmpty) ...[
                const SectionHeader('Overview'),
                AppleCard(child: Text(p.description, style: TextStyle(color: c.ink, fontSize: 14.5, height: 1.5))),
              ],
              if (p.features.isNotEmpty) ...[
                SectionHeader('Key features · ${p.features.length}'),
                GroupedBox(
                  children: p.features.map((f) => ListTile(
                        dense: true,
                        leading: Icon(Icons.check_circle_rounded, color: c.green, size: 18),
                        title: Text(f, style: const TextStyle(fontSize: 14.5)),
                      )).toList(),
                ),
              ],
            ],
          ),
        );
      },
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
