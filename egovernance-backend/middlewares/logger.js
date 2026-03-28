const ActivityLog = require('../models/ActivityLog');

module.exports = async (req, res, next) => {
  try {
    await ActivityLog.create({
      walletAddress: req.user?.walletAddress || 'anonymous',
      action: `${req.method} ${req.originalUrl}`,
      ip: req.ip
    });
  } catch (err) {
    console.error('Logger error:', err.message);
  }
  next();
};