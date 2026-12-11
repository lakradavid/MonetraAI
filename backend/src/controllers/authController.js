const jwt = require('jsonwebtoken');
const User = require('../models/User');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// POST /api/auth/register
const register = async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ success: false, message: 'Email already registered' });
  }

  // passwordHash field triggers pre-save bcrypt hook
  const user = await User.create({ name, email, passwordHash: password });

  const token = signToken(user._id);

  res.status(201).json({
    success: true,
    token,
    user: { id: user._id, name: user.name, email: user.email, currency: user.currency },
  });
};

// POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }

  const match = await user.comparePassword(password);
  if (!match) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }

  const token = signToken(user._id);

  res.json({
    success: true,
    token,
    user: { id: user._id, name: user.name, email: user.email, currency: user.currency },
  });
};

// GET /api/auth/profile
const getProfile = async (req, res) => {
  res.json({ success: true, user: req.user });
};

// PUT /api/auth/profile
const updateProfile = async (req, res) => {
  const { name, currency, timezone } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name, currency, timezone },
    { new: true, runValidators: true }
  );
  res.json({ success: true, user });
};

// PUT /api/auth/change-password
const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  const match = await user.comparePassword(currentPassword);
  if (!match) {
    return res.status(400).json({ success: false, message: 'Current password is incorrect' });
  }

  user.passwordHash = newPassword; // pre-save hook hashes it
  await user.save();

  res.json({ success: true, message: 'Password updated' });
};

module.exports = { register, login, getProfile, updateProfile, changePassword };
