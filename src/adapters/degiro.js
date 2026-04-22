const fs = require('fs');
const { parse } = require('csv-parse');
const { BrokerAdapter } = require('./base');

function normalizeHeader(header) {
  return String(header || '').trim();
}

function parseEuropeanNumber(value) {
  if (value === undefined || value === null) return 0;
  const raw = String(value).trim();
  if (!raw) return 0;
  const normalized = raw.replace(/\./g, '').replace(',', '.');
  const parsed = parseFloat(normalized);
  if (isNaN(parsed)) throw new Error(`Invalid numeric value: ${value}`);
  return parsed;
}

function parseDegiroDate(dateStr, timeStr) {
  const date = String(dateStr || '').trim();
  const time = String(timeStr || '').trim();
  const match = date.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) throw new Error(`Invalid date format: ${dateStr}. Expected DD-MM-YYYY`);
  const [, dd, mm, yyyy] = match;
  const [hours = '00', minutes = '00'] = time.split(':');
  return new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd), Number(hours), Number(minutes), 0));
}

class DegiroAdapter extends BrokerAdapter {
  async parse(filePath) {
    const rows = await this.readCsv(filePath);
    return rows
      .map((row, index) => this.mapRow(row, index + 2))
      .sort((a, b) => a.date - b.date);
  }

  async readCsv(filePath) {
    return new Promise((resolve, reject) => {
      const rows = [];
      fs.createReadStream(filePath)
        .pipe(parse({
          columns: (headers) => headers.map((header, index) => {
            const normalized = normalizeHeader(header);
            if (normalized) return normalized;
            if (index === 8)  return 'Price Currency';
            if (index === 10) return 'Local value Currency';
            if (index === 17) return 'Order ID2';
            return `Column ${index}`;
          }),
          skip_empty_lines: true,
          trim: true,
          relax_column_count: true,
        }))
        .on('data', (row) => rows.push(row))
        .on('end', () => resolve(rows))
        .on('error', reject);
    });
  }

  mapRow(row, lineNumber) {
    const quantityRaw = parseEuropeanNumber(row['Quantity']);
    if (quantityRaw === 0) throw new Error(`Line ${lineNumber}: Quantity cannot be zero`);

    const type = quantityRaw > 0 ? 'BUY' : 'SELL';
    const quantity = Math.abs(quantityRaw);
    const valueEUR = Math.abs(parseEuropeanNumber(row['Value EUR']));
    const fxFee = Math.abs(parseEuropeanNumber(row['AutoFX Fee']));
    const commission = Math.abs(parseEuropeanNumber(row['Transaction and/or third party fees EUR']));

    return {
      date: parseDegiroDate(row['Date'], row['Time']),
      product: String(row['Product'] || '').trim(),
      isin: String(row['ISIN'] || '').trim(),
      quantity,
      type,
      valueEUR,
      fxFee,
      commission,
    };
  }
}

module.exports = { DegiroAdapter, parseEuropeanNumber, parseDegiroDate };