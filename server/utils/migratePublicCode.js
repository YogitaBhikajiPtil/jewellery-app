const { DataTypes, Op } = require('sequelize');
const sequelize = require('../config/database');
const Product = require('../models/Product');
const { generatePublicCode } = require('./productHelper');

async function createUniquePublicCode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generatePublicCode();
    const existing = await Product.findOne({
      where: { publicCode: candidate },
      attributes: ['id'],
    });
    if (!existing) {
      return candidate;
    }
  }
  throw new Error('Could not generate a unique publicCode after 10 attempts');
}

/**
 * Safely adds the publicCode column to an existing products table without deleting data,
 * fills in random unique codes for older products, and enforces NOT NULL + UNIQUE.
 */
async function ensurePublicCodeColumnAndBackfill() {
  const queryInterface = sequelize.getQueryInterface();
  let tableDesc = await queryInterface.describeTable('products');

  if (!tableDesc.publicCode) {
    await queryInterface.addColumn('products', 'publicCode', {
      type: DataTypes.STRING(32),
      allowNull: true,
    });
    console.log('Added publicCode column to existing products table.');
  }

  const missingProducts = await Product.findAll({
    where: {
      [Op.or]: [{ publicCode: null }, { publicCode: '' }],
    },
    attributes: ['id'],
  });

  if (missingProducts.length > 0) {
    for (const row of missingProducts) {
      const code = await createUniquePublicCode();
      await Product.update(
        { publicCode: code },
        { where: { id: row.id }, validate: false }
      );
    }
    console.log(`Assigned publicCode to ${missingProducts.length} existing product(s).`);
  }

  tableDesc = await queryInterface.describeTable('products');
  if (tableDesc.publicCode && tableDesc.publicCode.allowNull) {
    await queryInterface.changeColumn('products', 'publicCode', {
      type: DataTypes.STRING(32),
      allowNull: false,
    });
  }

  const indexes = await queryInterface.showIndex('products');
  const hasUniqueIndex = indexes.some(
    (idx) => idx.unique && idx.fields && idx.fields.some((f) => f.attribute === 'publicCode')
  );
  if (!hasUniqueIndex) {
    await queryInterface.addIndex('products', ['publicCode'], {
      unique: true,
      name: 'products_publicCode_unique',
    });
  }
}

module.exports = {
  createUniquePublicCode,
  ensurePublicCodeColumnAndBackfill,
};
