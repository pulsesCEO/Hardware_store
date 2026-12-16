const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const DayStatus = sequelize.define('DayStatus', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    business_date: { type: DataTypes.DATEONLY, allowNull: false },
    is_open: { type: DataTypes.BOOLEAN, defaultValue: false },
    opened_by: { type: DataTypes.INTEGER, allowNull: true },
    closed_by: { type: DataTypes.INTEGER, allowNull: true },
    opened_at: { type: DataTypes.DATE, allowNull: true },
    closed_at: { type: DataTypes.DATE, allowNull: true }
}, { tableName: 'day_status', timestamps: true });

module.exports = DayStatus;