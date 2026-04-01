import { ethers } from 'ethers';

const ABI = [
  "function isAuthorizedPerson(address person) view returns (bool)",
  "function administrator() view returns (address)"
];

const getContract = () => {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
  return new ethers.Contract(process.env.CONTRACT_ADDRESS, ABI, provider);
};

export const isAuthorized = async (walletAddress) => {
  const contract = getContract();
  return contract.isAuthorizedPerson(walletAddress);
};

export const getAdministrator = async () => {
  const contract = getContract();
  return contract.administrator();
};
