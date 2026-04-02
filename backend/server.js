import "./config/env.js";
import app from "./app.js";

const PORT = process.env.BACKEND_PORT;
if (!PORT) {
  throw new Error("BACKEND_PORT must be defined in backend/.env.");
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
