const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const pinata = require('../config/pinata');

const uploadToIPFS = async (filePath, fileName) => {
  const formData = new FormData();
  formData.append('file', fs.createReadStream(filePath), fileName);

  const response = await axios.post(
    `${pinata.baseURL}/pinning/pinFileToIPFS`,
    formData,
    {
      headers: {
        ...formData.getHeaders(),
        pinata_api_key: pinata.apiKey,
        pinata_secret_api_key: pinata.secretKey
      },
      maxBodyLength: Infinity
    }
  );

  return response.data.IpfsHash;
};

module.exports = { uploadToIPFS };