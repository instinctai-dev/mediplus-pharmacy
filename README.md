# MediPlus Pharmacy

Offline desktop pharmacy system for Windows. Electron, React, TypeScript and a local SQLite database (better-sqlite3). No server or internet needed.

![POS](docs/screenshots/11-pos-cart.png)

## Features
- **POS**: product grid with category filter, search and barcode entry, cart with discount and tax, Cash / Card / Other payments, Complete Sale (F10), printable receipt.
- **Sales**: history with filters, details, refunds.
- **Products**: CRUD, categories, barcodes, prices, stock and expiry badges.
- **Inventory**: stock levels, adjustments, expiry and low stock alerts.
- **Customers**, **Prescriptions**, **Suppliers** with purchase orders.
- **Reports**: sales and stock reports, export to PDF, Excel, CSV and JSON.
- Users and roles (admin, manager, cashier), English and Arabic (RTL), light and dark themes, backup and restore, demo data loaded on first run.
- Default login: `admin` / `admin123` (you must change the password on first sign-in).

## Screenshots
| | |
|---|---|
| ![Sales](docs/screenshots/02-sales.png) | ![Products](docs/screenshots/03-products.png) |
| ![Inventory](docs/screenshots/04-inventory.png) | ![Customers](docs/screenshots/05-customers.png) |
| ![Prescriptions](docs/screenshots/06-prescriptions.png) | ![Suppliers](docs/screenshots/07-suppliers.png) |
| ![Reports](docs/screenshots/08-reports.png) | ![Settings](docs/screenshots/09-settings.png) |

These are real captures of the running app (see `scripts/screenshots.cjs`).

## Download
Get `MediPlus-Setup-<version>.exe` from the [Releases page](../../releases/latest) and run it.

## Build from source
```bash
npm ci
npm run dev        # run in development
npm test           # unit tests
npm run dist       # build the Windows installer into release/
```
Pushing a tag like `v1.0.0` makes GitHub Actions build the installer and publish it to a release.
