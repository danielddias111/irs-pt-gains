const fs = require('fs/promises');

function formatDate(date) {
  const dd   = String(date.getUTCDate()).padStart(2, '0');
  const mm   = String(date.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = date.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatMonthYear(date) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[date.getUTCMonth()]}-${date.getUTCFullYear()}`;
}

function esc(value) {
  const str = String(value ?? '');
  return (str.includes(',') || str.includes('"') || str.includes('\n'))
    ? `"${str.replace(/"/g, '""')}"`
    : str;
}

const HEADERS = [
  'FY','Stock','ISIN',
  'Acquisition Date','Acquisition Month-Year',
  'Realisation Date','Realisation Month-Year',
  'Quantity',
  'Acquisition Value EUR','Realisation Value EUR','Gain/Loss EUR',
  'Acquisition FX Fee EUR','Realisation FX Fee EUR',
  'Acquisition Commission EUR','Realisation Commission EUR',
];

async function writeMatchedLotsCsv(matchedLots, outputPath) {
  const lines = [HEADERS.join(',')];
  for (const r of matchedLots) {
    lines.push([
      r.fy,
      esc(r.stock),
      esc(r.isin),
      formatDate(r.acquisitionDate),
      formatMonthYear(r.acquisitionDate),
      formatDate(r.realisationDate),
      formatMonthYear(r.realisationDate),
      r.quantity.toFixed(8),
      r.acquisitionValueEUR.toFixed(2),
      r.realisationValueEUR.toFixed(2),
      r.gainLossEUR.toFixed(2),
      r.acquisitionFxFee.toFixed(2),
      r.realisationFxFee.toFixed(2),
      r.acquisitionCommission.toFixed(2),
      r.realisationCommission.toFixed(2),
    ].join(','));
  }
  await fs.writeFile(outputPath, lines.join('\n') + '\n', 'utf8');
}

module.exports = { writeMatchedLotsCsv };