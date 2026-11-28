const path = require('path');
const fs = require('fs');
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getMessaging } = require('firebase-admin/messaging');

let isInitialized = false;
let initError = null;

function ensureFirebaseInitialized() {
  if (isInitialized && getApps().length > 0) {
    return true;
  }

  try {
    let serviceAccount = null;

    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } else {
      const localPath = path.join(__dirname, '..', '..', 'firebase-service-account.json');
      if (fs.existsSync(localPath)) {
        serviceAccount = JSON.parse(fs.readFileSync(localPath, 'utf8'));
      }
    }

    if (!serviceAccount) {
      initError = 'Missing FIREBASE_SERVICE_ACCOUNT env var or firebase-service-account.json';
      return false;
    }

    if (getApps().length === 0) {
      initializeApp({
        credential: cert(serviceAccount)
      });
    }

    isInitialized = true;
    initError = null;
    console.log(`[FCM] Initialized Firebase Admin SDK for project: ${serviceAccount.project_id}`);
    return true;
  } catch (err) {
    initError = err.message;
    console.error('[FCM] Failed to initialize Firebase Admin SDK:', err.message);
    return false;
  }
}

/**
 * Sends a high-priority data push message to a specific Android device token.
 * High priority ensures Android wakes up FirebaseMessagingService even in Doze/locked state.
 */
async function sendCommandToToken(fcmToken, commandPayload = {}) {
  if (!fcmToken) {
    return { success: false, error: 'Device has no registered FCM token yet. Open the app on the phone once with internet.' };
  }

  if (!ensureFirebaseInitialized()) {
    return { success: false, error: initError || 'Firebase Admin SDK not configured' };
  }

  // FCM data maps require string values for every key
  const stringData = {};
  for (const [key, val] of Object.entries(commandPayload)) {
    if (val !== undefined && val !== null) {
      stringData[key] = String(val);
    }
  }
  stringData.sentAt = String(Date.now());

  try {
    const messageId = await getMessaging().send({
      token: fcmToken,
      data: stringData,
      android: {
        priority: 'high',
        ttl: 120 * 1000
      }
    });

    console.log(`[FCM] Sent command "${stringData.action}" -> messageId=${messageId}`);
    return { success: true, messageId };
  } catch (err) {
    console.error('[FCM] Push error:', err.code || '', err.message);
    const isUnregistered =
      err.code === 'messaging/registration-token-not-registered' ||
      err.code === 'messaging/invalid-registration-token';
    return {
      success: false,
      unregistered: isUnregistered,
      error: err.message
    };
  }
}

module.exports = {
  ensureFirebaseInitialized,
  sendCommandToToken
};
