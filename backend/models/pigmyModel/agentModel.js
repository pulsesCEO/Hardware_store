const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Agent = sequelize.define('Agent', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    agent_code: { type: DataTypes.STRING(3), allowNull: false, unique: true },
    branch_code: { type: DataTypes.STRING(4), allowNull: false },
    first_name: { type: DataTypes.STRING, allowNull: false },
    middle_name: { type: DataTypes.STRING, allowNull: true },
    last_name: { type: DataTypes.STRING, allowNull: false },
    data_path: { type: DataTypes.STRING, allowNull: false }, // e.g., 'C:\\PigmyData\\'
    agent_password: { type: DataTypes.STRING(4), allowNull: false },
    pigmy_machine_password: { type: DataTypes.STRING(4), allowNull: false },
    status: { type: DataTypes.ENUM('active', 'inactive'), defaultValue: 'active' },
    created_by: { type: DataTypes.INTEGER, allowNull: true }
}, { tableName: 'agents', timestamps: true });

module.exports = Agent;