const Record = require('../models/Record');
const { verifyRecord } = require('../services/blockchainService');

const getRecords = async (req, res) => {
  try {
    const records = await Record.find().sort({ createdAt: -1 });
    res.json(records);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const verify = async (req, res) => {
  try {
    const { recordId, blockchainId } = req.body;
    if (!recordId || blockchainId === undefined) {
      return res.status(400).json({ message: 'recordId and blockchainId are required' });
    }
    await verifyRecord(blockchainId);
    await Record.findByIdAndUpdate(recordId, { verified: true });
    res.json({ success: true, message: 'Record verified on blockchain and database' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { getRecords, verify };