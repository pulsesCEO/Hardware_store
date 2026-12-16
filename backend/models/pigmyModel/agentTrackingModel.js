const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const AgentTracking = sequelize.define('AgentTracking', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    agent_id: { type: DataTypes.INTEGER, allowNull: false },
    agent_code: { type: DataTypes.STRING(3), allowNull: false },
    file_imported_date: { type: DataTypes.STRING, allowNull: false }, // e.g., '15/10/2023'
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
     // 👇 NEW: scroll number for this Pigmy collection batch
    scroll_no: { type: DataTypes.STRING(20), allowNull: true, unique: true }
}, { tableName: 'agent_tracking', timestamps: true });

module.exports = AgentTracking;