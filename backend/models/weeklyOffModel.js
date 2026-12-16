const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const WeeklyOff = sequelize.define('WeeklyOff', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    // 0 = Sunday, 1 = Monday, 2 = Tuesday, ..., 6 = Saturday (matches JS Date.getDay())
    day_of_week: { type: DataTypes.INTEGER, allowNull: false, unique: true, validate: { min: 0, max: 6 } },
    description: { type: DataTypes.STRING, allowNull: true },
    created_by: { type: DataTypes.INTEGER, allowNull: true }
}, { tableName: 'weekly_offs', timestamps: true });

module.exports = WeeklyOff;