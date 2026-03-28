const { ethers } = require('ethers');

const ABI = [
  "function isAuthorized(address user) view returns (bool)",
  "function addRecord(string memory cid)",
  "function verifyRecord(uint id)",
  "function addUser(address user)",
  "function removeUser(address user)",
  "function recordCount() view returns (uint)",
  "function records(uint) view returns (uint, string, address, bool)"
];

const getContract = () => {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
  const signer = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);
  return new ethers.Contract(process.env.CONTRACT_ADDRESS, ABI, signer);
};

const isAuthorized = async (walletAddress) => {
  const contract = getContract();
  return await contract.isAuthorized(walletAddress);
};

const addRecord = async (cid) => {
  const contract = getContract();
  const tx = await contract.addRecord(cid);
  await tx.wait();
};

const verifyRecord = async (blockchainId) => {
  const contract = getContract();
  const tx = await contract.verifyRecord(blockchainId);
  await tx.wait();
};

const grantAuthority = async (walletAddress) => {
  const contract = getContract();
  const tx = await contract.addUser(walletAddress);
  await tx.wait();
};

const revokeAuthority = async (walletAddress) => {
  const contract = getContract();
  const tx = await contract.removeUser(walletAddress);
  await tx.wait();
};

module.exports = { isAuthorized, addRecord, verifyRecord, grantAuthority, revokeAuthority };