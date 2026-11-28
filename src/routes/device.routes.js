const express = require('express');
const router = express.Router();
const deviceController = require('../controllers/device.controller');
const { validateApiKey } = require('../middlewares/apiKey.middleware');
const { authenticateToken } = require('../middlewares/auth.middleware');

router.get('/', deviceController.getDevices);
router.get('/:deviceId/usage-history', deviceController.getUsageHistory);
router.post('/:deviceId/data-usage', deviceController.updateDataUsage);
router.post('/:deviceId/app-usage', deviceController.updateAppUsage);
router.get('/:deviceId/timeline-sessions', deviceController.getTimelineSessions);
router.post('/:deviceId/timeline-sessions', deviceController.updateTimelineSessions);
router.post('/:deviceId/fcm-token', deviceController.registerFcmToken);
router.post('/:deviceId/command', validateApiKey, authenticateToken, deviceController.sendDeviceCommand);
router.post('/:deviceId/doodle', deviceController.sendDoodle);
router.get('/doodle/:doodleId', deviceController.getDoodleById);

module.exports = router;
