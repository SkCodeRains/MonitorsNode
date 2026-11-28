const deviceService = require('../services/device.service');
const deviceRepository = require('../repositories/device.repository');
const fcmService = require('../services/fcm.service');
const Doodle = require('../models/doodle.model');
const { connectDB } = require('../config/db');
const { asyncHandler } = require('../utils/asyncHandler');

const getDevices = asyncHandler(async (req, res) => {
  const devices = await deviceService.getAllDevices();
  return res.status(200).json({
    success: true,
    count: devices.length,
    devices
  });
});

const updateDataUsage = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const { mobileBytes, wifiBytes, totalBytes, timestamp } = req.body;

  if (!deviceId) {
    return res.status(400).json({ success: false, message: 'Device ID is required' });
  }

  const updatedDevice = await deviceRepository.updateDataUsage(deviceId, {
    mobileBytes,
    wifiBytes,
    totalBytes,
    timestamp
  });

  return res.status(200).json({
    success: true,
    message: 'Data usage updated successfully',
    dataUsage: updatedDevice?.dataUsage || null
  });
});

const updateAppUsage = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const { apps } = req.body;

  if (!deviceId) {
    return res.status(400).json({ success: false, message: 'Device ID is required' });
  }

  const updatedDevice = await deviceRepository.updateAppUsage(deviceId, apps || []);

  return res.status(200).json({
    success: true,
    message: 'App usage updated successfully',
    count: updatedDevice?.appUsage?.length || 0,
    appUsage: updatedDevice?.appUsage || []
  });
});

const getUsageHistory = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const { days = 7 } = req.query;

  const history = await deviceRepository.getUsageHistory(deviceId, days);
  return res.status(200).json({
    success: true,
    deviceId,
    count: history.length,
    history
  });
});

const updateTimelineSessions = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const { date, totalScreenTimeSeconds, totalUnlocks, sessions } = req.body;

  if (!deviceId) {
    return res.status(400).json({ success: false, message: 'Device ID is required' });
  }

  const updated = await deviceRepository.updateTimelineSessions(deviceId, {
    date,
    totalScreenTimeSeconds,
    totalUnlocks,
    sessions
  });

  return res.status(200).json({
    success: true,
    message: 'Timeline sessions updated successfully',
    sessionCount: updated?.sessions?.length || 0,
    data: updated
  });
});

const getTimelineSessions = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const { date } = req.query;

  const data = await deviceRepository.getTimelineSessions(deviceId, date);
  return res.status(200).json({
    success: true,
    deviceId,
    date: date || new Date().toISOString().slice(0, 10),
    data: data || {
      totalScreenTimeSeconds: 0,
      totalUnlocks: 0,
      sessions: []
    }
  });
});

const registerFcmToken = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const { fcmToken } = req.body || {};

  if (!deviceId) {
    return res.status(400).json({ success: false, message: 'Device ID is required' });
  }
  if (!fcmToken || typeof fcmToken !== 'string') {
    return res.status(400).json({ success: false, message: 'fcmToken is required' });
  }

  await deviceRepository.updateFcmToken(deviceId, fcmToken);
  return res.status(200).json({
    success: true,
    message: 'FCM token registered successfully',
    deviceId
  });
});

const sendDeviceCommand = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const {
    action,
    songUrl = '',
    songTitle = 'Wedding Memory',
    volumePercent = 75,
    loop = false,
    respectCall = true
  } = req.body || {};

  if (!deviceId || deviceId === 'OTHER' || deviceId === 'ALL') {
    return res.status(400).json({
      success: false,
      message: 'Please select a specific connected phone tab first.'
    });
  }

  const allowedActions = ['PLAY_SONG', 'STOP_SONG', 'SYNC_USAGE', 'SYNC_EXCLUSIONS', 'PING'];
  const cleanAction = String(action || '').trim().toUpperCase();
  if (!allowedActions.includes(cleanAction)) {
    return res.status(400).json({
      success: false,
      message: `Invalid command action. Allowed: ${allowedActions.join(', ')}`
    });
  }

  const token = await deviceRepository.getFcmToken(deviceId);
  if (!token) {
    return res.status(404).json({
      success: false,
      message: `Device "${deviceId}" has not registered an FCM push token yet. Open the app on the phone once with internet.`
    });
  }

  const result = await fcmService.sendCommandToToken(token, {
    action: cleanAction,
    songUrl: String(songUrl || '').trim(),
    songTitle: String(songTitle || 'Wedding Memory').trim(),
    volumePercent: Number(volumePercent) || 75,
    loop: Boolean(loop),
    respectCall: Boolean(respectCall)
  });

  if (!result.success) {
    if (result.unregistered) {
      await deviceRepository.updateFcmToken(deviceId, '');
    }
    return res.status(502).json({
      success: false,
      message: result.error || 'Failed to deliver FCM push command to device'
    });
  }

  return res.status(200).json({
    success: true,
    message: `Command ${cleanAction} pushed to ${deviceId}`,
    messageId: result.messageId
  });
});

const sendDoodle = asyncHandler(async (req, res) => {
  const { deviceId } = req.params; // targetDeviceId
  const {
    senderDeviceId = '',
    senderName = 'MyLove',
    note = '',
    pages = []
  } = req.body || {};

  if (!deviceId || deviceId === 'OTHER' || deviceId === 'ALL') {
    return res.status(400).json({
      success: false,
      message: 'Please select a valid target phone (Motorola or Vivo).'
    });
  }

  const sanitizedPages = Array.isArray(pages)
    ? pages
        .map((p, idx) => ({
          pageIndex: Number.isFinite(p?.pageIndex) ? p.pageIndex : idx,
          strokes: Array.isArray(p?.strokes)
            ? p.strokes
                .filter((s) => Array.isArray(s?.points) && s.points.length > 0)
                .map((s) => ({
                  color: String(s.color || '#F43F5E'),
                  width: Number(s.width) || 6,
                  points: s.points.map((pt) => ({
                    x: Math.max(0, Math.min(1, Number(pt.x) || 0)),
                    y: Math.max(0, Math.min(1, Number(pt.y) || 0))
                  }))
                }))
            : []
        }))
        .filter((p) => p.strokes.length > 0)
    : [];

  const cleanNote = String(note || '').trim();
  if (sanitizedPages.length === 0 && !cleanNote) {
    return res.status(400).json({
      success: false,
      message: 'Draw something or add a short note before sending.'
    });
  }

  const cleanTargetId = String(deviceId).trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const cleanSenderId = String(senderDeviceId || req.headers['x-device-id'] || 'website').trim();
  const cleanSenderName = String(senderName || req.headers['x-device-name'] || 'MyLove').trim();

  await connectDB();
  const saved = await Doodle.create({
    senderDeviceId: cleanSenderId,
    senderName: cleanSenderName,
    targetDeviceId: cleanTargetId,
    note: cleanNote,
    pages: sanitizedPages
  });

  const token = await deviceRepository.getFcmToken(cleanTargetId);
  if (!token) {
    return res.status(200).json({
      success: true,
      pushed: false,
      doodleId: String(saved._id),
      message: `Drawing saved, but "${cleanTargetId}" has not registered its FCM push token yet.`
    });
  }

  const pushRes = await fcmService.sendCommandToToken(token, {
    action: 'SHOW_DOODLE',
    doodleId: String(saved._id),
    senderDeviceId: cleanSenderId,
    senderName: cleanSenderName,
    note: cleanNote,
    pageCount: sanitizedPages.length
  });

  if (!pushRes.success && pushRes.unregistered) {
    await deviceRepository.updateFcmToken(cleanTargetId, '');
  }

  return res.status(200).json({
    success: true,
    pushed: pushRes.success,
    doodleId: String(saved._id),
    messageId: pushRes.messageId || null,
    message: pushRes.success
      ? `Doodle sent to ${cleanTargetId}!`
      : (pushRes.error || 'Doodle saved but push delivery failed')
  });
});

const getDoodleById = asyncHandler(async (req, res) => {
  const { doodleId } = req.params;
  if (!doodleId) {
    return res.status(400).json({ success: false, message: 'doodleId is required' });
  }
  await connectDB();
  const doodle = await Doodle.findById(doodleId).lean();
  if (!doodle) {
    return res.status(404).json({ success: false, message: 'Doodle not found' });
  }
  return res.status(200).json({
    success: true,
    doodle: {
      id: String(doodle._id),
      senderDeviceId: doodle.senderDeviceId,
      senderName: doodle.senderName,
      targetDeviceId: doodle.targetDeviceId,
      note: doodle.note || '',
      pages: doodle.pages || [],
      createdAt: doodle.createdAt
    }
  });
});

module.exports = {
  getDevices,
  updateDataUsage,
  updateAppUsage,
  getUsageHistory,
  updateTimelineSessions,
  getTimelineSessions,
  registerFcmToken,
  sendDeviceCommand,
  sendDoodle,
  getDoodleById
};
