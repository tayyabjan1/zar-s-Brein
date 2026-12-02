import { useState } from 'react';
import { jsPDF } from 'jspdf';
import { api } from '../api';
import type { Lead, Payment, WorkspaceData } from '../types';
import { fmtDateYear, money } from '../utils';
import { Icon } from './Icons';

interface Props {
  data: WorkspaceData;
  lead: Lead;
  payment: Payment;
  onClose: () => void;
  onRefresh: (msg?: string) => Promise<void>;
}

export function buildInvoiceNumber(payment: Payment): string {
  const yr = (payment.date || new Date().toISOString().slice(0, 10)).slice(0, 4);
  const code = (payment.id || '0000').replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase();
  return `INV-${yr}-${code}`;
}

async function loadImageAsPngDataUrl(src: string): Promise<{ dataUrl: string; w: number; h: number } | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxW = 360;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ dataUrl: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function PaymentInvoiceModal({ data, lead, payment, onClose, onRefresh }: Props) {
  const [downloading, setDownloading] = useState(false);
  const [sending, setSending] = useState(false);

  const cur = data.settings.currencySymbol || 'Rs';
  const invNo = buildInvoiceNumber(payment);
  const isRecurring = payment.paymentType === 'Recurring';
  const companyName = data.settings.companyName || 'ZarsTech (Pvt) Ltd';
  const logoSrc = data.settings.companyLogo || '/zarstech-logo.png';

  const leadPayments = data.payments.filter((p) => p.leadId === lead.id);
  const sameTypePayments = leadPayments.filter((p) =>
    isRecurring ? p.paymentType === 'Recurring' : p.paymentType !== 'Recurring'
  );
  const totalPaidForScope = isRecurring && payment.billingMonth
    ? sameTypePayments
        .filter((p) => (p.billingMonth || p.date.slice(0, 7)) === payment.billingMonth)
        .reduce((s, p) => s + p.amount, 0)
    : sameTypePayments.reduce((s, p) => s + p.amount, 0);

  const scopeContractValue = isRecurring ? Number(lead.recurringValue || payment.amount) : Number(lead.value || payment.amount);
  const remainingBalance = Math.max(0, scopeContractValue - totalPaidForScope);
  const isFullyPaid = remainingBalance === 0 && scopeContractValue > 0;

  const itemDescription = isRecurring
    ? `${payment.billingCycle || lead.recurringCycle || 'Monthly'} Recurring Service${payment.billingMonth ? ` (${payment.billingMonth})` : ''} — ${lead.company}`
    : `Installation & Implementation Payment — ${lead.company}`;

  const safeFileSlug = (lead.company || 'client').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28);
  const pdfFileName = `${invNo}-${safeFileSlug || 'Receipt'}.pdf`;

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 16;
      const contentW = pageW - margin * 2;

      // Top violet executive accent bar
      doc.setFillColor(84, 32, 168); // #5420A8 ZarsTech Violet
      doc.rect(0, 0, pageW, 6, 'F');

      // Company Logo (top-left)
      let headerLeftX = margin;
      const logoImg = await loadImageAsPngDataUrl(logoSrc);
      if (logoImg) {
        const targetH = 15;
        const targetW = Math.min(44, (logoImg.w / Math.max(1, logoImg.h)) * targetH);
        doc.addImage(logoImg.dataUrl, 'PNG', margin, 14, targetW, targetH);
        headerLeftX = margin + targetW + 5;
      }

      // Company Identity
      doc.setTextColor(20, 17, 34);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(companyName, headerLeftX, 19);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 96, 120);
      let cy = 24;
      if (data.settings.companyTagline) {
        doc.text(data.settings.companyTagline, headerLeftX, cy);
        cy += 4.2;
      }
      if (data.settings.companyAddress) {
        doc.text(data.settings.companyAddress, headerLeftX, cy);
        cy += 4.2;
      }
      const contactLine = [data.settings.companyPhone, data.settings.companyEmail].filter(Boolean).join('  |  ');
      if (contactLine) {
        doc.text(contactLine, headerLeftX, cy);
        cy += 4.2;
      }
      const webTax = [
        data.settings.companyWebsite,
        data.settings.companyTaxId ? `Tax ID: ${data.settings.companyTaxId}` : '',
      ]
        .filter(Boolean)
        .join('  |  ');
      if (webTax) {
        doc.text(webTax, headerLeftX, cy);
        cy += 4.2;
      }

      // Right Header: Invoice Title + Paid Pill
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(17);
      doc.setTextColor(84, 32, 168);
      doc.text('PAYMENT RECEIPT', pageW - margin, 19, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(80, 76, 98);
      doc.text(`Invoice #: ${invNo}`, pageW - margin, 25, { align: 'right' });
      doc.text(`Date: ${fmtDateYear(payment.date)}`, pageW - margin, 29.8, { align: 'right' });

      // Status pill
      const pillText = isFullyPaid ? 'PAID IN FULL' : 'PAYMENT RECEIVED';
      doc.setFillColor(232, 248, 238);
      doc.setDrawColor(40, 167, 69);
      doc.roundedRect(pageW - margin - 40, 33, 40, 7.5, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(21, 128, 61);
      doc.text(pillText, pageW - margin - 20, 38, { align: 'center' });

      // Divider
      const divY = Math.max(cy + 4, 46);
      doc.setDrawColor(230, 226, 242);
      doc.setLineWidth(0.4);
      doc.line(margin, divY, pageW - margin, divY);

      // Two-column Info Box (Billed To + Payment Details)
      const boxY = divY + 6;
      doc.setFillColor(248, 246, 253);
      doc.setDrawColor(233, 228, 246);
      doc.roundedRect(margin, boxY, contentW, 34, 3, 3, 'FD');

      // Left: Billed To
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(84, 32, 168);
      doc.text('RECEIVED FROM / BILLED TO', margin + 5, boxY + 7);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(20, 17, 34);
      doc.text(lead.company || 'Client', margin + 5, boxY + 13.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(90, 86, 108);
      let leftY = boxY + 19;
      if (lead.contactName) {
        doc.text(`Attn: ${lead.contactName}`, margin + 5, leftY);
        leftY += 4.8;
      }
      const clientContact = [lead.phone, lead.email].filter(Boolean).join('  |  ');
      if (clientContact) {
        doc.text(clientContact, margin + 5, leftY);
      }

      // Right: Payment Metadata
      const rightColX = margin + contentW * 0.56;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(84, 32, 168);
      doc.text('PAYMENT DETAILS', rightColX, boxY + 7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(55, 52, 72);
      doc.text(`Method: ${payment.method || 'Bank transfer'}`, rightColX, boxY + 13.5);
      doc.text(
        `Category: ${isRecurring ? `Recurring (${payment.billingCycle || 'Monthly'})` : 'One-time Implementation'}`,
        rightColX,
        boxY + 19
      );
      doc.text(
        payment.billingMonth ? `Billing Period: ${payment.billingMonth}` : `Reference: ${payment.id.toUpperCase()}`,
        rightColX,
        boxY + 24.5
      );
      doc.text(`Status: Confirmed & Received`, rightColX, boxY + 30);

      // Itemized Table
      const tblY = boxY + 42;
      doc.setFillColor(84, 32, 168);
      doc.roundedRect(margin, tblY, contentW, 9, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text('DESCRIPTION', margin + 4, tblY + 6);
      doc.text('DATE', margin + contentW * 0.58, tblY + 6);
      doc.text('METHOD', margin + contentW * 0.72, tblY + 6);
      doc.text('AMOUNT', pageW - margin - 4, tblY + 6, { align: 'right' });

      // Row 1
      const rowY = tblY + 9;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(232, 228, 244);
      doc.rect(margin, rowY, contentW, 14, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(20, 17, 34);
      const descLines = doc.splitTextToSize(itemDescription, contentW * 0.52);
      doc.text(descLines[0] || itemDescription, margin + 4, rowY + 6.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(110, 106, 128);
      doc.text('Official payment received confirmation', margin + 4, rowY + 11.2);

      doc.setFontSize(9);
      doc.setTextColor(55, 52, 72);
      doc.text(fmtDateYear(payment.date), margin + contentW * 0.58, rowY + 8);
      doc.text(payment.method || 'Bank', margin + contentW * 0.72, rowY + 8);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(21, 128, 61);
      doc.text(money(payment.amount, cur), pageW - margin - 4, rowY + 8, { align: 'right' });

      // Totals Summary Block (Right aligned)
      const sumX = margin + contentW * 0.52;
      const sumW = contentW * 0.48;
      let sy = rowY + 22;

      const drawSummaryRow = (label: string, val: string, bold = false, accentColor?: [number, number, number]) => {
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.setFontSize(bold ? 10 : 9);
        doc.setTextColor(bold ? 20 : 95, bold ? 17 : 92, bold ? 34 : 114);
        doc.text(label, sumX + 3, sy);
        if (accentColor) doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
        else doc.setTextColor(20, 17, 34);
        doc.text(val, pageW - margin - 3, sy, { align: 'right' });
        sy += 6.5;
      };

      drawSummaryRow(isRecurring ? 'Recurring Rate' : 'Total Contract Value', money(scopeContractValue, cur));
      drawSummaryRow('Total Paid to Date', money(totalPaidForScope, cur));

      // Highlighted Amount Received Box
      doc.setFillColor(232, 248, 238);
      doc.setDrawColor(187, 247, 208);
      doc.roundedRect(sumX, sy - 4.5, sumW, 10, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(21, 128, 61);
      doc.text('Amount Received', sumX + 3, sy + 2);
      doc.text(money(payment.amount, cur), pageW - margin - 3, sy + 2, { align: 'right' });
      sy += 11;

      drawSummaryRow(
        'Remaining Balance',
        remainingBalance === 0 ? `${money(0, cur)} (Settled)` : money(remainingBalance, cur),
        true,
        remainingBalance === 0 ? [21, 128, 61] : [180, 83, 9]
      );

      // Confirmation Note Box
      const noteY = Math.max(sy + 10, rowY + 64);
      doc.setFillColor(248, 246, 253);
      doc.setDrawColor(230, 224, 248);
      doc.roundedRect(margin, noteY, contentW, 20, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(84, 32, 168);
      doc.text('PAYMENT CONFIRMATION', margin + 5, noteY + 6.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(75, 72, 94);
      const confirmTxt = `We hereby confirm receipt of ${money(payment.amount, cur)} from ${lead.company} via ${payment.method || 'Bank transfer'} on ${fmtDateYear(payment.date)}. Thank you for your prompt payment and continued trust in ${companyName}.`;
      doc.text(doc.splitTextToSize(confirmTxt, contentW - 10), margin + 5, noteY + 12);

      // Bank details if configured
      let footY = noteY + 28;
      if (data.settings.bankDetails) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(84, 32, 168);
        doc.text('BANK & PAYMENT INFORMATION', margin, footY);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 96, 120);
        const bankLines = doc.splitTextToSize(data.settings.bankDetails, contentW);
        doc.text(bankLines, margin, footY + 4.5);
        footY += 6 + bankLines.length * 4;
      }

      // Footer
      const bottomY = 278;
      doc.setDrawColor(230, 226, 242);
      doc.line(margin, bottomY - 5, pageW - margin, bottomY - 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(130, 126, 148);
      doc.text(
        `This is a computer-generated payment confirmation invoice issued by ${companyName}. No signature is required.`,
        pageW / 2,
        bottomY,
        { align: 'center' }
      );
      if (data.settings.companyWebsite) {
        doc.text(data.settings.companyWebsite, pageW / 2, bottomY + 4.2, { align: 'center' });
      }

      doc.save(pdfFileName);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=860,height=980');
    if (!win) {
      window.print();
      return;
    }
    const esc = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(invNo)} — Payment Confirmation Invoice</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #141122; margin: 0; background: #fff; }
  .bar { height: 6px; background: #5420A8; }
  .wrap { max-width: 760px; margin: 0 auto; padding: 28px 24px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 1px solid #e6e2f2; padding-bottom: 18px; }
  .brand { display: flex; align-items: flex-start; gap: 14px; }
  .brand img { height: 48px; max-width: 130px; object-fit: contain; }
  .title { text-align: right; }
  .title h1 { margin: 0; font-size: 22px; color: #5420A8; letter-spacing: -0.02em; }
  .badge { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 999px; background: #e8f8ee; color: #15803d; border: 1px solid #86efac; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 20px 0; padding: 16px; border-radius: 12px; background: #f8f6fd; border: 1px solid #e9e4f6; }
  .lbl { font-size: 10px; font-weight: 700; color: #5420A8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th { background: #5420A8; color: #fff; text-align: left; padding: 10px 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
  td { padding: 12px; border-bottom: 1px solid #ebe7f5; font-size: 13px; }
  .num { text-align: right; }
  .totals { margin-left: auto; width: 300px; margin-top: 18px; }
  .totals .row { display: flex; justify-content: space-between; padding: 6px 8px; font-size: 13px; }
  .totals .paid { background: #e8f8ee; border: 1px solid #bbf7d0; border-radius: 8px; color: #15803d; font-weight: 700; font-size: 15px; margin: 6px 0; padding: 9px 10px; }
  .note { margin-top: 24px; padding: 14px 16px; border-radius: 10px; background: #f8f6fd; border: 1px solid #e6e0f8; font-size: 12.5px; line-height: 1.55; color: #4b485e; }
  .foot { margin-top: 34px; padding-top: 12px; border-top: 1px solid #e6e2f2; text-align: center; font-size: 11px; color: #827e94; }
</style>
</head>
<body>
  <div class="bar"></div>
  <div class="wrap">
    <div class="head">
      <div class="brand">
        <img src="${esc(logoSrc)}" alt="${esc(companyName)}" />
        <div>
          <div style="font-size:17px;font-weight:700">${esc(companyName)}</div>
          ${data.settings.companyTagline ? `<div style="font-size:12px;color:#646078">${esc(data.settings.companyTagline)}</div>` : ''}
          ${data.settings.companyAddress ? `<div style="font-size:12px;color:#646078;margin-top:2px">${esc(data.settings.companyAddress)}</div>` : ''}
          <div style="font-size:11.5px;color:#646078;margin-top:2px">${esc([data.settings.companyPhone, data.settings.companyEmail].filter(Boolean).join(' · '))}</div>
        </div>
      </div>
      <div class="title">
        <h1>PAYMENT RECEIPT</h1>
        <div style="font-size:12.5px;color:#504c62;margin-top:4px">Invoice #: <b>${esc(invNo)}</b></div>
        <div style="font-size:12.5px;color:#504c62">Date: ${esc(fmtDateYear(payment.date))}</div>
        <div class="badge">${isFullyPaid ? '✓ PAID IN FULL' : '✓ PAYMENT RECEIVED'}</div>
      </div>
    </div>
    <div class="grid">
      <div>
        <div class="lbl">Received From / Billed To</div>
        <div style="font-size:15px;font-weight:700">${esc(lead.company)}</div>
        ${lead.contactName ? `<div style="font-size:12.5px;color:#5a566c;margin-top:3px">Attn: ${esc(lead.contactName)}</div>` : ''}
        <div style="font-size:12px;color:#5a566c;margin-top:2px">${esc([lead.phone, lead.email].filter(Boolean).join(' · '))}</div>
      </div>
      <div>
        <div class="lbl">Payment Details</div>
        <div style="font-size:12.5px;line-height:1.65;color:#373448">
          <div><b>Method:</b> ${esc(payment.method || 'Bank transfer')}</div>
          <div><b>Type:</b> ${esc(isRecurring ? `Recurring (${payment.billingCycle || 'Monthly'})` : 'One-time Implementation')}</div>
          ${payment.billingMonth ? `<div><b>Billing Period:</b> ${esc(payment.billingMonth)}</div>` : ''}
          <div><b>Status:</b> Confirmed & Received</div>
        </div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Date</th>
          <th>Method</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><b>${esc(itemDescription)}</b><div style="font-size:11.5px;color:#6e6a80">Official payment received confirmation</div></td>
          <td>${esc(fmtDateYear(payment.date))}</td>
          <td>${esc(payment.method || 'Bank transfer')}</td>
          <td class="num" style="font-weight:700;color:#15803d">${esc(money(payment.amount, cur))}</td>
        </tr>
      </tbody>
    </table>
    <div class="totals">
      <div class="row"><span style="color:#646078">${isRecurring ? 'Recurring Rate' : 'Total Contract Value'}</span><span>${esc(money(scopeContractValue, cur))}</span></div>
      <div class="row"><span style="color:#646078">Total Paid to Date</span><span>${esc(money(totalPaidForScope, cur))}</span></div>
      <div class="row paid"><span>Amount Received</span><span>${esc(money(payment.amount, cur))}</span></div>
      <div class="row" style="font-weight:700"><span>Remaining Balance</span><span style="color:${remainingBalance === 0 ? '#15803d' : '#b45309'}">${esc(remainingBalance === 0 ? `${money(0, cur)} (Settled)` : money(remainingBalance, cur))}</span></div>
    </div>
    <div class="note">
      <div class="lbl" style="margin-bottom:4px">Payment Confirmation</div>
      We hereby confirm receipt of <b>${esc(money(payment.amount, cur))}</b> from <b>${esc(lead.company)}</b> via ${esc(payment.method || 'Bank transfer')} on ${esc(fmtDateYear(payment.date))}. Thank you for your prompt payment and continued trust in ${esc(companyName)}.
    </div>
    ${data.settings.bankDetails ? `<div style="margin-top:16px;font-size:11.5px;color:#646078"><b style="color:#5420A8">Bank Details:</b> ${esc(data.settings.bankDetails)}</div>` : ''}
    <div class="foot">This is a computer-generated payment confirmation invoice issued by ${esc(companyName)}.</div>
  </div>
  <script>window.onload = () => { setTimeout(() => window.print(), 250); };</script>
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const confirmationText =
    `Assalam-o-Alaikum ${lead.contactName || lead.company},\n\n` +
    `*Payment Received Confirmation Invoice*\n` +
    `Invoice #: *${invNo}*\n` +
    `Client: ${lead.company}\n` +
    `Amount Received: *${money(payment.amount, cur)}*\n` +
    `Payment Date: ${fmtDateYear(payment.date)}\n` +
    `Payment Method: ${payment.method || 'Bank transfer'}\n` +
    `Category: ${isRecurring ? `Recurring (${payment.billingCycle || 'Monthly'}${payment.billingMonth ? ` · ${payment.billingMonth}` : ''})` : 'One-time Implementation'}\n` +
    `Total Paid to Date: ${money(totalPaidForScope, cur)}\n` +
    `Remaining Balance: ${remainingBalance === 0 ? `${money(0, cur)} (Settled in Full)` : money(remainingBalance, cur)}\n\n` +
    `Thank you for your payment!\n${companyName}`;

  const handleSendWhatsApp = async () => {
    setSending(true);
    try {
      const cleanPhone = (lead.phone || '').replace(/[^\d]/g, '');
      if (cleanPhone) {
        window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(confirmationText)}`, '_blank', 'noopener,noreferrer');
      } else {
        try {
          await navigator.clipboard.writeText(confirmationText);
        } catch {
          /* ignore */
        }
      }
      await api.addLeadNote(
        lead.id,
        `Payment confirmation invoice (${invNo}) sent for ${money(payment.amount, cur)} via ${cleanPhone ? 'WhatsApp' : 'clipboard'}`
      );
      await onRefresh(cleanPhone ? `Invoice ${invNo} sent via WhatsApp` : `Invoice ${invNo} copied to clipboard`);
    } finally {
      setSending(false);
    }
  };

  const handleSendEmail = async () => {
    setSending(true);
    try {
      const subject = `Payment Confirmation Invoice ${invNo} — ${companyName}`;
      window.open(
        `mailto:${encodeURIComponent(lead.email || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(confirmationText.replace(/\*/g, ''))}`,
        '_blank'
      );
      await api.addLeadNote(lead.id, `Payment confirmation invoice (${invNo}) emailed to ${lead.email || lead.company}`);
      await onRefresh(`Invoice ${invNo} opened in email`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="scrim open"
      style={{ zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="card rise"
        style={{
          width: '100%',
          maxWidth: 760,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 0,
          borderRadius: 18,
          boxShadow: '0 24px 64px rgba(15, 10, 35, 0.35)',
        }}
      >
        {/* Top Action Toolbar */}
        <div
          className="row"
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid var(--line)',
            position: 'sticky',
            top: 0,
            background: 'var(--card)',
            zIndex: 2,
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>Payment Confirmation Invoice</span>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 9px',
                borderRadius: 999,
                background: 'rgba(40, 167, 69, 0.14)',
                color: '#15803d',
              }}
            >
              {invNo}
            </span>
          </div>
          <span className="sp" />
          <button
            type="button"
            className="btn pri sm"
            disabled={downloading}
            onClick={handleDownloadPdf}
            style={{ background: '#5420A8', borderColor: '#5420A8' }}
          >
            ⬇ {downloading ? 'Generating PDF…' : 'Download PDF'}
          </button>
          <button type="button" className="btn sm" onClick={handlePrint}>
            <Icon name="print" size={14} />
            Print
          </button>
          <button type="button" className="btn sm" disabled={sending} onClick={handleSendWhatsApp}>
            💬 Send WhatsApp
          </button>
          {lead.email && (
            <button type="button" className="btn sm" disabled={sending} onClick={handleSendEmail}>
              ✉ Email
            </button>
          )}
          <button type="button" className="ib" onClick={onClose} aria-label="Close">
            <Icon name="x" size={14} />
          </button>
        </div>

        {/* Professional Invoice Paper Preview */}
        <div style={{ padding: 20, background: 'var(--bg-soft)' }}>
          <div
            style={{
              background: '#ffffff',
              color: '#141122',
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid #e6e2f2',
              boxShadow: '0 8px 28px rgba(84, 32, 168, 0.08)',
            }}
          >
            <div style={{ height: 6, background: 'linear-gradient(90deg, #5420A8, #8B35FF)' }} />
            <div style={{ padding: '24px 26px' }}>
              {/* Brand & Title */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', paddingBottom: 18, borderBottom: '1px solid #ece8f6' }}>
                <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                  <img
                    src={logoSrc}
                    alt={companyName}
                    style={{ height: 48, maxWidth: 130, objectFit: 'contain', borderRadius: 8 }}
                  />
                  <div>
                    <div style={{ fontSize: 17, fontWeight: 750, color: '#141122' }}>{companyName}</div>
                    {data.settings.companyTagline && (
                      <div style={{ fontSize: 12, color: '#646078' }}>{data.settings.companyTagline}</div>
                    )}
                    {data.settings.companyAddress && (
                      <div style={{ fontSize: 12, color: '#646078', marginTop: 2 }}>{data.settings.companyAddress}</div>
                    )}
                    {(data.settings.companyPhone || data.settings.companyEmail) && (
                      <div style={{ fontSize: 11.5, color: '#646078', marginTop: 2 }}>
                        {[data.settings.companyPhone, data.settings.companyEmail].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#5420A8', letterSpacing: '-0.02em' }}>
                    PAYMENT RECEIPT
                  </div>
                  <div style={{ fontSize: 12.5, color: '#504c62', marginTop: 4 }}>
                    Invoice #: <b>{invNo}</b>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#504c62' }}>Date: {fmtDateYear(payment.date)}</div>
                  <div
                    style={{
                      display: 'inline-block',
                      marginTop: 8,
                      padding: '4px 12px',
                      borderRadius: 999,
                      background: '#e8f8ee',
                      color: '#15803d',
                      border: '1px solid #86efac',
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                    }}
                  >
                    {isFullyPaid ? '✓ PAID IN FULL' : '✓ PAYMENT RECEIVED'}
                  </div>
                </div>
              </div>

              {/* Client & Payment Metadata */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 16,
                  margin: '18px 0',
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: '#f8f6fd',
                  border: '1px solid #e9e4f6',
                }}
              >
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#5420A8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>
                    Received From / Billed To
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{lead.company}</div>
                  {lead.contactName && <div style={{ fontSize: 12.5, color: '#5a566c', marginTop: 2 }}>Attn: {lead.contactName}</div>}
                  {(lead.phone || lead.email) && (
                    <div style={{ fontSize: 12, color: '#5a566c', marginTop: 2 }}>
                      {[lead.phone, lead.email].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#5420A8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>
                    Payment Details
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.65, color: '#373448' }}>
                    <div><b>Method:</b> {payment.method || 'Bank transfer'}</div>
                    <div>
                      <b>Category:</b> {isRecurring ? `Recurring (${payment.billingCycle || 'Monthly'})` : 'One-time Implementation'}
                    </div>
                    {payment.billingMonth && (
                      <div><b>Billing Period:</b> {payment.billingMonth}</div>
                    )}
                    <div><b>Status:</b> Confirmed & Received</div>
                  </div>
                </div>
              </div>

              {/* Table */}
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: '#5420A8', color: '#ffffff' }}>
                      <th style={{ textAlign: 'left', padding: '10px 12px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', borderRadius: '8px 0 0 8px' }}>
                        Description
                      </th>
                      <th style={{ textAlign: 'left', padding: '10px 12px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Date
                      </th>
                      <th style={{ textAlign: 'left', padding: '10px 12px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Method
                      </th>
                      <th style={{ textAlign: 'right', padding: '10px 12px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', borderRadius: '0 8px 8px 0' }}>
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #ebe7f5' }}>
                      <td style={{ padding: '12px' }}>
                        <div style={{ fontWeight: 650, fontSize: 13.5 }}>{itemDescription}</div>
                        <div style={{ fontSize: 11.5, color: '#6e6a80', marginTop: 2 }}>
                          Official payment received confirmation
                        </div>
                      </td>
                      <td style={{ padding: '12px', fontSize: 13, whiteSpace: 'nowrap' }}>{fmtDateYear(payment.date)}</td>
                      <td style={{ padding: '12px', fontSize: 13 }}>{payment.method || 'Bank transfer'}</td>
                      <td style={{ padding: '12px', fontSize: 14, fontWeight: 700, color: '#15803d', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {money(payment.amount, cur)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div style={{ marginLeft: 'auto', maxWidth: 300, marginTop: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', fontSize: 13, color: '#646078' }}>
                  <span>{isRecurring ? 'Recurring Rate' : 'Total Contract Value'}</span>
                  <span style={{ color: '#141122' }}>{money(scopeContractValue, cur)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', fontSize: 13, color: '#646078' }}>
                  <span>Total Paid to Date</span>
                  <span style={{ color: '#141122' }}>{money(totalPaidForScope, cur)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '9px 10px',
                    margin: '6px 0',
                    borderRadius: 9,
                    background: '#e8f8ee',
                    border: '1px solid #bbf7d0',
                    color: '#15803d',
                    fontWeight: 750,
                    fontSize: 15,
                  }}
                >
                  <span>Amount Received</span>
                  <span>{money(payment.amount, cur)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', fontSize: 13.5, fontWeight: 700 }}>
                  <span>Remaining Balance</span>
                  <span style={{ color: remainingBalance === 0 ? '#15803d' : '#b45309' }}>
                    {remainingBalance === 0 ? `${money(0, cur)} (Settled)` : money(remainingBalance, cur)}
                  </span>
                </div>
              </div>

              {/* Confirmation Box */}
              <div
                style={{
                  marginTop: 20,
                  padding: '13px 15px',
                  borderRadius: 10,
                  background: '#f8f6fd',
                  border: '1px solid #e6e0f8',
                  fontSize: 12.5,
                  lineHeight: 1.55,
                  color: '#4b485e',
                }}
              >
                <div style={{ fontSize: 10, fontWeight: 700, color: '#5420A8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                  Payment Confirmation
                </div>
                We hereby confirm receipt of <b>{money(payment.amount, cur)}</b> from <b>{lead.company}</b> via{' '}
                {payment.method || 'Bank transfer'} on {fmtDateYear(payment.date)}. Thank you for your prompt payment and
                continued trust in {companyName}.
              </div>

              {data.settings.bankDetails && (
                <div style={{ marginTop: 14, fontSize: 11.5, color: '#646078' }}>
                  <b style={{ color: '#5420A8' }}>Bank Details:</b> {data.settings.bankDetails}
                </div>
              )}

              <div style={{ marginTop: 24, paddingTop: 12, borderTop: '1px solid #ece8f6', textAlign: 'center', fontSize: 11, color: '#827e94' }}>
                This is a computer-generated payment confirmation invoice issued by {companyName}.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
