import { uploadToIPFS } from '../services/ipfsService.js';
import { isAuthorized } from '../services/blockchainService.js';
import { unlinkSync, existsSync } from 'fs';

export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const { walletAddress } = req.user;

    const authorized = await isAuthorized(walletAddress);
    if (!authorized) {
      unlinkSync(req.file.path);
      return res.status(403).json({ message: 'Not authorized on blockchain' });
    }

    const cid = await uploadToIPFS(req.file.path, req.file.originalname);

    unlinkSync(req.file.path);

    res.json({ success: true, cid, fileName: req.file.originalname });
  } catch (err) {
    if (req.file && existsSync(req.file.path)) {
      unlinkSync(req.file.path);
    }
    res.status(500).json({ message: err.message });
  }
};
