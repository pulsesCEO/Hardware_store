const crypto = require('crypto');
const { Op } = require('sequelize');
const sequelize = require('../../config/database');   // ⚠️ see note below

const TempPigmy      = require('../../models/pigmyModel/tempPigmyModel');
const AgentTracking  = require('../../models/pigmyModel/agentTrackingModel');
const Ledger         = require('../../models/ledgerModel');
const Customer       = require('../../models/mastersModel/customerModel');

// ============================================================
// 1. Upload temp data (parse & stage — nothing hits Ledger yet)
// ============================================================
exports.uploadTempData = async (req, res) => {
    try {
        const { accountData, user_id } = req.body;

        if (!Array.isArray(accountData) || accountData.length === 0) {
            return res.status(400).json({ success: false, message: 'accountData is required' });
        }

        const sessionId = crypto.randomBytes(16).toString('hex');

        const records = accountData.map(d => ({
            session_id: sessionId,
            account_no: String(d.account_no),
            holder_name: d.holder_name,
            total_amount: d.collected_total_amount,
            created_by: user_id
        }));

        await TempPigmy.bulkCreate(records);

        const savedData = await TempPigmy.findAll({ where: { session_id: sessionId } });

        res.json({
            success: true,
            sessionId,
            data: savedData.map(d => ({
                id: d.id,
                account_no: d.account_no,
                holder_name: d.holder_name,
                total_amount: d.total_amount
            }))
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 2. Update one row's amount (inline edit)
// ============================================================
exports.updateTempAmount = async (req, res) => {
    try {
        const { id } = req.params;
        const { amount, session_id } = req.body;

        if (!session_id) {
            return res.status(400).json({ success: false, message: 'session_id is required' });
        }
        if (isNaN(amount) || Number(amount) < 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount' });
        }

        const row = await TempPigmy.findOne({ where: { id, session_id } });
        if (!row) {
            return res.status(404).json({ success: false, message: 'Temp row not found for this session' });
        }

        await row.update({ total_amount: amount });

        const updatedData = await TempPigmy.findAll({ where: { session_id } });
        res.json(updatedData);
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 3. Delete temp data (user cancels import)
// ============================================================
exports.deleteTempData = async (req, res) => {
    try {
        await TempPigmy.destroy({ where: { session_id: req.params.session_id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 4. Submit voucher — atomic, validated, duplicate-safe
// ============================================================
exports.submitVoucher = async (req, res) => {
    const t = await sequelize.transaction();
    try {
        const {
            session_id,
            agent_id,
            agent_code,
            file_imported_date,
            amount,
            created_by
        } = req.body;

        // ---- Basic validation ----
        if (!session_id || !agent_id || !agent_code || !file_imported_date || amount == null) {
            await t.rollback();
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }

        const tempData = await TempPigmy.findAll({ where: { session_id }, transaction: t });
        if (!tempData.length) {
            await t.rollback();
            return res.status(400).json({ success: false, message: 'No temp data found for this session' });
        }

        // ---- Grand total must equal expected amount ----
        const grandTotal = tempData.reduce((s, d) => s + parseFloat(d.total_amount), 0);
        if (Math.abs(grandTotal - parseFloat(amount)) > 0.01) {
            await t.rollback();
            return res.status(400).json({
                success: false,
                message: `Amount mismatch: file total ₹${grandTotal.toFixed(2)} vs expected ₹${parseFloat(amount).toFixed(2)}`
            });
        }

        // ---- Duplicate guard: same agent + same date already imported ----
        const existing = await AgentTracking.findOne({
            where: { agent_id, file_imported_date },
            transaction: t
        });
        if (existing) {
            await t.rollback();
            return res.status(409).json({
                success: false,
                message: 'This file was already imported for this agent on this date'
            });
        }

        // ---- Validate all customers exist BEFORE any writes ----
        const accountIds = tempData.map(d => parseInt(d.account_no, 10)).filter(n => !isNaN(n));
        const customers = await Customer.findAll({
            where: { id: { [Op.in]: accountIds } },
            transaction: t
        });
        const foundIds = new Set(customers.map(c => c.id));
        const missing = accountIds.filter(id => !foundIds.has(id));
        if (missing.length) {
            await t.rollback();
            return res.status(400).json({
                success: false,
                message: `Customer(s) not found for account_no: ${missing.join(', ')}`
            });
        }

        // ---- Post each row ----
        // for (const item of tempData) {
        //     const customerId = parseInt(item.account_no, 10);

        //     await Customer.decrement('outstanding_balance', {
        //         by: item.total_amount,
        //         where: { id: customerId },
        //         transaction: t
        //     });

        //     await Ledger.create({
        //         description: `Pigmy Collection from ${item.holder_name}`,
        //         type: 'INFLOW',
        //         amount: item.total_amount,
        //         reference_id: `PIGMY-${session_id}`,
        //         customer_id: customerId,
        //          created_by: created_by
        //     }, { transaction: t });
        // }

                // ---- Post each row (Update Customer Balances ONLY) ----
        // for (const item of tempData) {
        //     const customerId = parseInt(item.account_no, 10);

        //     await Customer.decrement('outstanding_balance', {
        //         by: item.total_amount,
        //         where: { id: customerId },
        //         transaction: t
        //     });
        // }


                // ---- Post each row ----
        for (const item of tempData) {
            const customerId = parseInt(item.account_no, 10);

            // 1. Deduct the customer's balance
            await Customer.decrement('outstanding_balance', {
                by: item.total_amount,
                where: { id: customerId },
                transaction: t
            });

            // 2. 👇 ADD THIS: Create a Ledger entry FOR THE CUSTOMER 
            // (This makes it show up in the Statement screen, but we mark it as 'PIGMY_PAYMENT' to hide it from the General Daybook)
            await Ledger.create({
                description: `Pigmy Collection from ${item.holder_name}`,
                type: 'PIGMY_PAYMENT', 
                amount: item.total_amount,
                reference_id: `PIGMY-${session_id}`,
                customer_id: customerId, 
                created_by: created_by
            }, { transaction: t });
        }
        // ---- Create ONE Ledger Entry for the Agent's Collection ----
        // Calculate the total of the file (which we already validated matches the amount)
        const totalCollection = tempData.reduce((sum, item) => sum + parseFloat(item.total_amount), 0);
        
        // Get the agent's name for a clean description (Optional, but looks better)
        const Agent = require('../../models/pigmyModel/agentModel');
        const agent = await Agent.findByPk(agent_id, { transaction: t });
        const agentName = agent ? `${agent.first_name} ${agent.last_name}` : agent_code;

        // await Ledger.create({
        //     description: `Pigmy Cash Collected by Agent ${agentName} (Code: ${agent_code})`,
        //     type: 'INFLOW',
        //     amount: totalCollection,
        //     reference_id: `PIGMY-${session_id}`,
        //     customer_id: null, // Null because this is from the Agent, not a single customer
        //     created_by: created_by
        // }, { transaction: t });
   await Ledger.create({
            description: `Pigmy Cash Collected by Agent ${agentName} (Code: ${agent_code})`,
            type: 'AGENT_COLLECTION', // 👈 New custom type
            amount: 0.00,             // 👈 Force amount to 0 so it doesn't affect total cash
            reference_id: `PIGMY-${session_id}`,
            customer_id: null,
            created_by: created_by
        }, { transaction: t });


        // ---- Record the import (blocks re-import) ----
        await AgentTracking.create({
            agent_id,
            agent_code,
            file_imported_date,
            amount
        }, { transaction: t });

        // ---- Cleanup ----
        await TempPigmy.destroy({ where: { session_id }, transaction: t });

        await t.commit();
        res.json({ success: true, message: 'Voucher created and posted successfully' });
    } catch (error) {
        await t.rollback();
        console.error('submitVoucher error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};