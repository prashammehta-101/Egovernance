const mongoose = require('mongoose');

const LogSchema = new mongoose.Schema({
  walletAddress: {
    type: String,
    default: 'anonymous'
  },
  action: {
    type: String,
    required: true
  },
  details: {
    type: String,
    default: ''
  },
  ip: {
    type: String
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('ActivityLog', LogSchema);