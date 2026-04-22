#!/usr/bin/env node

const { Command } = require('commander');
const path = require('path');
const { DegiroAdapter } = require('./src/adapters/degiro');
const { RevolutAdapter } = require('./src/adapters/revolut');
const { calculateFifoMatches } = require('./src/engine/fifo');
const { writeMatchedLotsCsv } = require('./src/exporters/csv');

const brokerAdapters = {
  degiro: DegiroAdapter,
  revolut: RevolutAdapter,
};

async function main() {
  const program = new Command();

  program
    .name('irs-gains')
    .description('Calculate FIFO capital gains from broker transaction exports')
    .requiredOption('-i, --input <file>', 'Path to the input broker CSV file')
    .requiredOption('-o, --output <file>', 'Path to the output CSV file')
    .option('-b, --broker <broker>', 'Broker adapter to use', 'degiro');

  program.parse(process.argv);
  const options = program.opts();

  const broker = String(options.broker || '').toLowerCase();
  const AdapterClass = brokerAdapters[broker];

  if (!AdapterClass) {
    console.error(`Unsupported broker: ${broker}. Supported: ${Object.keys(brokerAdapters).join(', ')}`);
    process.exit(1);
  }

  try {
    const adapter = new AdapterClass();
    const transactions = await adapter.parse(path.resolve(options.input));
    const matchedLots = calculateFifoMatches(transactions);
    await writeMatchedLotsCsv(matchedLots, path.resolve(options.output));

    console.log(`Processed ${transactions.length} transactions.`);
    console.log(`Generated ${matchedLots.length} matched FIFO rows.`);
    console.log(`Output written to ${path.resolve(options.output)}`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();