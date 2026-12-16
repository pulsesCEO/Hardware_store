const { Op } = require('sequelize');
const Holiday = require('../models/holidayModel');
const WeeklyOff = require('../models/weeklyOffModel');

// ======================================================
// 1. HOLIDAYS
// ======================================================

// GET /api/day/holidays  — list all holidays (upcoming first)
exports.getAllHolidays = async (req, res) => {
    try {
        const holidays = await Holiday.findAll({
            order: [['date', 'ASC']]
        });
        res.json({ success: true, data: holidays });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// POST /api/day/holidays — add a holiday
exports.addHoliday = async (req, res) => {
    try {
        const { date, description, user_id } = req.body;

        if (!date || !description) {
            return res.status(400).json({ success: false, message: 'Date and description are required.' });
        }

        const existing = await Holiday.findOne({ where: { date } });
        if (existing) {
            return res.status(400).json({ success: false, message: 'A holiday is already set for this date.' });
        }

        const holiday = await Holiday.create({
            date,
            description,
            created_by: user_id || null
        });

        res.status(201).json({ success: true, data: holiday, message: 'Holiday added successfully.' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// DELETE /api/day/holidays/:id
exports.deleteHoliday = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await Holiday.destroy({ where: { id } });

        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Holiday not found.' });
        }
        res.json({ success: true, message: 'Holiday removed.' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ======================================================
// 2. WEEKLY OFF
// ======================================================

// GET /api/day/weekly-off — list all weekly offs
exports.getAllWeeklyOffs = async (req, res) => {
    try {
        const offs = await WeeklyOff.findAll({ order: [['day_of_week', 'ASC']] });
        res.json({ success: true, data: offs });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// POST /api/day/weekly-off — add weekly off (body: { day_of_week, description })
exports.addWeeklyOff = async (req, res) => {
    try {
        const { day_of_week, description, user_id } = req.body;

        if (day_of_week === undefined || day_of_week === null || day_of_week < 0 || day_of_week > 6) {
            return res.status(400).json({ success: false, message: 'day_of_week must be between 0 (Sunday) and 6 (Saturday).' });
        }

        const existing = await WeeklyOff.findOne({ where: { day_of_week } });
        if (existing) {
            return res.status(400).json({ success: false, message: 'This day is already marked as weekly off.' });
        }

        const off = await WeeklyOff.create({
            day_of_week,
            description: description || null,
            created_by: user_id || null
        });

        res.status(201).json({ success: true, data: off, message: 'Weekly off added successfully.' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// DELETE /api/day/weekly-off/:id
exports.deleteWeeklyOff = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await WeeklyOff.destroy({ where: { id } });

        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Weekly off not found.' });
        }
        res.json({ success: true, message: 'Weekly off removed.' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ======================================================
// 3. HELPER — is the given date a holiday or weekly off?
// ======================================================
// Can be used by the day-open controller to block opening on holidays/weekly offs.

exports.isHoliday = async (dateStr) => {
    // dateStr is 'YYYY-MM-DD'
    const holiday = await Holiday.findOne({ where: { date: dateStr } });
    if (holiday) return { isHoliday: true, reason: `Holiday: ${holiday.description}` };

    // Day of week (0 = Sunday ... 6 = Saturday)
    const dayOfWeek = new Date(dateStr).getDay();
    const weekly = await WeeklyOff.findOne({ where: { day_of_week: dayOfWeek } });

    if (weekly) {
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return { isHoliday: true, reason: `Weekly Off: ${dayNames[dayOfWeek]}` };
    }

    return { isHoliday: false };
};