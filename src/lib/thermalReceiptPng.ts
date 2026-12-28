import { BillInvoice } from '../types';
import { formatCurrency, sanitizeFileName } from './utils';

const CANVAS_WIDTH = 576; // Exact 80mm thermal printer width at 203 DPI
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
 * Generates and downloads a crisp 80mm thermal-sized PNG image (576px @ 203 DPI)
 * styled in Nalmara Fashion's Royal Purple & Champagne Gold theme.
 */
export async function downloadThermalReceiptPng(invoice: BillInvoice): Promise<void> {
  const logoImg = await loadLogoImage('/images/nalmara-logo.jpg');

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

  const metaRows: Array<[string, string]> = [
    ['Invoice #', invoice.invoiceNumber],
    ['Date & Time', dateStr],
    ['Customer', invoice.customerName || 'Walk-in Customer'],
  ];
  if (invoice.customerPhone) metaRows.push(['Phone', invoice.customerPhone]);
  if (invoice.customerGstin) metaRows.push(['GSTIN', invoice.customerGstin]);
  metaRows.push(['Cashier', invoice.cashierName || 'Admin']);
  metaRows.push(['Payment', isUnpaid ? 'UNPAID' : invoice.paymentMethod]);

  // Compute exact height
  let totalHeight = 0;
  totalHeight += 32; // top ribbon + padding
  totalHeight += logoImg ? 98 : 0; // circular logo
  totalHeight += 174; // NALMARA + FASHION + address + phones + status pill
  totalHeight += 24; // divider
  totalHeight += metaRows.length * 34 + 18;
  totalHeight += 22; // divider
  totalHeight += 34; // items header
  for (const pi of preparedItems) {
    totalHeight += pi.nameLines.length * 26;
    totalHeight += pi.variantLines.length * 22;
    totalHeight += 28;
    totalHeight += 14;
  }
  totalHeight += 22; // divider
  totalHeight += 32; // subtotal
  if (invoice.discountAmount > 0) totalHeight += 30;
  if (invoice.taxAmount > 0) totalHeight += 30;
  if ((invoice.advancePaid || 0) > 0) totalHeight += 30;
  totalHeight += 80; // royal purple grand total box
  if (!isUnpaid && invoice.paymentMethod === 'Cash') {
    totalHeight += 64;
  }
  if (noteLines.length > 0) {
    totalHeight += 18 + noteLines.length * 24 + 12;
  }
  totalHeight += 24; // divider
  totalHeight += 108; // royal footer + bottom ribbon

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = Math.ceil(totalHeight);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize receipt canvas');
  }

  // Soft Silk-Ivory background matching Nalmara website theme
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle Champagne Gold outer frame
  ctx.strokeStyle = '#E2BF71';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  // Top Royal Plum & Gold Gradient Ribbon
  const topGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, 0);
  topGrad.addColorStop(0, '#4A0D3F');
  topGrad.addColorStop(0.5, '#E2BF71');
  topGrad.addColorStop(1, '#720156');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 8);

  // Subtle Centered Brand Logo Watermark in Body
  if (logoImg) {
    const wmSize = 230;
    const wmCx = CANVAS_WIDTH / 2;
    const wmCy = Math.max(360, canvas.height * 0.56);
    ctx.save();
    ctx.globalAlpha = 0.065;
    ctx.beginPath();
    ctx.arc(wmCx, wmCy, wmSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, wmCx - wmSize / 2, wmCy - wmSize / 2, wmSize, wmSize);
    ctx.restore();
  }

  let y = 28;

  const drawDashedGoldLine = () => {
    ctx.save();
    ctx.strokeStyle = '#DFBE76';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(PAD_X, y);
    ctx.lineTo(CANVAS_WIDTH - PAD_X, y);
    ctx.stroke();
    ctx.restore();
    y += 22;
  };

  // Circular Brand Logo with Gold Border
  if (logoImg) {
    const logoSize = 82;
    const cx = CANVAS_WIDTH / 2;
    const cy = y + logoSize / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, logoSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, cx - logoSize / 2, y, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = '#D6B676';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, logoSize / 2, 0, Math.PI * 2);
    ctx.stroke();
    y += logoSize + 14;
  }

  // Brand Title (NALMARA / FASHION)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#720156';
  ctx.font = 'bold 31px Georgia, serif';
  ctx.fillText('NALMARA', CANVAS_WIDTH / 2, y + 24);
  y += 32;

  ctx.fillStyle = '#A28142';
  ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
  ctx.fillText('—  F A S H I O N  —', CANVAS_WIDTH / 2, y + 14);
  y += 26;

  ctx.font = '500 15.5px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#5B4152';
  ctx.fillText('Q4R8+3FC, 3rd Mile, Near Bus Stop, Thoothukudi, 628008', CANVAS_WIDTH / 2, y + 15);
  y += 23;

  ctx.font = '600 15.5px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#720156';
  ctx.fillText('+91 78712 07631  •  +91 63831 63609', CANVAS_WIDTH / 2, y + 15);
  y += 30;

  // Theme Status Pill (Emerald Paid / Royal Purple Unpaid / Rose Voided)
  const badgeText = isVoided
    ? 'VOIDED RECEIPT'
    : isUnpaid
      ? 'UNPAID RECEIPT'
      : 'PAID TAX RECEIPT';
  ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 34;
  const badgeH = 30;
  const badgeX = (CANVAS_WIDTH - badgeW) / 2;

  ctx.fillStyle = isVoided ? '#FFF1F2' : isUnpaid ? '#F3E8FF' : '#ECFDF5';
  ctx.strokeStyle = isVoided ? '#FDA4AF' : isUnpaid ? '#C084FC' : '#6EE7B7';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(badgeX, y, badgeW, badgeH, 15);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isVoided ? '#BE123C' : isUnpaid ? '#6B21A8' : '#047857';
  ctx.fillText(badgeText, CANVAS_WIDTH / 2, y + 20);
  y += badgeH + 22;

  drawDashedGoldLine();

  // Metadata Rows
  for (const [label, val] of metaRows) {
    ctx.textAlign = 'left';
    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#6F4B62';
    ctx.fillText(label, PAD_X, y + 17);

    if (label === 'Payment') {
      ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
      const pW = ctx.measureText(val).width + 24;
      const pH = 26;
      const pX = CANVAS_WIDTH - PAD_X - pW;
      ctx.fillStyle = isUnpaid ? '#F3E8FF' : '#FAF0DD';
      ctx.strokeStyle = isUnpaid ? '#C084FC' : '#E2BF71';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pX, y - 1, pW, pH, 13);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = isUnpaid ? '#6B21A8' : '#720156';
      ctx.fillText(val, pX + pW / 2, y + 17);
    } else {
      ctx.textAlign = 'right';
      ctx.font =
        label === 'Invoice #'
          ? 'bold 19px Consolas, monospace'
          : 'bold 18.5px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = label === 'Invoice #' ? '#4A0D3F' : '#2B1726';
      ctx.fillText(val, CANVAS_WIDTH - PAD_X, y + 17);
    }
    y += 34;
  }

  y += 6;
  drawDashedGoldLine();

  // Items Header
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#9A7228';
  ctx.fillText('ITEM & QTY × RATE', PAD_X, y + 14);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', CANVAS_WIDTH - PAD_X, y + 14);
  y += 32;

  // Item Rows
  for (const pi of preparedItems) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 20.5px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#2B1726';
    for (const line of pi.nameLines) {
      ctx.fillText(line, PAD_X, y + 18);
      y += 26;
    }

    if (pi.variantLines.length > 0) {
      ctx.font = '600 16.5px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#720156';
      for (const vLine of pi.variantLines) {
        ctx.fillText(vLine, PAD_X, y + 15);
        y += 22;
      }
    }

    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#6F4B62';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${pi.item.quantity} × ${formatCurrency(pi.item.unitPrice)}`,
      PAD_X,
      y + 18
    );

    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#4A0D3F';
    ctx.textAlign = 'right';
    ctx.fillText(formatCurrency(pi.item.lineTotal), CANVAS_WIDTH - PAD_X, y + 18);
    y += 36;
  }

  y += 4;
  drawDashedGoldLine();

  // Totals Breakdown
  const drawSummaryRow = (
    label: string,
    value: string,
    color = '#5B4152',
    valueColor = '#2B1726',
    bold = false
  ) => {
    ctx.textAlign = 'left';
    ctx.font = `${bold ? 'bold' : '600'} 18.5px "Segoe UI", Arial, sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(label, PAD_X, y + 16);

    ctx.textAlign = 'right';
    ctx.font = 'bold 19.5px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = valueColor;
    ctx.fillText(value, CANVAS_WIDTH - PAD_X, y + 16);
    y += 30;
  };

  drawSummaryRow('Subtotal', formatCurrency(invoice.subtotal));

  if (invoice.discountAmount > 0) {
    const discLabel =
      invoice.discountType === 'percent'
        ? `Discount (${invoice.discountValue}%)`
        : 'Discount (Flat)';
    drawSummaryRow(
      discLabel,
      `- ${formatCurrency(invoice.discountAmount)}`,
      '#047857',
      '#047857'
    );
  }

  if (invoice.taxAmount > 0) {
    drawSummaryRow(`GST (${invoice.taxRate}%)`, formatCurrency(invoice.taxAmount));
  }

  if ((invoice.advancePaid || 0) > 0) {
    drawSummaryRow(
      `Less: Advance Paid${invoice.stitchingOrderNumber ? ` (${invoice.stitchingOrderNumber})` : ''}`,
      `- ${formatCurrency(invoice.advancePaid || 0)}`,
      '#047857',
      '#047857',
      true
    );
  }

  // Royal Plum & Champagne Gold Grand Total Box
  y += 8;
  const totalGrad = ctx.createLinearGradient(PAD_X, y, CANVAS_WIDTH - PAD_X, y);
  totalGrad.addColorStop(0, '#4A0D3F');
  totalGrad.addColorStop(0.55, '#720156');
  totalGrad.addColorStop(1, '#3D0231');
  ctx.fillStyle = totalGrad;
  ctx.strokeStyle = '#E2BF71';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(PAD_X, y, CONTENT_WIDTH, 58, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FCE8A8';
  ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    (invoice.advancePaid || 0) > 0 ? 'NET PAYABLE' : 'GRAND TOTAL',
    PAD_X + 18,
    y + 36
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(formatCurrency(invoice.grandTotal), CANVAS_WIDTH - PAD_X - 18, y + 38);
  y += 74;

  if (!isUnpaid && invoice.paymentMethod === 'Cash') {
    drawSummaryRow('Cash Received', formatCurrency(invoice.amountReceived));
    drawSummaryRow('Change Returned', formatCurrency(invoice.changeDue), '#047857', '#047857');
  }

  if (noteLines.length > 0) {
    y += 8;
    ctx.textAlign = 'left';
    ctx.font = '17.5px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#5B4152';
    for (const line of noteLines) {
      ctx.fillText(line, PAD_X, y + 16);
      y += 24;
    }
    y += 8;
  }

  y += 8;
  drawDashedGoldLine();

  // Royal Boutique Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4A0D3F';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Thank you for shopping at NALMARA FASHION!', CANVAS_WIDTH / 2, y + 16);
  y += 28;
  ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#9A7228';
  ctx.fillText('www.nalmarafashion.com  •  Your Design, Our Craft', CANVAS_WIDTH / 2, y + 14);

  // Bottom Royal Plum & Gold Gradient Ribbon
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, canvas.height - 8, CANVAS_WIDTH, 8);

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
