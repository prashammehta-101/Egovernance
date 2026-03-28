const { ethers } = require('ethers');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const getNonce = async (req, res) => {
  try {
    const walletAddress = req.params.walletAddress.toLowerCase();
    let user = await User.findOne({ walletAddress });
    if (!user) {
      user = await User.create({ walletAddress });
    }
    res.json({ nonce: user.nonce });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const login = async (req, res) => {
  try {
    const { walletAddress, signature } = req.body;

    if (!walletAddress || !signature) {
      return res.status(400).json({ message: 'walletAddress and signature are required' });
    }

    const user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
    if (!user) return res.status(404).json({ message: 'User not found. Call /nonce first.' });

    const message = `Sign this nonce to login: ${user.nonce}`;
    const recoveredAddress = ethers.verifyMessage(message, signature);

    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      return res.status(401).json({ message: 'Signature verification failed' });
    }

    user.nonce = Math.floor(Math.random() * 1000000).toString();
    await user.save();

    const token = jwt.sign(
      { walletAddress: user.walletAddress, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, role: user.role, walletAddress: user.walletAddress });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { getNonce, login };