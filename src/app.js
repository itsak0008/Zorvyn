const express = require("express");
const cors = require("cors");
const path = require("path");
const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ success: true, message: "Server is running" });
});

// Serve API documentation
app.get("/docs", (req, res) => {
  res.sendFile(path.join(__dirname, "../docs/index.html"));
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/records", require("./routes/recordRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

const errorHandler = require("./utils/errorHandler");
app.use(errorHandler);

module.exports = app;
