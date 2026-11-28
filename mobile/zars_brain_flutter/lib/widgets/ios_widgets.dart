import 'dart:math' as math;
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../theme/apple_theme.dart';

class AppleCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;

  const AppleCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    final body = Container(
      decoration: BoxDecoration(
        color: c.cell,
        borderRadius: BorderRadius.circular(16),
      ),
      padding: padding,
      child: child,
    );
    if (onTap == null) return body;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: body,
      ),
    );
  }
}

class KpiTile extends StatelessWidget {
  final String label;
  final String value;
  final String detail;
  final Color dotColor;
  final VoidCallback? onTap;
  final Color? detailColor;

  const KpiTile({
    super.key,
    required this.label,
    required this.value,
    required this.detail,
    required this.dotColor,
    this.onTap,
    this.detailColor,
  });

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    return AppleCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(width: 8, height: 8, decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle)),
              const SizedBox(width: 6),
              Expanded(
                child: Text(label, style: TextStyle(color: c.sub, fontSize: 13, fontWeight: FontWeight.w500), overflow: TextOverflow.ellipsis),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            value,
            style: TextStyle(color: c.ink, fontSize: 22, fontWeight: FontWeight.w700, letterSpacing: -0.5),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 4),
          Text(
            detail,
            style: TextStyle(color: detailColor ?? c.sub, fontSize: 12),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  const SectionHeader(this.title, {super.key, this.actionLabel, this.onAction});

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 18, 4, 8),
      child: Row(
        children: [
          Text(
            title.toUpperCase(),
            style: TextStyle(color: c.sub, fontSize: 12, fontWeight: FontWeight.w600, letterSpacing: 0.4),
          ),
          const Spacer(),
          if (actionLabel != null && onAction != null)
            GestureDetector(
              onTap: onAction,
              child: Text(actionLabel!, style: TextStyle(color: c.tint, fontSize: 14, fontWeight: FontWeight.w600)),
            ),
        ],
      ),
    );
  }
}

class GroupedBox extends StatelessWidget {
  final List<Widget> children;
  const GroupedBox({super.key, required this.children});

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    if (children.isEmpty) return const SizedBox.shrink();
    return Container(
      decoration: BoxDecoration(color: c.cell, borderRadius: BorderRadius.circular(16)),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          for (int i = 0; i < children.length; i++) ...[
            children[i],
            if (i < children.length - 1) Divider(height: 0.5, thickness: 0.5, indent: 16, color: c.sep),
          ],
        ],
      ),
    );
  }
}

class StatusChip extends StatelessWidget {
  final String text;
  final Color color;
  const StatusChip(this.text, this.color, {super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(980),
      ),
      child: Text(
        text,
        style: TextStyle(color: color, fontSize: 11.5, fontWeight: FontWeight.w600),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
    );
  }
}

class AvatarBadge extends StatelessWidget {
  final String name;
  final String hexColor;
  final double size;
  const AvatarBadge({super.key, required this.name, required this.hexColor, this.size = 28});

  String get _initials {
    final parts = name.trim().split(RegExp(r'\s+')).where((e) => e.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, math.min(2, parts.first.length)).toUpperCase();
    return '${parts.first[0]}${parts[1][0]}'.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: parseHexColor(hexColor), shape: BoxShape.circle),
      child: Text(
        _initials,
        style: TextStyle(color: Colors.white, fontSize: size * 0.38, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class AppleProgressBar extends StatelessWidget {
  final double pct;
  final Color color;
  final double height;
  const AppleProgressBar({super.key, required this.pct, required this.color, this.height = 6});

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    return ClipRRect(
      borderRadius: BorderRadius.circular(99),
      child: LinearProgressIndicator(
        value: (pct / 100).clamp(0.0, 1.0),
        minHeight: height,
        backgroundColor: c.cell2,
        valueColor: AlwaysStoppedAnimation(color),
      ),
    );
  }
}

class AppleSegment extends StatelessWidget {
  final List<(String key, String label)> items;
  final String selected;
  final ValueChanged<String> onChanged;

  const AppleSegment({super.key, required this.items, required this.selected, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: CupertinoSlidingSegmentedControl<String>(
        groupValue: selected,
        children: {
          for (final item in items)
            item.$1: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
              child: Text(item.$2, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500), overflow: TextOverflow.ellipsis),
            ),
        },
        onValueChanged: (v) {
          if (v != null) onChanged(v);
        },
      ),
    );
  }
}

class ActivityRings extends StatelessWidget {
  final List<(double pct, Color color)> rings;
  final double size;
  final double strokeWidth;
  final Widget? center;

  const ActivityRings({
    super.key,
    required this.rings,
    this.size = 110,
    this.strokeWidth = 11,
    this.center,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          CustomPaint(
            size: Size(size, size),
            painter: _RingsPainter(rings, strokeWidth),
          ),
          if (center != null) center!,
        ],
      ),
    );
  }
}

class _RingsPainter extends CustomPainter {
  final List<(double pct, Color color)> rings;
  final double sw;
  _RingsPainter(this.rings, this.sw);

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    for (int i = 0; i < rings.length; i++) {
      final (pct, col) = rings[i];
      final radius = (size.width / 2) - sw / 2 - i * (sw + 3);
      if (radius <= 4) continue;
      final trackPaint = Paint()
        ..color = col.withValues(alpha: 0.16)
        ..style = PaintingStyle.stroke
        ..strokeWidth = sw;
      canvas.drawCircle(center, radius, trackPaint);

      final sweep = 2 * math.pi * (pct.clamp(0, 100) / 100);
      if (sweep > 0.01) {
        final fgPaint = Paint()
          ..color = col
          ..style = PaintingStyle.stroke
          ..strokeWidth = sw
          ..strokeCap = StrokeCap.round;
        canvas.drawArc(
          Rect.fromCircle(center: center, radius: radius),
          -math.pi / 2,
          sweep,
          false,
          fgPaint,
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _RingsPainter oldDelegate) => true;
}

class BarChartWidget extends StatelessWidget {
  final List<String> labels;
  final List<(Color color, List<double> values)> series;
  final double height;

  const BarChartWidget({
    super.key,
    required this.labels,
    required this.series,
    this.height = 140,
  });

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    double maxVal = 1;
    for (final s in series) {
      for (final v in s.$2) {
        if (v > maxVal) maxVal = v;
      }
    }
    return SizedBox(
      height: height,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          for (int i = 0; i < labels.length; i++)
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Expanded(
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        for (final s in series)
                          Container(
                            width: series.length == 1 ? 16 : 10,
                            margin: const EdgeInsets.symmetric(horizontal: 2),
                            height: math.max(3, (height - 26) * ((i < s.$2.length ? s.$2[i] : 0) / maxVal)),
                            decoration: BoxDecoration(
                              color: s.$1,
                              borderRadius: BorderRadius.circular(4),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(labels[i], style: TextStyle(color: c.sub, fontSize: 11)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class DonutChartWidget extends StatelessWidget {
  final List<(String label, double value, Color color)> parts;
  final String centerText;
  final String centerSub;
  final double size;

  const DonutChartWidget({
    super.key,
    required this.parts,
    required this.centerText,
    required this.centerSub,
    this.size = 112,
  });

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          CustomPaint(size: Size(size, size), painter: _DonutPainter(parts, c.cell2)),
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(centerText, style: TextStyle(color: c.ink, fontSize: 13, fontWeight: FontWeight.w700)),
              Text(centerSub, style: TextStyle(color: c.sub, fontSize: 10)),
            ],
          ),
        ],
      ),
    );
  }
}

class _DonutPainter extends CustomPainter {
  final List<(String label, double value, Color color)> parts;
  final Color track;
  _DonutPainter(this.parts, this.track);

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2 - 10;
    const sw = 13.0;
    canvas.drawCircle(center, radius, Paint()..color = track..style = PaintingStyle.stroke..strokeWidth = sw);
    final total = parts.fold<double>(0, (s, p) => s + p.$2);
    if (total <= 0) return;
    double start = -math.pi / 2;
    for (final p in parts) {
      if (p.$2 <= 0) continue;
      final sweep = 2 * math.pi * (p.$2 / total);
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        start,
        math.max(0.02, sweep - 0.03),
        false,
        Paint()..color = p.$3..style = PaintingStyle.stroke..strokeWidth = sw,
      );
      start += sweep;
    }
  }

  @override
  bool shouldRepaint(covariant _DonutPainter oldDelegate) => true;
}

class ThemePillSwitch extends StatelessWidget {
  final bool isDark;
  final VoidCallback onToggle;
  const ThemePillSwitch({super.key, required this.isDark, required this.onToggle});

  @override
  Widget build(BuildContext context) {
    final c = AppleColors.of(context);
    return GestureDetector(
      onTap: onToggle,
      child: Container(
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(color: c.cell2, borderRadius: BorderRadius.circular(980)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            _pill(Icons.wb_sunny_rounded, !isDark, c),
            _pill(Icons.nightlight_round, isDark, c),
          ],
        ),
      ),
    );
  }

  Widget _pill(IconData icon, bool active, AppleColors c) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
      decoration: BoxDecoration(
        color: active ? c.cell : Colors.transparent,
        borderRadius: BorderRadius.circular(980),
      ),
      child: Icon(icon, size: 14, color: active ? c.ink : c.sub),
    );
  }
}
