const fs = require('fs');
const { parse } = require('csv-parse');
const { BrokerAdapter } = require('./base');

function parseRevolutDate(dateStr) {
  const raw = String(dateStr || '').trim();
  // Format: 2019-12-11T18:59:13.538048Z
  const date = new Date(raw);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date format: ${dateStr}. Expected ISO 8601`);
  }
  return date;
}

function parseRevolutType(typeStr) {
  const raw = String(typeStr || '').trim().toUpperCase();
  if (raw.startsWith('BUY')) return 'BUY';
  if (raw.startsWith('SELL')) return 'SELL';
  return null; // skip dividends, custody fees, etc.
}

function parseRevolutAmount(amountStr) {
  // Format: "USD 212.11" — strip currency prefix
  const raw = String(amountStr || '').trim();
  const match = raw.match(/[A-Z]+\s+([\d.]+)/);
  if (!match) throw new Error(`Invalid amount format: ${amountStr}`);
  return parseFloat(match[1]);
}

class RevolutAdapter extends BrokerAdapter {
  async parse(filePath) {
    const rows = await this.readCsv(filePath);
    return rows
      .map((row, index) => this.mapRow(row, index + 2))
      .filter(Boolean)
      .sort((a, b) => a.date - b.date);
  }

  async readCsv(filePath) {
    return new Promise((resolve, reject) => {
      const rows = [];
      fs.createReadStream(filePath)
        .pipe(parse({
          columns: true,
          skip_empty_lines: true,
          trim: true,
        }))
        .on('data', (row) => rows.push(row))
        .on('end', () => resolve(rows))
        .on('error', reject);
    });
  }

  mapRow(row, lineNumber) {
    const type = parseRevolutType(row['Type']);
    if (!type) return null; // skip non-BUY/SELL rows

    const totalAmountLocal = parseRevolutAmount(row['Total Amount']);
    const fxRate = parseFloat(row['FX Rate']);

    if (isNaN(fxRate) || fxRate === 0) {
      throw new Error(`Line ${lineNumber}: Invalid FX Rate: ${row['FX Rate']}`);
    }

    // FX Rate = units of local currency per 1 EUR → divide to get EUR
    const valueEUR = totalAmountLocal / fxRate;

    return {
      date: parseRevolutDate(row['Date']),
      product: String(row['Ticker'] || '').trim(),
      isin: String(row['Ticker'] || '').trim(), // Revolut has no ISIN; use Ticker as key
      quantity: Math.abs(parseFloat(row['Quantity'])),
      type,
      valueEUR: Math.round((valueEUR + Number.EPSILON) * 100) / 100,
      fxFee: 0,
      commission: 0,
    };
  }
}

module.exports = { RevolutAdapter };