const mongoose = require('mongoose');

const appUsageSchema = new mongoose.Schema(
  {
    packageName: { type: String, default: '' },
    appName: { type: String, default: '' },
    foregroundTimeMs: { type: Number, default: 0 },
    serviceRunningTimeMs: { type: Number, default: 0 },
    lastTimeUsed: { type: Date, default: null }
  },
  { _id: false }
);

const deviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    name: {
      type: String,
      default: ''
    },
    brand: {
      type: String,
      default: ''
    },
    model: {
      type: String,
      default: ''
    },
    osVersion: {
      type: String,
      default: ''
    },
    firstSeen: {
      type: Date,
      default: Date.now
    },
    lastSeen: {
      type: Date,
      default: Date.now,
      index: true
    },
    totalCount: {
      type: Number,
      default: 0
    },
    dataUsage: {
      mobileBytes: { type: Number, default: 0 },
      wifiBytes: { type: Number, default: 0 },
      totalBytes: { type: Number, default: 0 },
      lastUpdated: { type: Date, default: null }
    },
    appUsage: [appUsageSchema],
    fcmToken: {
      type: String,
      default: ''
    },
    fcmUpdatedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    },
    toObject: {
      transform: (doc, ret) => {
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

deviceSchema.index({ lastSeen: -1 });

const Device = mongoose.models.Device || mongoose.model('Device', deviceSchema);

module.exports = Device;
