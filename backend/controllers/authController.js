import { ethers } from 'ethers';
import jwt from 'jsonwebtoken';
import { getAdministrator, isAuthorized } from '../services/blockchainService.js';
import {
  issueNonce,
  retrieveNonce,
  rotateNonce
} from '../services/nonceService.js';

export const getNonceForWallet = async (req, res) => {
  try {
    const walletAddress = req.params.walletAddress;
    if (!ethers.isAddress(walletAddress)) {
      return res.status(400).json({ message: "Invalid wallet address" });
    }

    const normalizedWallet = walletAddress.toLowerCase();
    const nonce = issueNonce(normalizedWallet);
    res.json({ nonce });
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

    if (!ethers.isAddress(walletAddress)) {
      return res.status(400).json({ message: "Invalid wallet address" });
    }

    const normalizedWallet = walletAddress.toLowerCase();
    const nonce = retrieveNonce(normalizedWallet);
    if (!nonce) {
      return res.status(404).json({ message: 'Nonce not found. Call /nonce first.' });
    }

    const message = `Sign this nonce to login: ${nonce}`;
    const recoveredAddress = ethers.verifyMessage(message, signature);

    if (recoveredAddress.toLowerCase() !== normalizedWallet) {
      return res.status(401).json({ message: 'Signature verification failed' });
    }

    rotateNonce(normalizedWallet);

    const [administrator, authorized] = await Promise.all([
      getAdministrator(),
      isAuthorized(normalizedWallet)
    ]);

    const token = jwt.sign(
      {
        walletAddress: normalizedWallet,
        isAdministrator: administrator.toLowerCase() === normalizedWallet,
        isAuthorized: authorized
      },
      process.env.JWT_SECRET,
      { expiresIn: '5m' }
    );

    res.json({
      token,
      walletAddress: normalizedWallet,
      isAdministrator: administrator.toLowerCase() === normalizedWallet,
      isAuthorized: authorized
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export { getNonceForWallet as getNonce, login };
