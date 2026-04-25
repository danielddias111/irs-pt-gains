# irs-gains

A Node.js CLI tool that parses broker transaction exports, applies FIFO matching per stock, and generates a CSV ready for Portuguese IRS capital gains (mais-valias) reporting.

---

## Features

- Parses DEGIRO transaction CSV exports (also supports revolut)
- Handles European number formats (`1.475,50`) and `DD-MM-YYYY` dates
- Applies FIFO matching per ISIN across full transaction history
- Splits sell transactions across multiple buy lots when needed
- Allocates FX fees and commissions proportionally by matched quantity
- Excludes unsold (open) positions from output
- Covers all fiscal years found in the input file
- Scalable adapter architecture — ready for other platforms, dividends, and interest in future versions

---

## Requirements

- Node.js >= 18

---

## Installation

```bash
git clone git@github.com:danielddias111/irs-pt-gains.git
cd irs-gains
npm install
```

---

## Usage

### Default (uses `transactions.csv` → `gains.csv`)

```bash
npm start
```

### Custom input/output

```bash
node index.js --input ./my-transactions.csv --output ./my-gains.csv --broker degiro
```

### Passing custom args via npm start

```bash
npm start -- --input ./my-transactions.csv --output ./my-gains.csv
```

### CLI options

| Option | Alias | Description | Default |
|---|---|---|---|
| `--input` | `-i` | Path to the broker CSV file | *(required)* |
| `--output` | `-o` | Path to the output CSV file | *(required)* |
| `--broker` | `-b` | Broker adapter to use | `degiro` |

---

## Input format (DEGIRO)

Export your transactions from DEGIRO under **Activity → Transactions → Export**.

Expected CSV header:

```text
Date,Time,Product,ISIN,Reference exchange,Venue,Quantity,Price,Price Currency,Local value,Local value Currency,Value EUR,Exchange rate,AutoFX Fee,Transaction and/or third party fees EUR,Total EUR,Order ID,Order ID2
```

Example row:

```text
20-02-2026,20:59,UBER TECHNOLOGIES INC,US90353T1007,NSY,CDED,20,"73,7750",USD,"-1475,50",USD,"-1252,55","1,1780","-3,13","-2,00","-1257,69",,7846a182-7089-4cb6-aedd-4743e0f70bc1
```

**Key parsing rules:**
- `Quantity > 0` → BUY
- `Quantity < 0` → SELL
- Numbers use European format: `.` as thousands separator, `,` as decimal
- Missing `AutoFX Fee` or `Transaction fees` → treated as `0`
- All monetary output is in EUR

---

## Output format

The output CSV contains one row per FIFO-matched lot pair, sorted by **Stock → Realisation Date → Acquisition Date**.

| Column | Description |
|---|---|
| `FY` | Fiscal year of the sale |
| `Stock` | Product name |
| `ISIN` | ISIN code |
| `Acquisition Date` | `DD-MM-YYYY` |
| `Acquisition Month-Year` | e.g. `Feb-2025` |
| `Realisation Date` | `DD-MM-YYYY` |
| `Realisation Month-Year` | e.g. `Feb-2026` |
| `Quantity` | Shares matched in this lot pair |
| `Acquisition Value EUR` | Proportional cost basis (absolute value) |
| `Realisation Value EUR` | Proportional proceeds (absolute value) |
| `Gain/Loss EUR` | Realisation − Acquisition |
| `Acquisition FX Fee EUR` | Proportional AutoFX fee from the buy |
| `Realisation FX Fee EUR` | Proportional AutoFX fee from the sell |
| `Acquisition Commission EUR` | Proportional transaction fee from the buy |
| `Realisation Commission EUR` | Proportional transaction fee from the sell |

---

## Project structure

```text
irs-gains/
├── index.js                  ← CLI entry point
├── package.json
├── README.md
└── src/
    ├── adapters/
    │   ├── base.js           ← Abstract BrokerAdapter interface
    │   └── degiro.js         ← DegiroAdapter (V1)
    ├── engine/
    │   └── fifo.js           ← FIFO matching engine
    └── exporters/
        └── csv.js            ← CSV output writer
```

---

## Roadmap

| Version | Scope |
|---|---|
| **V1** | DEGIRO stocks — FIFO capital gains ✅ |
| **V2** | Revolut stocks — new adapter only |
| **V3** | Interest income |
| **V4** | Dividends |

Adding a new broker in V2 only requires creating `src/adapters/revolut.js` extending `BrokerAdapter` and registering it in `index.js`. No changes to the engine or exporter.

---

## Notes

- Pass the **full transaction history** (from account opening) to ensure FIFO is correctly applied across years — a 2023 buy can offset a 2026 sell.
- If a sell transaction exceeds available buy lots, the tool will throw an error indicating the affected stock and date.
- Filter the output CSV by the `FY` column in Excel/Numbers to isolate a specific fiscal year for IRS filing.

---

## License

MIT