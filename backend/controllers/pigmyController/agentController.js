const Agent = require('../../models/pigmyModel/agentModel');
const Customer = require('../../models/mastersModel/customerModel');
const { Op } = require('sequelize');
const Ledger = require('../../models/ledgerModel');
const AgentTracking = require('../../models/pigmyModel/agentTrackingModel');
const sequelize = require('../../config/database');
const TempPigmy = require('../../models/pigmyModel/tempPigmyModel'); 

// 1. Get all active agents
exports.getAllAgents = async (req, res) => {
    try {
        const { user_id } = req.query; // Get user_id from URL

        let whereClause = { status: 'active' };
        
        // If a user_id is provided, only show agents created by them
        if (user_id && user_id !== '0') {
            whereClause.created_by = user_id;
        }

        const agents = await Agent.findAll({
            where: whereClause,
            order: [['agent_code', 'ASC']]
        });
        res.json({ success: true, data: agents });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 2. Get customers for one agent (for export)
// exports.getAccountsForExport = async (req, res) => {
//     try {
//         const { agent_id } = req.params;
//         const { user_id } = req.query; // 👈 Get the user_id from the URL

//         // Base filter: Must have a balance
//         let whereClause = { outstanding_balance: { [Op.gt]: 0 } };

//         // 👇 DATA ISOLATION: Only get customers created by this admin 👇
//         if (user_id && user_id !== '0') {
//             whereClause.created_by = user_id;
//         }

//         // If the customer model has agent_id, filter by that too
//         if (Customer.rawAttributes.agent_id) {
//             whereClause[Op.or] = [
//                 { agent_id: Number(agent_id) },
//                 { agent_id: null }
//             ];
//         }

//         const customers = await Customer.findAll({
//             where: whereClause,
//             order: [['id', 'ASC']]
//         });

//         const formattedAccounts = customers.map(cust => ({
//             account_no: String(cust.id).padStart(6, '0'),
//             customer_name: cust.name,
//             balance: parseFloat(cust.outstanding_balance)
//         }));

//         res.json({
//             success: true,
//             totalAccounts: formattedAccounts.length,
//             data: formattedAccounts
//         });
//     } catch (error) {
//         res.status(500).json({ success: false, message: error.message });
//     }
// };
exports.getAccountsForExport = async (req, res) => {
    try {
        const { agent_id } = req.params;
        const { user_id } = req.query; 

        // Base filter: Must have an outstanding balance > 0
        let whereClause = { outstanding_balance: { [Op.gt]: 0 } };

        // Filter by logged-in Admin (Data Isolation)
        if (user_id && user_id !== '0') {
            whereClause.created_by = user_id;
        }

        // 👇 THE FIX: Strictly filter by the selected agent 👇
        whereClause.agent_id = Number(agent_id); 

        const customers = await Customer.findAll({
            where: whereClause,
            order: [['id', 'ASC']]
        });

        const formattedAccounts = customers.map(cust => ({
            account_no: String(cust.id).padStart(6, '0'),
            customer_name: cust.name,
            balance: parseFloat(cust.outstanding_balance)
        }));

        res.json({
            success: true,
            totalAccounts: formattedAccounts.length,
            data: formattedAccounts
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};




// 3. Create a new agent (for Postman testing)
exports.createAgent = async (req, res) => {
    try {
        const Agent = require('../../models/pigmyModel/agentModel');
        const newAgent = await Agent.create(req.body);
        res.status(201).json({ success: true, message: 'Agent created successfully', data: newAgent });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};  


// Update an agent
exports.updateAgent = async (req, res) => {
    try {
        const { id } = req.params;
        const agent = await Agent.findByPk(id);
        if (!agent) return res.status(404).json({ success: false, message: 'Agent not found' });
        
        await agent.update(req.body);
        res.json({ success: true, message: 'Agent updated', data: agent });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// Delete an agent
exports.deleteAgent = async (req, res) => {
    try {
        const { id } = req.params;
        const agent = await Agent.findByPk(id);
        if (!agent) return res.status(404).json({ success: false, message: 'Agent not found' });
        
        await agent.destroy();
        res.json({ success: true, message: 'Agent deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};   



exports.getAgentLedger = async (req, res) => {
    try {
        const { agent_id } = req.params;

        // 1. Get Collections (CREDIT)
        const collections = await AgentTracking.findAll({
            where: { agent_id },
            order: [['createdAt', 'DESC']]
        });

        // 2. Get Deposits (DEBIT)
        const deposits = await Ledger.findAll({
            where: { 
                reference_id: { [Op.like]: `AGENT-DEP-${agent_id}-%` } 
            },
            order: [['createdAt', 'DESC']]
        });

        res.json({
            success: true,
            data: {
                collections,
                deposits
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};


exports.depositAgentCash = async (req, res) => {
    try {
        const { agent_id, amount, user_id, agent_name } = req.body; // We need the agent_name

        await Ledger.create({
            description: `Cash Deposited by Agent ${agent_name || agent_id}`, // 👈 Look at this!
            type: 'INFLOW', // Money coming into the store from the agent
            amount: amount,
            reference_id: `AGENT-DEP-${agent_id}-${Date.now()}`,
            customer_id: null,
            created_by: user_id
        });

        res.json({ success: true, message: 'Cash deposited successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};   



exports.getDailyCollectionReport = async (req, res) => {
    try {
        const { from, to, agent_id } = req.query;
        
        // 1. Build the base query for Ledger (only Pigmy Payments)
        let whereClause = { 
            type: 'PIGMY_PAYMENT',
            customer_id: { [Op.ne]: null } // Ensure it's linked to a customer
        };

        // Date Filters
        if (from && to) {
            whereClause.createdAt = { 
                [Op.between]: [
                    new Date(`${from}T00:00:00.000Z`), 
                    new Date(`${to}T23:59:59.999Z`)
                ] 
            };
        }

        // 2. Fetch the Ledger entries
        const ledgerEntries = await Ledger.findAll({
            where: whereClause,
            order: [['createdAt', 'DESC']]
        });

        // 3. Build the final report by joining data manually (safer than SQL JOIN)
        const reportData = [];

        for (const entry of ledgerEntries) {
            // Get customer name
            const customer = await Customer.findByPk(entry.customer_id);
            
            // Find the AgentTracking record that matches this session
            // We extract the session from the reference_id (e.g., "PIGMY-abc123")
            const sessionId = entry.reference_id.replace('PIGMY-', '');
            
            // NOTE: If you saved the session_id in AgentTracking, you could query it directly.
            // Since we didn't, we find the tracking record created at the exact same time
            // (or we can just fetch the agent if the user is filtering by one)
            
            // Better approach: Fetch tracking record by checking the timestamp +/- 5 seconds
            const tracking = await AgentTracking.findOne({
                where: {
                    createdAt: {
                        [Op.between]: [
                            new Date(entry.createdAt.getTime() - 5000), // 5 seconds before
                            new Date(entry.createdAt.getTime() + 5000)  // 5 seconds after
                        ]
                    }
                }
            });

            // Get agent details (if tracking exists)
            let agentName = 'Unknown Agent';
            let agentCode = '-';
            let agentId = null;
            
            if (tracking) {
                agentId = tracking.agent_id;
                agentCode = tracking.agent_code;
                const agent = await Agent.findByPk(tracking.agent_id);
                if (agent) agentName = `${agent.first_name} ${agent.last_name}`;
            }

            // Filter by Agent (if requested)
            if (agent_id && agent_id !== 'all' && agentId !== parseInt(agent_id)) {
                continue; // Skip if not the requested agent
            }

            reportData.push({
                id: entry.id,
                date: entry.createdAt,
                customer_name: customer ? customer.name : 'Unknown Customer',
                description: entry.description,
                amount: entry.amount,
                agent_name: agentName,
                agent_code: agentCode
            });
        }

        res.json({ success: true, data: reportData });

    } catch (error) {
        console.error("Daily Report Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};
