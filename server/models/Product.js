const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { generatePublicCode } = require('../utils/productHelper');

const Product = sequelize.define(
  'Product',
  {
    publicCode: {
      type: DataTypes.STRING(32),
      allowNull: false,
      unique: true,
      defaultValue: () => generatePublicCode(),
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Product name is required' },
      },
    },
    metal: {
      type: DataTypes.ENUM('gold', 'silver'),
      allowNull: false,
      validate: {
        isIn: {
          args: [['gold', 'silver']],
          msg: "Metal must be either 'gold' or 'silver'",
        },
      },
    },
    purity: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Purity is required (for example: 22K or 925)' },
      },
    },
    grossWeight: {
      type: DataTypes.DECIMAL(10, 3),
      allowNull: false,
      validate: {
        isDecimal: { msg: 'Gross weight must be a valid number' },
        min: {
          args: [0.001],
          msg: 'Gross weight must be greater than 0',
        },
      },
    },
    netWeight: {
      type: DataTypes.DECIMAL(10, 3),
      allowNull: false,
      validate: {
        isDecimal: { msg: 'Net weight must be a valid number' },
        min: {
          args: [0.001],
          msg: 'Net weight must be greater than 0',
        },
      },
    },
    huid: {
      type: DataTypes.STRING,
      allowNull: true, // Optional field
    },
    status: {
      type: DataTypes.ENUM('available', 'sold'),
      allowNull: false,
      defaultValue: 'available',
      validate: {
        isIn: {
          args: [['available', 'sold']],
          msg: "Status must be either 'available' or 'sold'",
        },
      },
    },
  },
  {
    tableName: 'products',
    timestamps: true, // Automatically adds createdAt and updatedAt columns
    validate: {
      netWeightNotMoreThanGrossWeight() {
        if (
          this.netWeight !== undefined &&
          this.netWeight !== null &&
          this.grossWeight !== undefined &&
          this.grossWeight !== null
        ) {
          const net = Number(this.netWeight);
          const gross = Number(this.grossWeight);
          if (!Number.isNaN(net) && !Number.isNaN(gross) && net > gross) {
            throw new Error('Net weight must not be more than gross weight');
          }
        }
      },
    },
  }
);

module.exports = Product;
