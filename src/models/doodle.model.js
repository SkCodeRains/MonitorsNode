const mongoose = require('mongoose');

const strokePointSchema = new mongoose.Schema(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true }
  },
  { _id: false }
);

const strokeSchema = new mongoose.Schema(
  {
    color: { type: String, default: '#F43F5E' },
    width: { type: Number, default: 6 },
    points: [strokePointSchema]
  },
  { _id: false }
);

const doodlePageSchema = new mongoose.Schema(
  {
    pageIndex: { type: Number, default: 0 },
    strokes: [strokeSchema]
  },
  { _id: false }
);

const doodleSchema = new mongoose.Schema(
  {
    senderDeviceId: { type: String, default: 'website' },
    senderName: { type: String, default: 'MyLove' },
    targetDeviceId: { type: String, required: true, index: true },
    note: { type: String, default: '' },
    pages: [doodlePageSchema]
  },
  {
    timestamps: true
  }
);

doodleSchema.index({ targetDeviceId: 1, createdAt: -1 });

const Doodle = mongoose.models.Doodle || mongoose.model('Doodle', doodleSchema);

module.exports = Doodle;
