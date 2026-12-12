const express = require('express');
const { ValidationError } = require('sequelize');
const Product = require('../models/Product');

const router = express.Router();

// POST /api/products - Add a new product
router.post('/', async (req, res) => {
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

// GET /api/products/:id - Get a single product by its ID
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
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
