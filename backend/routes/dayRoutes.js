const express = require('express');
const router = express.Router();
const dayController = require('../controllers/dayController');
const holidayController = require('../controllers/holidayController');

// Day open/close
router.get('/status', dayController.getDayStatus); 
// 👇 NEW: check if a date is a holiday or weekly off
router.get('/check-date/:date', async (req, res) => {
    try {
        const result = await holidayController.isHoliday(req.params.date);
        res.json({ success: true, ...result });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
router.post('/open', dayController.openDay);
router.post('/close', dayController.closeDay);

// Holidays
router.get('/holidays', holidayController.getAllHolidays);
router.post('/holidays', holidayController.addHoliday);
router.delete('/holidays/:id', holidayController.deleteHoliday);

// Weekly Off
router.get('/weekly-off', holidayController.getAllWeeklyOffs);
router.post('/weekly-off', holidayController.addWeeklyOff);
router.delete('/weekly-off/:id', holidayController.deleteWeeklyOff);

module.exports = router;