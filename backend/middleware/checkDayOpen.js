const DayStatus = require('../models/DayStatus');

// Only these prefixes are protected (transaction modules)
const PROTECTED_PREFIXES = [
    '/api/sales',
    '/api/purchases',
    '/api/ledgers/collect-payment',
    '/api/ledgers/pay-supplier',
    '/api/pigmy/import',
    '/api/pigmy/agents/deposit',
];

// Only block write operations
const WRITE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

module.exports = async (req, res, next) => {
    try {
        // 1. GET requests always allowed
        if (!WRITE_METHODS.includes(req.method)) return next();

        // 2. Skip routes not in the protected list
        const isProtected = PROTECTED_PREFIXES.some(prefix => req.path.startsWith(prefix));
        if (!isProtected) return next();

        // 3. Never block day open / close
        if (req.path === '/api/day/open' || req.path === '/api/day/close') return next();

        // 4. Check day status
        const latest = await DayStatus.findOne({ order: [['id', 'DESC']] });

        if (!latest || !latest.is_open) {
            return res.status(400).json({
                success: false,
                message: "Operation blocked: The business day is closed. Please open the day first."
            });
        }

        next();
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to verify day status" });
    }
};