const mongoose = require('mongoose');

const CertificateSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: false, // Optional for now until student logic is fully implemented
    index: true,
  },
  name: {
    type: String,
    required: true,
  },
  date: {
    type: String,
    required: true,
  },
  courseName: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ['COURSERA', 'INFOSYS', 'UNKNOWN'],
    required: true,
  },
  verificationData: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  originalFile: {
    type: String,
    required: true,
    index: true,
  },
  decodeMethod: {
    type: String,
    required: false,
  },
  status: {
    type: String,
    enum: ['UNREAD', 'READ'],
    default: 'UNREAD',
    index: true
  },
  extractionDetails: {
    type: mongoose.Schema.Types.Mixed,
    required: false
  },
  jws: {
    type: String,
    required: false, // Only for Infosys
    index: true,
  },
  rawQrData: {
    type: String,
    required: false,
    unique: true,
    sparse: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Certificate', CertificateSchema);
