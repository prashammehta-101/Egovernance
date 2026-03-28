const { uploadToIPFS } = require('../services/ipfsService');
const { addRecord, isAuthorized } = require('../services/blockchainService');
const Record = require('../models/Record');
const fs = require('fs');

const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const { walletAddress } = req.user;

    const authorized = await isAuthorized(walletAddress);
    if (!authorized) {
      fs.unlinkSync(req.file.path);
      return res.status(403).json({ message: 'Not authorized on blockchain' });
    }

    const cid = await uploadToIPFS(req.file.path, req.file.originalname);
    await addRecord(cid);

    const record = await Record.create({
      cid,
      ownerWallet: walletAddress,
      fileName: req.file.originalname
    });

    fs.unlinkSync(req.file.path);

    res.json({ success: true, cid, record });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ message: err.message });
  }
};

module.exports = { uploadDocument };