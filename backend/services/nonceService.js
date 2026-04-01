const nonces = new Map();

const generateNonce = () => Math.floor(Math.random() * 1000000).toString();

const issueNonce = (walletAddress) => {
  const normalizedWallet = walletAddress.toLowerCase();
  const nonce = generateNonce();
  nonces.set(normalizedWallet, nonce);
  return nonce;
};

const retrieveNonce = (walletAddress) => {
  return nonces.get(walletAddress.toLowerCase()) || null;
};

const rotateNonce = (walletAddress) => {
  return issueNonce(walletAddress);
};

export {
  issueNonce,
  retrieveNonce,
  rotateNonce
};
