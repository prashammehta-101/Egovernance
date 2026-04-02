import axios from "axios";
import FormData from "form-data";
import { createReadStream } from "fs";
import { baseURL, jwt } from "../config/pinata.js";

export const uploadToIPFS = async (filePath, fileName) => {
  const formData = new FormData();
  formData.append("network", "public");
  formData.append("file", createReadStream(filePath), fileName);

  const response = await axios.post(
    `${baseURL}/files`,
    formData,
    {
      headers: {
        ...formData.getHeaders(),
        Authorization: `Bearer ${jwt}`
      },
      maxBodyLength: Infinity
    }
  );

  const cid = response.data?.data?.cid ?? response.data?.cid;
  if (!cid) {
    throw new Error("Pinata upload did not return a CID.");
  }

  return cid;
};
