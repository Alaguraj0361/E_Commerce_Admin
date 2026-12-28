import { BillInvoice } from '../types';
import { formatCurrency, sanitizeFileName } from './utils';

const CANVAS_WIDTH = 576; // Exact 80mm thermal printer standard width at 203 DPI
const PAD_X = 28;
const CONTENT_WIDTH = CANVAS_WIDTH - PAD_X * 2;

const loadLogoImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const wrapText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      // Handle very long unbroken word
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
};

/**
 * Generates and downloads a crisp 80mm thermal-printer-sized PNG image (576px @ 203 DPI)
 * for any Product or Stitching POS invoice.
 */
export async function downloadThermalReceiptPng(invoice: BillInvoice): Promise<void> {
  const logoImg = await loadLogoImage('/images/nalmara-logo.jpg');

  // Measure pass using a scratch canvas so the final canvas height fits all items tightly
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = CANVAS_WIDTH;
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Canvas 2D context is not available');
  }

  const isUnpaid = invoice.paymentStatus === 'Pending';
  const isVoided = invoice.paymentStatus === 'Voided';
  const dateObj = new Date(invoice.createdAt);
  const dateStr = `${dateObj.toLocaleDateString('en-IN')} ${dateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  // Pre-wrap item names & notes to compute exact height
  mCtx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
  const preparedItems = (invoice.items || []).map((it) => {
    const nameLines = wrapText(mCtx, it.name, CONTENT_WIDTH);
    mCtx.font = '600 17px "Segoe UI", Arial, sans-serif';
    const variantLines = it.variantLabel ? wrapText(mCtx, it.variantLabel, CONTENT_WIDTH) : [];
    mCtx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
    return { item: it, nameLines, variantLines };
  });

  mCtx.font = '18px "Segoe UI", Arial, sans-serif';
  const noteLines = invoice.notes ? wrapText(mCtx, `Note: ${invoice.notes}`, CONTENT_WIDTH) : [];

  // Calculate exact height
  let totalHeight = 0;
  totalHeight += 28; // top padding
  totalHeight += logoImg ? 96 : 0; // logo
  totalHeight += 155; // Brand name, address, phone, receipt status badge
  totalHeight += 22; // dashed divider

  // Metadata rows
  const metaRows: Array<[string, string]> = [
    ['Invoice #', invoice.invoiceNumber],
    ['Date & Time', dateStr],
    ['Customer', invoice.customerName || 'Walk-in Customer'],
  ];
  if (invoice.customerPhone) metaRows.push(['Phone', invoice.customerPhone]);
  if (invoice.customerGstin) metaRows.push(['GSTIN', invoice.customerGstin]);
  metaRows.push(['Cashier', invoice.cashierName || 'Admin']);
  metaRows.push(['Payment', isUnpaid ? 'UNPAID' : invoice.paymentMethod]);

  totalHeight += metaRows.length * 32 + 18;
  totalHeight += 20; // dashed divider

  // Items header
  totalHeight += 34;
  for (const pi of preparedItems) {
    totalHeight += pi.nameLines.length * 26;
    totalHeight += pi.variantLines.length * 22;
    totalHeight += 28; // qty x rate + amount line
    totalHeight += 14; // spacing
  }
  totalHeight += 20; // dashed divider

  // Totals section
  totalHeight += 32; // Subtotal
  if (invoice.discountAmount > 0) totalHeight += 30;
  if (invoice.taxAmount > 0) totalHeight += 30;
  if ((invoice.advancePaid || 0) > 0) totalHeight += 30;
  totalHeight += 76; // Grand total dark box
  if (!isUnpaid && invoice.paymentMethod === 'Cash') {
    totalHeight += 64; // Cash Received + Change Returned
  }
  if (noteLines.length > 0) {
    totalHeight += 18 + noteLines.length * 24 + 12;
  }
  totalHeight += 24; // dashed divider
  totalHeight += 96; // Thank you footer + bottom padding

  // Render pass at 2x retina scale? Keep exact 576px width for 80mm thermal printers (sharp 1:1 203 DPI dots)
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = Math.ceil(totalHeight);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize receipt canvas');
  }

  // Pure white thermal paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top accent bar
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, canvas.width, 6);

  let y = 26;

  const drawDashedLine = () => {
    ctx.save();
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(PAD_X, y);
    ctx.lineTo(CANVAS_WIDTH - PAD_X, y);
    ctx.stroke();
    ctx.restore();
    y += 20;
  };

  // Logo (circular crop)
  if (logoImg) {
    const logoSize = 80;
    const cx = CANVAS_WIDTH / 2;
    const cy = y + logoSize / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, logoSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, cx - logoSize / 2, y, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, logoSize / 2, 0, Math.PI * 2);
    ctx.stroke();
    y += logoSize + 14;
  }

  // Brand Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('NALMARA FASHION', CANVAS_WIDTH / 2, y + 22);
  y += 34;

  ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#222222';
  ctx.fillText('Q4R8+3FC, 3rd Mile, Near Bus Stop, Thoothukudi - 628008', CANVAS_WIDTH / 2, y + 16);
  y += 24;
  ctx.fillText('+91 78712 07631  •  +91 63831 63609', CANVAS_WIDTH / 2, y + 16);
  y += 30;

  // Receipt Status Pill
  const badgeText = isVoided
    ? 'VOIDED RECEIPT'
    : isUnpaid
      ? 'UNPAID RECEIPT'
      : 'PAID TAX RECEIPT';
  ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 32;
  const badgeH = 30;
  const badgeX = (CANVAS_WIDTH - badgeW) / 2;
  ctx.fillStyle = isUnpaid || isVoided ? '#F3F3F3' : '#111111';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(badgeX, y, badgeW, badgeH, 15);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isUnpaid || isVoided ? '#000000' : '#FFFFFF';
  ctx.fillText(badgeText, CANVAS_WIDTH / 2, y + 21);
  y += badgeH + 22;

  drawDashedLine();

  // Metadata Rows
  for (const [label, val] of metaRows) {
    ctx.textAlign = 'left';
    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#333333';
    ctx.fillText(label, PAD_X, y + 16);

    ctx.textAlign = 'right';
    ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#000000';
    ctx.fillText(val, CANVAS_WIDTH - PAD_X, y + 16);
    y += 32;
  }

  y += 8;
  drawDashedLine();

  // Items Header
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#222222';
  ctx.fillText('ITEM & QTY × RATE', PAD_X, y + 14);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', CANVAS_WIDTH - PAD_X, y + 14);
  y += 32;

  // Item Rows
  for (const pi of preparedItems) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#000000';
    for (const line of pi.nameLines) {
      ctx.fillText(line, PAD_X, y + 18);
      y += 26;
    }

    if (pi.variantLines.length > 0) {
      ctx.font = '600 17px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#333333';
      for (const vLine of pi.variantLines) {
        ctx.fillText(vLine, PAD_X, y + 15);
        y += 22;
      }
    }

    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#333333';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${pi.item.quantity} × ${formatCurrency(pi.item.unitPrice)}`,
      PAD_X,
      y + 18
    );

    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'right';
    ctx.fillText(formatCurrency(pi.item.lineTotal), CANVAS_WIDTH - PAD_X, y + 18);
    y += 36;
  }

  y += 4;
  drawDashedLine();

  // Totals Breakdown
  const drawSummaryRow = (label: string, value: string, bold = false) => {
    ctx.textAlign = 'left';
    ctx.font = `${bold ? 'bold' : '600'} 19px "Segoe UI", Arial, sans-serif`;
    ctx.fillStyle = bold ? '#000000' : '#222222';
    ctx.fillText(label, PAD_X, y + 16);

    ctx.textAlign = 'right';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#000000';
    ctx.fillText(value, CANVAS_WIDTH - PAD_X, y + 16);
    y += 30;
  };

  drawSummaryRow('Subtotal', formatCurrency(invoice.subtotal));

  if (invoice.discountAmount > 0) {
    const discLabel =
      invoice.discountType === 'percent'
        ? `Discount (${invoice.discountValue}%)`
        : 'Discount (Flat)';
    drawSummaryRow(discLabel, `- ${formatCurrency(invoice.discountAmount)}`);
  }

  if (invoice.taxAmount > 0) {
    drawSummaryRow(`GST (${invoice.taxRate}%)`, formatCurrency(invoice.taxAmount));
  }

  if ((invoice.advancePaid || 0) > 0) {
    drawSummaryRow(
      `Less: Advance Paid${invoice.stitchingOrderNumber ? ` (${invoice.stitchingOrderNumber})` : ''}`,
      `- ${formatCurrency(invoice.advancePaid || 0)}`,
      true
    );
  }

  // Grand Total High-Contrast Box
  y += 8;
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.roundRect(PAD_X, y, CONTENT_WIDTH, 56, 12);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    (invoice.advancePaid || 0) > 0 ? 'NET PAYABLE' : 'GRAND TOTAL',
    PAD_X + 18,
    y + 35
  );

  ctx.textAlign = 'right';
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(formatCurrency(invoice.grandTotal), CANVAS_WIDTH - PAD_X - 18, y + 37);
  y += 70;

  if (!isUnpaid && invoice.paymentMethod === 'Cash') {
    drawSummaryRow('Cash Received', formatCurrency(invoice.amountReceived));
    drawSummaryRow('Change Returned', formatCurrency(invoice.changeDue));
  }

  if (noteLines.length > 0) {
    y += 8;
    ctx.textAlign = 'left';
    ctx.font = '18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#222222';
    for (const line of noteLines) {
      ctx.fillText(line, PAD_X, y + 16);
      y += 24;
    }
    y += 8;
  }

  y += 8;
  drawDashedLine();

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Thank you for shopping at NALMARA FASHION!', CANVAS_WIDTH / 2, y + 16);
  y += 28;
  ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#333333';
  ctx.fillText('www.nalmarafashion.com  •  Your Design, Our Craft', CANVAS_WIDTH / 2, y + 14);

  // Trigger PNG download
  const fileName = `${sanitizeFileName(invoice.customerName, invoice.invoiceNumber)}-80mm.png`;
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
