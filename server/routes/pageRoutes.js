const express = require('express');
const Product = require('../models/Product');
const { parsePublicCode } = require('../utils/productHelper');

const router = express.Router();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMessagePage(title, message) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f6f4ef;
      color: #2c2620;
      display: flex;
      min-height: 100vh;
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-sizing: border-box;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #ffffff;
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
      text-align: center;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 1.35rem;
    }
    p {
      margin: 0;
      color: #6b6257;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <main class="card">
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
  </main>
</body>
</html>`;
}

function renderProductPage(product) {
  const status = String(product.status || 'available').toLowerCase();
  const isAvailable = status === 'available';
  const huidDisplay = product.huid ? escapeHtml(product.huid) : 'Not provided';

  const rows = [
    ['Metal', escapeHtml(product.metal), true],
    ['Purity', escapeHtml(product.purity), false],
    ['Gross Weight', `${escapeHtml(product.grossWeight)} g`, false],
    ['Net Weight', `${escapeHtml(product.netWeight)} g`, false],
    ['HUID', huidDisplay, false],
  ];

  const rowsHtml = rows
    .map(
      ([label, value, capitalize]) => `
        <div class="row">
          <span class="label">${label}</span>
          <span class="value${capitalize ? ' capitalize' : ''}">${value}</span>
        </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(product.name)} - Jewellery Details</title>
  <style>
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f6f4ef;
      color: #2c2620;
      padding: 16px;
      box-sizing: border-box;
    }
    .card {
      width: 100%;
      max-width: 460px;
      margin: 12px auto;
      background: #ffffff;
      border-radius: 16px;
      padding: 22px 20px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
      box-sizing: border-box;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 1px solid #eee9df;
    }
    h1 {
      margin: 0;
      font-size: 1.35rem;
      line-height: 1.3;
    }
    .badge {
      flex-shrink: 0;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.85rem;
      font-weight: 600;
      text-transform: capitalize;
      background: ${isAvailable ? '#e6f4ea' : '#fde8e8'};
      color: ${isAvailable ? '#1e6f3d' : '#a61b1b'};
    }
    .details {
      margin-top: 8px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 12px 0;
      border-bottom: 1px solid #f2eee6;
      font-size: 1rem;
    }
    .row:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }
    .label {
      color: #6b6257;
    }
    .value {
      font-weight: 600;
      text-align: right;
    }
    .capitalize {
      text-transform: capitalize;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="header">
      <h1>${escapeHtml(product.name)}</h1>
      <span class="badge">${escapeHtml(status)}</span>
    </div>
    <section class="details">
      ${rowsHtml}
    </section>
  </main>
</body>
</html>`;
}

// GET /p/:code - Public mobile-friendly web page for a product using its publicCode
router.get('/:code', async (req, res) => {
  try {
    const code = parsePublicCode(req.params.code);
    if (!code) {
      return res
        .status(400)
        .send(renderMessagePage('Invalid Product Link', 'This jewellery product code is invalid.'));
    }

    const product = await Product.findOne({ where: { publicCode: code } });
    if (!product) {
      return res
        .status(404)
        .send(renderMessagePage('Product Not Found', 'No jewellery product was found for this link.'));
    }

    return res.send(renderProductPage(product));
  } catch (error) {
    console.error('Error loading product page:', error);
    return res
      .status(500)
      .send(renderMessagePage('Server Error', 'Something went wrong while loading this product.'));
  }
});

module.exports = router;
