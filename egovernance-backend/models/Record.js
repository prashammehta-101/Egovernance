const mongoose = require('mongoose');

const RecordSchema = new mongoose.Schema({
  blockchainId: {
    type: Number
  },
  cid: {
    type: String,
    required: true
  },
  ownerWallet: {
    type: String,
    required: true
  },
  fileName: {
    type: String
  },
  verified: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Record', RecordSchema);