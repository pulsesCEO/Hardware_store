const DayStatus = require('../models/DayStatus');
const holidayController = require('./holidayController'); // 👈 NEW

// 1. Get current day status
exports.getDayStatus = async (req, res) => {
    try {
        const status = await DayStatus.findOne({ order: [['id', 'DESC']] });

        if (!status) {
            return res.json({ success: true, is_open: false, business_date: null });
        }
        res.json({ success: true, is_open: status.is_open, business_date: status.business_date });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 2. Open the day
exports.openDay = async (req, res) => {
    try {
        const { user_id, business_date } = req.body;
        const dateStr = business_date || new Date().toISOString().split('T')[0];

        // 👇 NEW: Block if the date is a holiday or weekly off
        const check = await holidayController.isHoliday(dateStr);
        if (check.isHoliday) {
            return res.status(400).json({
                success: false,
                message: `Cannot open day on ${dateStr}: ${check.reason}`
            });
        }

        // Check if the day is already open
        const latest = await DayStatus.findOne({ order: [['id', 'DESC']] });
        if (latest && latest.is_open) {
            return res.status(400).json({ success: false, message: 'Day is already open!' });
        }

        await DayStatus.create({
            business_date: dateStr,
            is_open: true,
            opened_by: user_id,
            opened_at: new Date()
        });

        res.json({ success: true, message: 'Business Day opened successfully!' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 3. Close the day
exports.closeDay = async (req, res) => {
    try {
        const { user_id } = req.body;
        const latest = await DayStatus.findOne({ order: [['id', 'DESC']] });

        if (!latest || !latest.is_open) {
            return res.status(400).json({ success: false, message: 'Day is already closed!' });
        }

        await latest.update({
            is_open: false,
            closed_by: user_id,
            closed_at: new Date()
        });

        res.json({ success: true, message: 'Business Day closed successfully!' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};