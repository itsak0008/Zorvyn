const asyncHandler = require("../utils/asyncHandler");
const generateToken = require("../utils/generateToken");
const authService = require("../services/authService");
const AppError = require("../utils/AppError");
const mongoose = require("mongoose");

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  active: user.active,
});

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    throw new AppError("Name, email, and password are required", 400);
  }

  if (password.length < 6) {
    throw new AppError("Password must be at least 6 characters", 400);
  }

  const existingUser = await authService.findByEmail(email);
  if (existingUser) {
    throw new AppError("User already exists", 400);
  }

  const user = await authService.createUser({
    name,
    email,
    password,
    role: "viewer",
    active: true,
  });

  const token = generateToken(user);

  res.status(201).json({
    success: true,
    message: "Registered successfully",
    data: {
      token,
      user: publicUser(user),
    },
  });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const user = await authService.validateCredentials(email, password);
  const token = generateToken(user);

  res.json({
    success: true,
    message: "Login successful",
    data: {
      token,
      user: publicUser(user),
    },
  });
});

exports.listUsers = asyncHandler(async (req, res) => {
  const users = await authService.listUsers();
  res.json({
    success: true,
    data: users.map((u) => publicUser(u)),
  });
});

exports.createUserAdmin = asyncHandler(async (req, res) => {
  const { name, email, password, role, active } = req.body;

  if (!name || !email || !password) {
    throw new AppError("Name, email, and password are required", 400);
  }

  if (password.length < 6) {
    throw new AppError("Password must be at least 6 characters", 400);
  }

  if (role && !["admin", "analyst", "viewer"].includes(role)) {
    throw new AppError("Role must be admin, analyst, or viewer", 400);
  }

  const existingUser = await authService.findByEmail(email);
  if (existingUser) {
    throw new AppError("User already exists", 400);
  }

  const user = await authService.createUser({
    name,
    email,
    password,
    role: role || "viewer",
    active: active !== false,
  });

  res.status(201).json({
    success: true,
    message: "User created",
    data: publicUser(user),
  });
});

exports.updateUserAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid user id", 400);
  }

  const { name, role, active } = req.body;
  if (name === undefined && role === undefined && active === undefined) {
    throw new AppError("No valid fields to update", 400);
  }

  const user = await authService.updateUserById(id, { name, role, active });

  res.json({
    success: true,
    message: "User updated",
    data: publicUser(user),
  });
});
