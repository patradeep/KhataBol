import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function formatPdfRs(amount) {
  return `Rs. ${Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateDisplay(iso) {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getCustomerDisplayName(customer) {
  if (!customer) return 'Walk-in / Stock Entry';
  return customer.tag_or_location
    ? `${customer.name} (${customer.tag_or_location})`
    : customer.name;
}

export function generateInvoicePdf(order, customerOverride = null) {
  const customer = customerOverride ?? order.customer ?? null;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('KhataBol Digital Bill', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Voice-First Inventory & Udhaar Ledger', 14, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(order.invoice_number, pageWidth - 14, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Date: ${formatDateDisplay(order.created_at)}`, pageWidth - 14, 22, {
    align: 'right',
  });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Billed To:', 14, 43);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(getCustomerDisplayName(customer), 14, 49);

  if (customer) {
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    const metaParts = [`Code: ${customer.customer_code}`];
    if (customer.phone_number) metaParts.push(`Phone: +${customer.phone_number}`);
    doc.text(metaParts.join('  |  '), 14, 55);
  }

  const statusLabel =
    order.type === 'SALE_CREDIT'
      ? 'CREDIT (UDHAAR)'
      : order.type === 'SALE_PARTIAL'
        ? 'PARTIAL PAYMENT'
        : order.type === 'ADVANCE_DEPOSIT'
          ? 'ADVANCE DEPOSIT'
          : order.type === 'CREDIT_SETTLEMENT'
            ? 'UDHAAR PAYMENT'
            : order.type === 'RESTOCK'
              ? 'STOCK IN'
              : 'PAID IN FULL';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 118, 110);
  doc.text(`Type: ${statusLabel}`, pageWidth - 14, 43, { align: 'right' });

  if (order.due_date) {
    doc.setTextColor(180, 83, 9);
    doc.text(`Due Date: ${formatDateDisplay(order.due_date)}`, pageWidth - 14, 49, {
      align: 'right',
    });
  }

  const items = order.items ?? [];
  const tableRows =
    items.length > 0
      ? items.map((item, idx) => [
          String(idx + 1),
          item.product_name_snapshot,
          String(item.quantity),
          formatPdfRs(item.line_total),
        ])
      : [
          [
            '1',
            order.type === 'ADVANCE_DEPOSIT'
              ? 'Customer Advance Deposit'
              : order.type === 'CREDIT_SETTLEMENT'
                ? 'Udhaar Balance Payment'
                : 'Ledger Entry',
            '1',
            formatPdfRs(order.subtotal_amount),
          ],
        ];

  autoTable(doc, {
    startY: 63,
    head: [['#', 'Item / Description', 'Qty', 'Amount']],
    body: tableRows,
    theme: 'striped',
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 10,
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 3.5,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      2: { cellWidth: 24, halign: 'right' },
      3: { cellWidth: 42, halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY = doc.lastAutoTable?.finalY ?? 110;
  const discount = Number(order.discount_amount ?? 0);
  const netTotal = Math.max(0, Number(order.subtotal_amount) - discount);
  const hasDiscount = discount > 0;
  const boxHeight = hasDiscount ? 56 : 42;
  const summaryStartY = Math.min(finalY + 8, 212);

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, summaryStartY, pageWidth - 28, boxHeight, 2, 2, 'FD');

  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  let rowY = summaryStartY + 9;
  doc.text('Bill Subtotal:', 20, rowY);
  doc.text(formatPdfRs(order.subtotal_amount), pageWidth - 20, rowY, { align: 'right' });

  if (hasDiscount) {
    rowY += 7;
    doc.setTextColor(5, 150, 105);
    doc.text('Shop Discount:', 20, rowY);
    doc.text(`- ${formatPdfRs(discount)}`, pageWidth - 20, rowY, { align: 'right' });
    rowY += 7;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Final Total:', 20, rowY);
    doc.text(formatPdfRs(netTotal), pageWidth - 20, rowY, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
  }

  rowY += 7;
  doc.text('Advance Auto-Applied:', 20, rowY);
  doc.text(formatPdfRs(order.advance_used), pageWidth - 20, rowY, { align: 'right' });

  rowY += 7;
  doc.text('Paid Now:', 20, rowY);
  doc.text(formatPdfRs(order.amount_paid_now), pageWidth - 20, rowY, { align: 'right' });

  rowY += 8;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(
    order.credit_added > 0 ? 185 : 15,
    order.credit_added > 0 ? 28 : 118,
    order.credit_added > 0 ? 28 : 110
  );
  doc.text('Udhaar Added (This Bill):', 20, rowY);
  doc.text(formatPdfRs(order.credit_added), pageWidth - 20, rowY, { align: 'right' });

  if (customer) {
    rowY += 7;
    const netText =
      customer.signed_balance < 0
        ? `Total Pending Udhaar: ${formatPdfRs(Math.abs(customer.signed_balance))}`
        : customer.signed_balance > 0
          ? `Available Advance Balance: ${formatPdfRs(customer.signed_balance)}`
          : 'Account Settled (Rs. 0.00)';
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.text(netText, 20, rowY);
  }

  const footerY = Math.min(summaryStartY + boxHeight + 10, 275);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const noteLines = doc.splitTextToSize(
    `Voice Entry: "${order.raw_voice_transcript}"`,
    pageWidth - 28
  );
  doc.text(noteLines.slice(0, 2), 14, footerY);
  doc.text('Generated by KhataBol PWA — Thank you for your business!', 14, 286);

  doc.save(`${order.invoice_number}.pdf`);
}

export function buildWhatsAppShareUrl(order, customerOverride = null) {
  const customer = customerOverride ?? order.customer ?? null;
  const rawPhone = customer?.phone_number?.trim();
  if (!rawPhone) return null;

  const digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return null;
  const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;

  const items = order.items ?? [];
  const itemLines =
    items.length > 0
      ? items
          .map(
            (i) =>
              `• ${i.product_name_snapshot} x ${i.quantity} = ₹${Number(i.line_total).toLocaleString('en-IN')}`
          )
          .join('\n')
      : `• ${order.type.replace('_', ' ')}: ₹${Number(order.subtotal_amount).toLocaleString('en-IN')}`;

  const balanceLine =
    customer && customer.signed_balance < 0
      ? `Total Pending Udhaar: ₹${Math.abs(customer.signed_balance).toLocaleString('en-IN')}`
      : customer && customer.signed_balance > 0
        ? `Remaining Advance: ₹${customer.signed_balance.toLocaleString('en-IN')}`
        : 'Account Settled: ₹0';

  const lines = [
    `*KhataBol Bill — ${order.invoice_number}*`,
    `Customer: ${getCustomerDisplayName(customer)}`,
    `Date: ${formatDateDisplay(order.created_at)}`,
    '',
    itemLines,
    '',
    `Subtotal: ₹${Number(order.subtotal_amount).toLocaleString('en-IN')}`,
    Number(order.discount_amount ?? 0) > 0
      ? `Discount: -₹${Number(order.discount_amount).toLocaleString('en-IN')}`
      : null,
    Number(order.discount_amount ?? 0) > 0
      ? `Final Total: ₹${Math.max(0, Number(order.subtotal_amount) - Number(order.discount_amount)).toLocaleString('en-IN')}`
      : null,
    order.advance_used > 0
      ? `Advance Used: ₹${Number(order.advance_used).toLocaleString('en-IN')}`
      : null,
    order.amount_paid_now > 0
      ? `Paid Now: ₹${Number(order.amount_paid_now).toLocaleString('en-IN')}`
      : null,
    order.credit_added > 0
      ? `Udhaar Added: ₹${Number(order.credit_added).toLocaleString('en-IN')}${order.due_date ? ` (Due: ${formatDateDisplay(order.due_date)})` : ''}`
      : null,
    balanceLine,
    '',
    'Thank you!',
  ].filter((line) => line !== null);

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function buildCustomerLedgerDoc(customer, orders) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('KhataBol — Customer Statement', 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Generated: ${formatDateDisplay(new Date().toISOString())}`, 14, 22);
  doc.text(`Code: ${customer.customer_code}`, pageWidth - 14, 14, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(getCustomerDisplayName(customer), 14, 40);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    customer.phone_number ? `Phone: +${customer.phone_number}` : 'Phone: Not saved',
    14,
    46
  );

  const netLabel =
    customer.signed_balance < 0
      ? `Net Pending Udhaar: ${formatPdfRs(Math.abs(customer.signed_balance))}`
      : customer.signed_balance > 0
        ? `Available Advance: ${formatPdfRs(customer.signed_balance)}`
        : 'Account Settled: Rs. 0.00';
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(
    customer.signed_balance < 0 ? 185 : 15,
    customer.signed_balance < 0 ? 28 : 118,
    customer.signed_balance < 0 ? 28 : 110
  );
  doc.text(netLabel, pageWidth - 14, 40, { align: 'right' });

  if (customer.next_due_date) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(180, 83, 9);
    doc.text(
      `Next Due: ${formatDateDisplay(customer.next_due_date)} (${customer.pending_dates_count} pending)`,
      pageWidth - 14,
      46,
      { align: 'right' }
    );
  }

  const rows = orders.map((o) => {
    const items = o.items ?? [];
    const itemDesc =
      items.length > 0
        ? items.map((i) => `${i.product_name_snapshot} x${i.quantity}`).join(', ')
        : o.type === 'ADVANCE_DEPOSIT'
          ? 'Advance Deposit'
          : o.type === 'CREDIT_SETTLEMENT'
            ? 'Udhaar Payment'
            : o.type;
    const netBill = Math.max(
      0,
      Number(o.subtotal_amount) - Number(o.discount_amount ?? 0)
    );
    const paidOrAdv = Number(o.amount_paid_now) + Number(o.advance_used);
    return [
      formatDateDisplay(o.created_at),
      o.invoice_number,
      itemDesc,
      formatPdfRs(netBill),
      formatPdfRs(paidOrAdv),
      o.credit_added > 0 ? formatPdfRs(o.credit_added) : '-',
      o.due_date ? formatDateDisplay(o.due_date) : '-',
    ];
  });

  autoTable(doc, {
    startY: 54,
    head: [['Date', 'Invoice #', 'Items / Particulars', 'Final Bill', 'Paid/Adv', 'Udhaar', 'Due Date']],
    body:
      rows.length > 0
        ? rows
        : [['-', '-', 'No transactions recorded yet', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 27 },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 24, halign: 'right' },
      5: { cellWidth: 24, halign: 'right' },
      6: { cellWidth: 22 },
    },
    margin: { left: 10, right: 10 },
  });

  return doc;
}

export function downloadCustomerLedgerPdf(customer, orders) {
  const doc = buildCustomerLedgerDoc(customer, orders);
  doc.save(`KhataStatement-${customer.customer_code}.pdf`);
}

export function printCustomerLedgerPdf(customer, orders) {
  const doc = buildCustomerLedgerDoc(customer, orders);
  doc.autoPrint();
  const blobUrl = doc.output('bloburl');
  const win = window.open(String(blobUrl), '_blank');
  if (!win) {
    doc.save(`KhataStatement-${customer.customer_code}.pdf`);
  }
}

export function buildCustomerStatementWhatsAppUrl(customer, orders) {
  const rawPhone = customer.phone_number?.trim();
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return null;
  const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;

  const txnLines =
    orders.length > 0
      ? orders.slice(0, 20).map((o) => {
          const netBill = Math.max(
            0,
            Number(o.subtotal_amount) - Number(o.discount_amount ?? 0)
          );
          const itemsText =
            (o.items ?? []).length > 0
              ? (o.items ?? [])
                  .map((i) => `${i.product_name_snapshot} x${i.quantity}`)
                  .join(', ')
              : o.type.replace('_', ' ');
          const dueText = o.due_date ? ` | Due: ${formatDateDisplay(o.due_date)}` : '';
          const statusText =
            o.credit_added > 0
              ? o.is_cleared
                ? ' [Cleared]'
                : ` [Udhaar ₹${Number(o.credit_added).toLocaleString('en-IN')}]`
              : ' [Paid]';
          return `• ${formatDateDisplay(o.created_at)} (${o.invoice_number}): ${itemsText} — ₹${netBill.toLocaleString('en-IN')}${dueText}${statusText}`;
        })
      : ['• No transactions recorded yet.'];

  const balanceLine =
    customer.signed_balance < 0
      ? `Total Pending Udhaar: ₹${Math.abs(customer.signed_balance).toLocaleString('en-IN')}`
      : customer.signed_balance > 0
        ? `Available Advance: ₹${customer.signed_balance.toLocaleString('en-IN')}`
        : 'Account Settled: ₹0';

  const message = [
    `*KhataBol Statement — ${getCustomerDisplayName(customer)} (${customer.customer_code})*`,
    '',
    ...txnLines,
    '',
    `*${balanceLine}*`,
    customer.next_due_date
      ? `Next Due Date: ${formatDateDisplay(customer.next_due_date)}`
      : null,
    '',
    'Thank you!',
  ]
    .filter((line) => line !== null)
    .join('\n');

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
