const express = require('express');
const router = express.Router();
const agentController = require('../controllers/pigmyController/agentController');
const importController = require('../controllers/pigmyController/importController');

// 👇 ADD THIS LINE
router.post('/agents', agentController.createAgent);

// Export Routes
router.get('/agents', agentController.getAllAgents);
router.get('/accounts/:agent_id', agentController.getAccountsForExport);
router.put('/agents/:id', agentController.updateAgent);
router.delete('/agents/:id', agentController.deleteAgent);
router.get('/agents/:agent_id/ledger', agentController.getAgentLedger);
router.post('/agents/deposit', agentController.depositAgentCash); 
router.get('/reports/daily', agentController.getDailyCollectionReport);

// Import Routes
router.post('/import/temp', importController.uploadTempData);
router.put('/import/temp/:id', importController.updateTempAmount);
router.delete('/import/temp/:session_id', importController.deleteTempData);
router.post('/import/submit', importController.submitVoucher);

module.exports = router;