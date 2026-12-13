const express = require('express');
const QRCode = require('qrcode');
const { ValidationError } = require('sequelize');
const Product = require('../models/Product');
const requireAuth = require('../middleware/authMiddleware');
const {
  parsePositiveIntId,
  parsePublicCode,
  getProductPublicUrl,
} = require('../utils/productHelper');
const { createUniquePublicCode } = require('../utils/migratePublicCode');

const router = express.Router();

// All /api/products endpoints require logged-in staff
router.use(requireAuth);

function handleProductError(res, error, fallbackMessage) {
  if (error instanceof ValidationError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: error.errors.map((err) => err.message),
    });
  }

  console.error(fallbackMessage, error);
  return res.status(500).json({ error: fallbackMessage });
}

// GET /api/products - List all products (logged-in staff only)
router.get('/', async (req, res) => {
  try {
    const products = await Product.findAll({
      order: [['id', 'DESC']],
    });
    return res.json(products);
  } catch (error) {
    return handleProductError(res, error, 'Something went wrong while listing products');
  }
});

// POST /api/products - Add a new product (logged-in staff only)
router.post('/', async (req, res) => {
  try {
    const { name, metal, purity, grossWeight, netWeight, huid, status } = req.body || {};
    const publicCode = await createUniquePublicCode();

    const product = await Product.create({
      publicCode,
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
    return handleProductError(res, error, 'Something went wrong while adding the product');
  }
});

// GET /api/products/:id/qr - Return a PNG QR code image for the product page (logged-in staff only)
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

    const productUrl = getProductPublicUrl(product.publicCode);
    const qrBuffer = await QRCode.toBuffer(productUrl, {
      type: 'png',
      width: 300,
      margin: 2,
    });

    res.set('Content-Type', 'image/png');
    return res.send(qrBuffer);
  } catch (error) {
    return handleProductError(res, error, 'Something went wrong while generating the QR code');
  }
});

// GET /api/products/code/:code - Get a single product by its publicCode (logged-in staff only)
router.get('/code/:code', async (req, res) => {
  try {
    const code = parsePublicCode(req.params.code);
    if (!code) {
      return res.status(400).json({ error: 'Invalid product code' });
    }

    const product = await Product.findOne({ where: { publicCode: code } });
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    return res.json(product);
  } catch (error) {
    return handleProductError(res, error, 'Something went wrong while fetching the product');
  }
});

// GET /api/products/:id - Get a single product by its ID (logged-in staff only)
router.get('/:id', async (req, res) => {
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
    return handleProductError(res, error, 'Something went wrong while fetching the product');
  }
});

// PUT or PATCH /api/products/:id - Edit a product with full weight/field checks (logged-in staff only)
async function updateProductHandler(req, res) {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Product ID must be a positive whole number' });
    }

    const product = await Product.findByPk(id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const { name, metal, purity, grossWeight, netWeight, huid, status } = req.body || {};

    if (name !== undefined) product.name = name;
    if (metal !== undefined) product.metal = metal;
    if (purity !== undefined) product.purity = purity;
    if (grossWeight !== undefined) product.grossWeight = grossWeight;
    if (netWeight !== undefined) product.netWeight = netWeight;
    if (huid !== undefined) product.huid = huid || null;
    if (status !== undefined) product.status = status;

    await product.save();
    return res.json(product);
  } catch (error) {
    return handleProductError(res, error, 'Something went wrong while updating the product');
  }
}

router.put('/:id', updateProductHandler);
router.patch('/:id', updateProductHandler);

// PATCH /api/products/:id/sold - Mark a product as sold (logged-in staff only)
router.patch('/:id/sold', async (req, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Product ID must be a positive whole number' });
    }

    const product = await Product.findByPk(id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    product.status = 'sold';
    await product.save();
    return res.json(product);
  } catch (error) {
    return handleProductError(res, error, 'Something went wrong while marking the product as sold');
  }
});

module.exports = router;
