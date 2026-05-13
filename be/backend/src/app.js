import express from "express";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";
import importReceiptsRouter from "./routes/importReceipts.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.get("/", (req, res) => {
  res.send("API running...");
});

app.use("/import-receipts", importReceiptsRouter);

export default app;
