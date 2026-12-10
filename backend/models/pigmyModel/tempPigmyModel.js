const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const TempPigmy = sequelize.define('TempPigmy', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    session_id: { type: DataTypes.STRING, allowNull: false },
    account_no: { type: DataTypes.STRING, allowNull: false },
    holder_name: { type: DataTypes.STRING, allowNull: false },
    total_amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true }
}, { tableName: 'temp_pigmy_data', timestamps: true });

module.exports = TempPigmy;