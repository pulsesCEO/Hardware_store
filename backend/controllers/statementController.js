const Invoice = require('../models/salesModel/invoiceModel');
const Purchase = require('../models/salesModel/purchaseModel');
const Supplier = require('../models/mastersModel/supplierModel');
const Ledger = require('../models/ledgerModel');
const { Op } = require('sequelize');

// 1. CUSTOMER STATEMENT (Sundry Debtors)
exports.getCustomerStatement = async (req, res) => {
    try {
        const { customerId } = req.params;
        const { from, to } = req.query;

        // Safer Date Range (Start of day to End of day in UTC)
        const startDate = new Date(`${from}T00:00:00.000Z`);
        const endDate = new Date(`${to}T23:59:59.999Z`);

        // Fetch Invoices (Debits)
        const invoices = await Invoice.findAll({
            where: {
                customer_id: parseInt(customerId),
                status: 'Unpaid', 
                createdAt: { [Op.between]: [startDate, endDate] }
            }
        });

        // Fetch Payments (Credits)
                // Fetch Payments (Credits)
        const payments = await Ledger.findAll({
            where: {
                customer_id: parseInt(customerId),
                [Op.or]: [
                    { description: { [Op.like]: 'Payment collected%' } },
                    { type: 'PIGMY_PAYMENT' } // 👈 ADD THIS LINE
                ],
                createdAt: { [Op.between]: [startDate, endDate] }
            }
        });

        let transactions = [];
        invoices.forEach(inv => transactions.push({ date: inv.createdAt, reference: inv.invoice_no, particulars: 'Sale Invoice', debit: Number(inv.total_amount), credit: 0 }));
              payments.forEach(pay => {
            const isPigmy = pay.type === 'PIGMY_PAYMENT';
            transactions.push({ 
                date: pay.createdAt, 
                reference: pay.reference_id, 
                particulars: isPigmy ? 'Pigmy Agent Collection' : 'Payment Received', 
                debit: 0, 
                credit: Number(pay.amount) 
            });
        });
        // transactions.sort((a, b) => new Date(a.date) - new Date(b.date)); 
                transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

        let totalDebit = 0, totalCredit = 0, runningBalance = 0;
        transactions = transactions.map(t => {
            totalDebit += t.debit;
            totalCredit += t.credit;
            runningBalance += (t.debit - t.credit);
            return { ...t, balance: runningBalance };
        });

        res.json({ totalDebit, totalCredit, grandTotal: runningBalance, transactions });
    } catch (error) {
        console.error("Customer Statement Error:", error);
        res.status(500).json({ error: "Failed to fetch customer statement" });
    }
};

// 2. SUPPLIER STATEMENT (Sundry Creditors)
// 2. SUPPLIER STATEMENT (Sundry Creditors)
// exports.getSupplierStatement = async (req, res) => {
//     try {
//         const { supplierId } = req.params;
//         const { from, to } = req.query;

//         // 1. Build the base filters
//         let purchaseWhere = {
//             supplier_id: parseInt(supplierId),
//             payment_status: 'Unpaid' // 👈 Only fetch Credit purchases (Unpaid)
//         };

//         let paymentWhere = {
//             reference_id: `SUPP-${supplierId}`, 
//             description: { [Op.like]: 'Payment made to%' }
//         };

//         // 2. Only apply date filter if BOTH dates exist
//         if (from && to) {
//             const startDate = new Date(`${from}T00:00:00.000Z`);
//             const endDate = new Date(`${to}T23:59:59.999Z`);
            
//             // Check if dates are valid before applying
//             if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
//                 purchaseWhere.createdAt = { [Op.between]: [startDate, endDate] };
//                 paymentWhere.createdAt = { [Op.between]: [startDate, endDate] };
//             }
//         }

//         // 3. Fetch Data
//         const purchases = await Purchase.findAll({ where: purchaseWhere });
//         const payments = await Ledger.findAll({ where: paymentWhere });

//         // Debug Logs
//         console.log(`📊 Supplier Statement for ID: ${supplierId}`);
//         console.log(`📅 Date Range: ${from} to ${to}`);
//         console.log(`📦 Credit Purchases Found: ${purchases.length}`);
//         console.log(`💸 Payments Found: ${payments.length}`);

//         let transactions = [];
//         purchases.forEach(pur => transactions.push({ date: pur.createdAt, reference: pur.purchase_no, particulars: 'Purchase Invoice', debit: Number(pur.total_amount), credit: 0 }));
//         payments.forEach(pay => transactions.push({ date: pay.createdAt, reference: pay.reference_id, particulars: 'Payment Made', debit: 0, credit: Number(pay.amount) }));

//         transactions.sort((a, b) => new Date(a.date) - new Date(b.date));

//         let totalDebit = 0, totalCredit = 0, runningBalance = 0;
//         transactions = transactions.map(t => {
//             totalDebit += t.debit;
//             totalCredit += t.credit;
//             runningBalance += (t.debit - t.credit); 
//             return { ...t, balance: runningBalance };
//         });

//         res.json({ totalDebit, totalCredit, grandTotal: runningBalance, transactions });
//     } catch (error) {
//         console.error("Supplier Statement Error:", error);
//         res.status(500).json({ error: "Failed to fetch supplier statement" });
//     }
// }; 

// 2. SUPPLIER STATEMENT (Sundry Creditors) 

// 2. SUPPLIER STATEMENT (Sundry Creditors)
exports.getSupplierStatement = async (req, res) => {
    try {
        const { supplierId } = req.params;
        const { from, to } = req.query;

        // 1. Get the actual current balance from the database
        const supplier = await Supplier.findByPk(supplierId);
        if (!supplier) return res.status(404).json({ error: "Supplier not found" });
        const currentBalance = Number(supplier.outstanding_balance);

        let purchaseWhere = { supplier_id: parseInt(supplierId), payment_status: 'Unpaid' };
        let paymentWhere = { reference_id: `SUPP-${supplierId}`, description: { [Op.like]: 'Payment made to%' } };

        if (from && to) {
            const startDate = new Date(`${from}T00:00:00.000Z`);
            const endDate = new Date(`${to}T23:59:59.999Z`);
            
            if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
                purchaseWhere.createdAt = { [Op.between]: [startDate, endDate] };
                paymentWhere.createdAt = { [Op.between]: [startDate, endDate] };
            }
        }

        // 2. Fetch transactions ONLY for the selected date range
        const purchases = await Purchase.findAll({ where: purchaseWhere });
        const payments = await Ledger.findAll({ where: paymentWhere });

        let transactions = [];
        purchases.forEach(pur => transactions.push({ date: pur.createdAt, reference: pur.purchase_no, particulars: 'Purchase Invoice', debit: Number(pur.total_amount), credit: 0 }));
        payments.forEach(pay => transactions.push({ date: pay.createdAt, reference: pay.reference_id, particulars: 'Payment Made', debit: 0, credit: Number(pay.amount) }));

        transactions.sort((a, b) => new Date(a.date) - new Date(b.date));

        let totalDebit = 0, totalCredit = 0;
        transactions.forEach(t => {
            totalDebit += t.debit;
            totalCredit += t.credit;
        });

        // 3. Calculate the Opening Balance backwards!
        // Formula: Opening = Current DB Balance - (Total Debits in range) + (Total Credits in range)
        let netChangeInRange = totalDebit - totalCredit;
        let openingBalance = currentBalance - netChangeInRange;

        // 4. Calculate running balance starting from the Opening Balance
        let runningBalance = openingBalance;
        transactions = transactions.map(t => {
            runningBalance += (t.debit - t.credit); 
            return { ...t, balance: runningBalance };
        });

        console.log(`📊 Statement for ${supplier.company_name}`);
        console.log(`💰 Current DB Balance: ${currentBalance}`);
        console.log(`⚖️ Calculated Opening Balance: ${openingBalance}`);

        res.json({ 
            totalDebit, 
            totalCredit, 
            grandTotal: currentBalance, // 👈 Now the statement Grand Total MATCHES the Ledger page exactly!
            openingBalance, 
            transactions 
        });
    } catch (error) {
        console.error("Supplier Statement Error:", error);
        res.status(500).json({ error: "Failed to fetch supplier statement" });
    }
};