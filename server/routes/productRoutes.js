const express = require('express');
const QRCode = require('qrcode');
const { ValidationError } = require('sequelize');
const Product = require('../models/Product');
const requireAuth = require('../middleware/authMiddleware');
const { parsePositiveIntId, getProductPublicUrl } = require('../utils/productHelper');

const router = express.Router();

// POST /api/products - Add a new product (logged-in staff only)
router.post('/', requireAuth, async (req, res) => {
  try {
    const { name, metal, purity, grossWeight, netWeight, huid, status } = req.body || {};

    const product = await Product.create({
      name,
      metal,
      purity,
      grossWeight,
      netWeight,
      huid: huid || null,
      status: status || 'available',
    });

    return res.status(201).json(product);
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.errors.map((err) => err.message),
      });
    }

    console.error('Error creating product:', error);
    return res.status(500).json({ error: 'Something went wrong while adding the product' });
  }
});

// GET /api/products/:id/qr - Return a PNG QR code image for the product page
router.get('/:id/qr', async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Product ID must be a positive whole number' });
    }

    const product = await Product.findByPk(id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const productUrl = getProductPublicUrl(product.id);
    const qrBuffer = await QRCode.toBuffer(productUrl, {
      type: 'png',
      width: 300,
      margin: 2,
    });

    res.set('Content-Type', 'image/png');
    return res.send(qrBuffer);
  } catch (error) {
    console.error('Error generating QR code:', error);
    return res.status(500).json({ error: 'Something went wrong while generating the QR code' });
  }
});

// GET /api/products/:id - Get a single product by its ID (logged-in staff only)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Product ID must be a positive whole number' });
    }

    const product = await Product.findByPk(id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    return res.json(product);
  } catch (error) {
    console.error('Error fetching product:', error);
    return res.status(500).json({ error: 'Something went wrong while fetching the product' });
  }
});

module.exports = router;
