function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundQuantity(value) {
  return Math.round((value + Number.EPSILON) * 100000000) / 100000000;
}

function allocateProp(totalValue, matchedQty, originalQty) {
  if (!originalQty) return 0;
  return totalValue * (matchedQty / originalQty);
}

function calculateFifoMatches(transactions) {
  const buyQueues = new Map();
  const matchedLots = [];

  for (const tx of transactions) {
    if (!buyQueues.has(tx.isin)) buyQueues.set(tx.isin, []);
    const queue = buyQueues.get(tx.isin);

    if (tx.type === 'BUY') {
      queue.push({ ...tx, remainingQuantity: tx.quantity });
      continue;
    }

    let remainingSell = tx.quantity;

    while (remainingSell > 0) {
      const buy = queue[0];
      if (!buy) throw new Error(`Insufficient buy lots for ${tx.product} (${tx.isin}) on ${tx.date.toISOString()}`);

      const matched = Math.min(buy.remainingQuantity, remainingSell);

      matchedLots.push({
        fy: tx.date.getUTCFullYear(),
        stock: tx.product,
        isin: tx.isin,
        acquisitionDate: buy.date,
        realisationDate: tx.date,
        quantity: roundQuantity(matched),
        acquisitionValueEUR:  roundCurrency(allocateProp(buy.valueEUR,     matched, buy.quantity)),
        realisationValueEUR:  roundCurrency(allocateProp(tx.valueEUR,      matched, tx.quantity)),
        gainLossEUR:          roundCurrency(allocateProp(tx.valueEUR,      matched, tx.quantity)
                                          - allocateProp(buy.valueEUR,     matched, buy.quantity)),
        acquisitionFxFee:     roundCurrency(allocateProp(buy.fxFee,        matched, buy.quantity)),
        realisationFxFee:     roundCurrency(allocateProp(tx.fxFee,         matched, tx.quantity)),
        acquisitionCommission:roundCurrency(allocateProp(buy.commission,   matched, buy.quantity)),
        realisationCommission:roundCurrency(allocateProp(tx.commission,    matched, tx.quantity)),
      });

      buy.remainingQuantity = roundQuantity(buy.remainingQuantity - matched);
      remainingSell         = roundQuantity(remainingSell - matched);

      if (buy.remainingQuantity <= 0) queue.shift();
    }
  }

  return matchedLots.sort((a, b) => {
    const s = a.stock.localeCompare(b.stock);
    if (s !== 0) return s;
    const r = a.realisationDate - b.realisationDate;
    if (r !== 0) return r;
    return a.acquisitionDate - b.acquisitionDate;
  });
}

module.exports = { calculateFifoMatches };