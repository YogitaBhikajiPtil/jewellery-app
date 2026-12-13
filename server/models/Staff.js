const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Staff = sequelize.define(
  'Staff',
  {
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: { msg: 'Username is required' },
      },
    },
    passwordHash: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    tableName: 'staff',
    timestamps: true,
  }
);

module.exports = Staff;
