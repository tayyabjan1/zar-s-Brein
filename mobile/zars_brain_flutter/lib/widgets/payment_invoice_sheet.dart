import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:url_launcher/url_launcher.dart';
import '../models/erp_models.dart';
import '../services/erp_store.dart';

const _pdfChannel = MethodChannel('zars.brain/notifications');

String buildFlutterInvoiceNumber(PaymentItem p) {
  final yr = (p.date.length >= 4 ? p.date.substring(0, 4) : DateTime.now().year.toString());
  final clean = p.id.replaceAll(RegExp(r'[^a-zA-Z0-9]'), '');
  final code = (clean.length > 5 ? clean.substring(clean.length - 5) : clean.padLeft(4, '0')).toUpperCase();
  return 'INV-$yr-$code';
}

Future<Uint8List?> _loadLogoBytes(ErpStore store) async {
  try {
    if (store.companyLogo.startsWith('data:image/') && store.companyLogo.contains(',')) {
      final b64 = store.companyLogo.split(',').last;
      return base64Decode(b64);
    }
  } catch (_) {}
  try {
    final bd = await rootBundle.load('assets/zarstech-logo.png');
    return bd.buffer.asUint8List();
  } catch (_) {
    return null;
  }
}

void showPaymentInvoiceSheet(BuildContext context, ErpStore store, LeadItem lead, PaymentItem payment) {
  final invNo = buildFlutterInvoiceNumber(payment);
  final isRec = payment.paymentType == 'Recurring';
  final companyName = store.companyName.isNotEmpty ? store.companyName : 'ZarsTech (Pvt) Ltd';

  final samePays = store.payments.where((p) {
    if (p.leadId != lead.id) return false;
    if (isRec) {
      if (p.paymentType != 'Recurring') return false;
      if (payment.billingMonth.isNotEmpty) {
        final bm = p.billingMonth.isNotEmpty ? p.billingMonth : (p.date.length >= 7 ? p.date.substring(0, 7) : '');
        return bm == payment.billingMonth;
      }
      return true;
    }
    return p.paymentType != 'Recurring';
  }).toList();

  final totalPaid = samePays.fold<double>(0, (s, p) => s + p.amount);
  final scopeValue = isRec ? (lead.recurringValue > 0 ? lead.recurringValue : payment.amount) : (lead.value > 0 ? lead.value : payment.amount);
  final remaining = (scopeValue - totalPaid) < 0 ? 0.0 : (scopeValue - totalPaid);
  final isFullyPaid = remaining == 0 && scopeValue > 0;
  final desc = isRec
      ? '${payment.billingCycle.isNotEmpty ? payment.billingCycle : lead.recurringCycle} Recurring Service${payment.billingMonth.isNotEmpty ? ' (${payment.billingMonth})' : ''} — ${lead.company}'
      : 'Installation & Implementation Payment — ${lead.company}';

  final waMessage = 'Assalam-o-Alaikum ${lead.contactName.isNotEmpty ? lead.contactName : lead.company},\n\n'
      '*Payment Received Confirmation Invoice*\n'
      'Invoice #: *$invNo*\n'
      'Client: ${lead.company}\n'
      'Amount Received: *${store.money(payment.amount)}*\n'
      'Payment Date: ${store.fmtDateYear(payment.date)}\n'
      'Method: ${payment.method}\n'
      'Total Paid to Date: ${store.money(totalPaid)}\n'
      'Remaining Balance: ${remaining == 0 ? '${store.money(0)} (Settled in Full)' : store.money(remaining)}\n\n'
      'Thank you for your payment!\n$companyName';

  Uint8List? inlineLogoBytes;
  if (store.companyLogo.startsWith('data:image/') && store.companyLogo.contains(',')) {
    try {
      inlineLogoBytes = base64Decode(store.companyLogo.split(',').last);
    } catch (_) {}
  }

  showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (ctx) {
      bool busyPdf = false;
      return StatefulBuilder(
        builder: (ctx, setS) {
          Future<void> downloadPdf() async {
            setS(() => busyPdf = true);
            try {
              final logoBytes = await _loadLogoBytes(store);
              final pdf = pw.Document();
              const violet = PdfColor.fromInt(0xFF5420A8);
              const ink = PdfColor.fromInt(0xFF141122);
              const muted = PdfColor.fromInt(0xFF646078);
              const green = PdfColor.fromInt(0xFF15803D);
              const greenBg = PdfColor.fromInt(0xFFE8F8EE);
              const softBg = PdfColor.fromInt(0xFFF8F6FD);
              const line = PdfColor.fromInt(0xFFE6E2F2);

              pdf.addPage(
                pw.Page(
                  pageFormat: PdfPageFormat.a4,
                  margin: const pw.EdgeInsets.all(28),
                  build: (pw.Context _) {
                    return pw.Column(
                      crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                      children: [
                        pw.Container(height: 6, color: violet),
                        pw.SizedBox(height: 16),
                        pw.Row(
                          crossAxisAlignment: pw.CrossAxisAlignment.start,
                          mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                          children: [
                            pw.Row(
                              crossAxisAlignment: pw.CrossAxisAlignment.start,
                              children: [
                                if (logoBytes != null) ...[
                                  pw.Image(pw.MemoryImage(logoBytes), height: 42, fit: pw.BoxFit.contain),
                                  pw.SizedBox(width: 12),
                                ],
                                pw.Column(
                                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                                  children: [
                                    pw.Text(companyName, style: pw.TextStyle(fontSize: 15, fontWeight: pw.FontWeight.bold, color: ink)),
                                    if (store.companyTagline.isNotEmpty)
                                      pw.Text(store.companyTagline, style: const pw.TextStyle(fontSize: 9, color: muted)),
                                    if (store.companyAddress.isNotEmpty)
                                      pw.Text(store.companyAddress, style: const pw.TextStyle(fontSize: 9, color: muted)),
                                    if (store.companyPhone.isNotEmpty || store.companyEmail.isNotEmpty)
                                      pw.Text(
                                        [store.companyPhone, store.companyEmail].where((e) => e.isNotEmpty).join(' | '),
                                        style: const pw.TextStyle(fontSize: 8.5, color: muted),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                            pw.Column(
                              crossAxisAlignment: pw.CrossAxisAlignment.end,
                              children: [
                                pw.Text('PAYMENT RECEIPT', style: pw.TextStyle(fontSize: 17, fontWeight: pw.FontWeight.bold, color: violet)),
                                pw.SizedBox(height: 3),
                                pw.Text('Invoice #: $invNo', style: const pw.TextStyle(fontSize: 9.5, color: ink)),
                                pw.Text('Date: ${store.fmtDateYear(payment.date)}', style: const pw.TextStyle(fontSize: 9.5, color: muted)),
                                pw.SizedBox(height: 6),
                                pw.Container(
                                  padding: const pw.EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: pw.BoxDecoration(
                                    color: greenBg,
                                    borderRadius: pw.BorderRadius.circular(10),
                                    border: pw.Border.all(color: green, width: 0.7),
                                  ),
                                  child: pw.Text(
                                    isFullyPaid ? 'PAID IN FULL' : 'PAYMENT RECEIVED',
                                    style: pw.TextStyle(fontSize: 8.5, fontWeight: pw.FontWeight.bold, color: green),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                        pw.SizedBox(height: 16),
                        pw.Divider(color: line, thickness: 0.8),
                        pw.SizedBox(height: 12),
                        pw.Container(
                          padding: const pw.EdgeInsets.all(12),
                          decoration: pw.BoxDecoration(
                            color: softBg,
                            borderRadius: pw.BorderRadius.circular(8),
                            border: pw.Border.all(color: line),
                          ),
                          child: pw.Row(
                            crossAxisAlignment: pw.CrossAxisAlignment.start,
                            children: [
                              pw.Expanded(
                                child: pw.Column(
                                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                                  children: [
                                    pw.Text('RECEIVED FROM / BILLED TO', style: pw.TextStyle(fontSize: 8, fontWeight: pw.FontWeight.bold, color: violet)),
                                    pw.SizedBox(height: 4),
                                    pw.Text(lead.company, style: pw.TextStyle(fontSize: 12, fontWeight: pw.FontWeight.bold, color: ink)),
                                    if (lead.contactName.isNotEmpty)
                                      pw.Text('Attn: ${lead.contactName}', style: const pw.TextStyle(fontSize: 9.5, color: muted)),
                                    if (lead.phone.isNotEmpty || lead.email.isNotEmpty)
                                      pw.Text(
                                        [lead.phone, lead.email].where((e) => e.isNotEmpty).join(' | '),
                                        style: const pw.TextStyle(fontSize: 9, color: muted),
                                      ),
                                  ],
                                ),
                              ),
                              pw.Expanded(
                                child: pw.Column(
                                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                                  children: [
                                    pw.Text('PAYMENT DETAILS', style: pw.TextStyle(fontSize: 8, fontWeight: pw.FontWeight.bold, color: violet)),
                                    pw.SizedBox(height: 4),
                                    pw.Text('Method: ${payment.method}', style: const pw.TextStyle(fontSize: 9.5, color: ink)),
                                    pw.Text(
                                      'Category: ${isRec ? 'Recurring (${payment.billingCycle.isNotEmpty ? payment.billingCycle : 'Monthly'})' : 'One-time Implementation'}',
                                      style: const pw.TextStyle(fontSize: 9.5, color: ink),
                                    ),
                                    if (payment.billingMonth.isNotEmpty)
                                      pw.Text('Billing Period: ${payment.billingMonth}', style: const pw.TextStyle(fontSize: 9.5, color: ink)),
                                    pw.Text('Status: Confirmed & Received', style: const pw.TextStyle(fontSize: 9.5, color: green)),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        pw.SizedBox(height: 18),
                        pw.Table(
                          border: pw.TableBorder.all(color: line, width: 0.6),
                          columnWidths: const {
                            0: pw.FlexColumnWidth(4),
                            1: pw.FlexColumnWidth(1.5),
                            2: pw.FlexColumnWidth(1.5),
                            3: pw.FlexColumnWidth(1.8),
                          },
                          children: [
                            pw.TableRow(
                              decoration: const pw.BoxDecoration(color: violet),
                              children: [
                                pw.Padding(padding: const pw.EdgeInsets.all(8), child: pw.Text('DESCRIPTION', style: pw.TextStyle(color: PdfColors.white, fontSize: 8.5, fontWeight: pw.FontWeight.bold))),
                                pw.Padding(padding: const pw.EdgeInsets.all(8), child: pw.Text('DATE', style: pw.TextStyle(color: PdfColors.white, fontSize: 8.5, fontWeight: pw.FontWeight.bold))),
                                pw.Padding(padding: const pw.EdgeInsets.all(8), child: pw.Text('METHOD', style: pw.TextStyle(color: PdfColors.white, fontSize: 8.5, fontWeight: pw.FontWeight.bold))),
                                pw.Padding(padding: const pw.EdgeInsets.all(8), child: pw.Text('AMOUNT', textAlign: pw.TextAlign.right, style: pw.TextStyle(color: PdfColors.white, fontSize: 8.5, fontWeight: pw.FontWeight.bold))),
                              ],
                            ),
                            pw.TableRow(
                              children: [
                                pw.Padding(
                                  padding: const pw.EdgeInsets.all(9),
                                  child: pw.Column(
                                    crossAxisAlignment: pw.CrossAxisAlignment.start,
                                    children: [
                                      pw.Text(desc, style: pw.TextStyle(fontSize: 9.5, fontWeight: pw.FontWeight.bold, color: ink)),
                                      pw.SizedBox(height: 2),
                                      pw.Text('Official payment received confirmation', style: const pw.TextStyle(fontSize: 8, color: muted)),
                                    ],
                                  ),
                                ),
                                pw.Padding(padding: const pw.EdgeInsets.all(9), child: pw.Text(store.fmtDateYear(payment.date), style: const pw.TextStyle(fontSize: 9, color: ink))),
                                pw.Padding(padding: const pw.EdgeInsets.all(9), child: pw.Text(payment.method, style: const pw.TextStyle(fontSize: 9, color: ink))),
                                pw.Padding(padding: const pw.EdgeInsets.all(9), child: pw.Text(store.money(payment.amount), textAlign: pw.TextAlign.right, style: pw.TextStyle(fontSize: 10, fontWeight: pw.FontWeight.bold, color: green))),
                              ],
                            ),
                          ],
                        ),
                        pw.SizedBox(height: 16),
                        pw.Align(
                          alignment: pw.Alignment.centerRight,
                          child: pw.Container(
                            width: 230,
                            child: pw.Column(
                              children: [
                                pw.Row(
                                  mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                                  children: [
                                    pw.Text(isRec ? 'Recurring Rate' : 'Contract Value', style: const pw.TextStyle(fontSize: 9.5, color: muted)),
                                    pw.Text(store.money(scopeValue), style: const pw.TextStyle(fontSize: 9.5, color: ink)),
                                  ],
                                ),
                                pw.SizedBox(height: 5),
                                pw.Row(
                                  mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                                  children: [
                                    pw.Text('Total Paid to Date', style: const pw.TextStyle(fontSize: 9.5, color: muted)),
                                    pw.Text(store.money(totalPaid), style: const pw.TextStyle(fontSize: 9.5, color: ink)),
                                  ],
                                ),
                                pw.SizedBox(height: 7),
                                pw.Container(
                                  padding: const pw.EdgeInsets.symmetric(horizontal: 8, vertical: 7),
                                  decoration: pw.BoxDecoration(color: greenBg, borderRadius: pw.BorderRadius.circular(6)),
                                  child: pw.Row(
                                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                                    children: [
                                      pw.Text('Amount Received', style: pw.TextStyle(fontSize: 10.5, fontWeight: pw.FontWeight.bold, color: green)),
                                      pw.Text(store.money(payment.amount), style: pw.TextStyle(fontSize: 10.5, fontWeight: pw.FontWeight.bold, color: green)),
                                    ],
                                  ),
                                ),
                                pw.SizedBox(height: 7),
                                pw.Row(
                                  mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                                  children: [
                                    pw.Text('Remaining Balance', style: pw.TextStyle(fontSize: 10, fontWeight: pw.FontWeight.bold, color: ink)),
                                    pw.Text(
                                      remaining == 0 ? '${store.money(0)} (Settled)' : store.money(remaining),
                                      style: pw.TextStyle(fontSize: 10, fontWeight: pw.FontWeight.bold, color: remaining == 0 ? green : const PdfColor.fromInt(0xFFB45309)),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),
                        pw.SizedBox(height: 22),
                        pw.Container(
                          padding: const pw.EdgeInsets.all(11),
                          decoration: pw.BoxDecoration(color: softBg, borderRadius: pw.BorderRadius.circular(8), border: pw.Border.all(color: line)),
                          child: pw.Column(
                            crossAxisAlignment: pw.CrossAxisAlignment.start,
                            children: [
                              pw.Text('PAYMENT CONFIRMATION', style: pw.TextStyle(fontSize: 8.5, fontWeight: pw.FontWeight.bold, color: violet)),
                              pw.SizedBox(height: 4),
                              pw.Text(
                                'We hereby confirm receipt of ${store.money(payment.amount)} from ${lead.company} via ${payment.method} on ${store.fmtDateYear(payment.date)}. Thank you for your prompt payment and continued trust in $companyName.',
                                style: const pw.TextStyle(fontSize: 9, color: ink),
                              ),
                            ],
                          ),
                        ),
                        if (store.bankDetails.isNotEmpty) ...[
                          pw.SizedBox(height: 12),
                          pw.Text('Bank Details: ${store.bankDetails}', style: const pw.TextStyle(fontSize: 8.5, color: muted)),
                        ],
                        pw.Spacer(),
                        pw.Divider(color: line, thickness: 0.6),
                        pw.SizedBox(height: 4),
                        pw.Text(
                          'This is a computer-generated payment confirmation invoice issued by $companyName.',
                          textAlign: pw.TextAlign.center,
                          style: const pw.TextStyle(fontSize: 8, color: muted),
                        ),
                      ],
                    );
                  },
                ),
              );

              final bytes = await pdf.save();
              final slug = lead.company.replaceAll(RegExp(r'[^a-zA-Z0-9]+'), '-').replaceAll(RegExp(r'^-|-$'), '');
              final fileName = '$invNo-${slug.isEmpty ? 'Receipt' : slug}.pdf';
              final savedPath = await _pdfChannel.invokeMethod<String>('saveAndOpenPdf', {
                'fileName': fileName,
                'bytes': bytes,
              });
              if (ctx.mounted) {
                ScaffoldMessenger.of(ctx).showSnackBar(
                  SnackBar(content: Text('PDF saved to ${savedPath ?? fileName}')),
                );
              }
            } catch (e) {
              if (ctx.mounted) {
                ScaffoldMessenger.of(ctx).showSnackBar(
                  SnackBar(content: Text('Could not save PDF: $e')),
                );
              }
            } finally {
              if (ctx.mounted) setS(() => busyPdf = false);
            }
          }

          Future<void> sendWhatsApp() async {
            final cleanPhone = lead.phone.replaceAll(RegExp(r'[^\d]'), '');
            if (cleanPhone.isNotEmpty) {
              final uri = Uri.parse('https://wa.me/$cleanPhone?text=${Uri.encodeComponent(waMessage)}');
              await launchUrl(uri, mode: LaunchMode.externalApplication);
            } else {
              await Clipboard.setData(ClipboardData(text: waMessage));
            }
            await store.addLeadNote(lead, 'Payment confirmation invoice ($invNo) sent for ${store.money(payment.amount)}');
            if (ctx.mounted) {
              ScaffoldMessenger.of(ctx).showSnackBar(
                SnackBar(content: Text(cleanPhone.isNotEmpty ? 'Invoice $invNo opened in WhatsApp' : 'Invoice $invNo copied to clipboard')),
              );
            }
          }

          return SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const Text('Payment Confirmation Invoice', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                      const Spacer(),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                        decoration: BoxDecoration(color: const Color(0xFFE8F8EE), borderRadius: BorderRadius.circular(99)),
                        child: Text(invNo, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF15803D))),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Container(
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFFE6E2F2)),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Container(height: 5, color: const Color(0xFF5420A8)),
                        Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(6),
                                    child: inlineLogoBytes != null
                                        ? Image.memory(inlineLogoBytes, height: 38, width: 38, fit: BoxFit.contain)
                                        : Image.asset('assets/zarstech-logo.png', height: 38, width: 38, fit: BoxFit.contain),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(companyName, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF141122))),
                                        if (store.companyAddress.isNotEmpty)
                                          Text(store.companyAddress, style: const TextStyle(fontSize: 11, color: Color(0xFF646078))),
                                      ],
                                    ),
                                  ),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      const Text('RECEIPT', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: Color(0xFF5420A8))),
                                      Text(store.fmtDateYear(payment.date), style: const TextStyle(fontSize: 11, color: Color(0xFF646078))),
                                      const SizedBox(height: 4),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(color: const Color(0xFFE8F8EE), borderRadius: BorderRadius.circular(99)),
                                        child: Text(
                                          isFullyPaid ? '✓ PAID IN FULL' : '✓ PAID',
                                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFF15803D)),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              const Divider(height: 22, color: Color(0xFFECE8F6)),
                              Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(color: const Color(0xFFF8F6FD), borderRadius: BorderRadius.circular(10)),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text('RECEIVED FROM', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFF5420A8))),
                                    const SizedBox(height: 3),
                                    Text(lead.company, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF141122))),
                                    if (lead.contactName.isNotEmpty || lead.phone.isNotEmpty)
                                      Text(
                                        [lead.contactName, lead.phone].where((e) => e.isNotEmpty).join(' · '),
                                        style: const TextStyle(fontSize: 11.5, color: Color(0xFF5A566C)),
                                      ),
                                    const SizedBox(height: 4),
                                    Text('Method: ${payment.method} · ${isRec ? 'Recurring' : 'One-time'}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF373448))),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 12),
                              Text(desc, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF141122))),
                              const SizedBox(height: 10),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(isRec ? 'Recurring Rate' : 'Contract Value', style: const TextStyle(fontSize: 12, color: Color(0xFF646078))),
                                  Text(store.money(scopeValue), style: const TextStyle(fontSize: 12, color: Color(0xFF141122))),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  const Text('Total Paid to Date', style: TextStyle(fontSize: 12, color: Color(0xFF646078))),
                                  Text(store.money(totalPaid), style: const TextStyle(fontSize: 12, color: Color(0xFF141122))),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                decoration: BoxDecoration(color: const Color(0xFFE8F8EE), borderRadius: BorderRadius.circular(8)),
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    const Text('Amount Received', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF15803D))),
                                    Text(store.money(payment.amount), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF15803D))),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 6),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  const Text('Remaining Balance', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: Color(0xFF141122))),
                                  Text(
                                    remaining == 0 ? '${store.money(0)} (Settled)' : store.money(remaining),
                                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: remaining == 0 ? const Color(0xFF15803D) : const Color(0xFFB45309)),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: FilledButton.icon(
                          style: FilledButton.styleFrom(backgroundColor: const Color(0xFF5420A8)),
                          onPressed: busyPdf ? null : downloadPdf,
                          icon: const Icon(Icons.picture_as_pdf_rounded, size: 18),
                          label: Text(busyPdf ? 'Saving...' : 'Download PDF'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: sendWhatsApp,
                          icon: const Icon(Icons.send_rounded, size: 17),
                          label: const Text('Send WhatsApp'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      );
    },
  );
}
