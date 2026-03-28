const { grantAuthority, revokeAuthority } = require('../services/blockchainService');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

const grant = async (req, res) => {
  try {
    const { targetWallet, role } = req.body;
    if (!targetWallet || !role) {
      return res.status(400).json({ message: 'targetWallet and role are required' });
    }
    await grantAuthority(targetWallet);
    await User.findOneAndUpdate(
      { walletAddress: targetWallet.toLowerCase() },
      { role },
      { upsert: true }
    );
    await ActivityLog.create({
      walletAddress: req.user.walletAddress,
      action: 'GRANT_AUTHORITY',
      details: `Granted ${role} to ${targetWallet}`
    });
    res.json({ success: true, message: `Authority granted to ${targetWallet}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const revoke = async (req, res) => {
  try {
    const { targetWallet } = req.body;
    if (!targetWallet) {
      return res.status(400).json({ message: 'targetWallet is required' });
    }
    await revokeAuthority(targetWallet);
    await User.findOneAndUpdate(
      { walletAddress: targetWallet.toLowerCase() },
      { role: 'citizen' }
    );
    await ActivityLog.create({
      walletAddress: req.user.walletAddress,
      action: 'REVOKE_AUTHORITY',
      details: `Revoked authority from ${targetWallet}`
    });
    res.json({ success: true, message: `Authority revoked from ${targetWallet}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const getLogs = async (req, res) => {
  try {
    const logs = await ActivityLog.find().sort({ timestamp: -1 }).limit(100);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { grant, revoke, getLogs };