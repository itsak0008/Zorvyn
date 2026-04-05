const User = require("../models/User");
const bcrypt = require("bcryptjs");
const AppError = require("../utils/AppError");

exports.findByEmail = (email) => User.findOne({ email: email.toLowerCase() });

exports.findByEmailWithPassword = (email) =>
  User.findOne({ email: email.toLowerCase() }).select("+password");

exports.createUser = async ({
  name,
  email,
  password,
  role = "viewer",
  active = true,
}) => {
  const hashed = await bcrypt.hash(password, 10);
  return User.create({
    name,
    email: email.toLowerCase(),
    password: hashed,
    role,
    active,
  });
};

exports.validateCredentials = async (email, password) => {
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    "+password",
  );

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.active) {
    throw new AppError("Account is inactive", 403);
  }

  return user;
};

exports.listUsers = () =>
  User.find().sort({ createdAt: -1 }).select("-password");

exports.getUserById = (id) => User.findById(id).select("-password");

exports.updateUserById = async (id, updates) => {
  const allowed = ["name", "role", "active"];
  const payload = {};
  for (const key of allowed) {
    if (updates[key] !== undefined) payload[key] = updates[key];
  }

  if (payload.role && !["admin", "analyst", "viewer"].includes(payload.role)) {
    throw new AppError("Invalid role", 400);
  }

  const user = await User.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  }).select("-password");

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
};
