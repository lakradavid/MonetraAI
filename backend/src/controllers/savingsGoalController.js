const SavingsGoal = require('../models/SavingsGoal');

const getGoals = async (req, res) => {
  const goals = await SavingsGoal.find({ userId: req.user._id }).sort({ deadline: 1 }).lean();
  res.json({ success: true, goals });
};

const createGoal = async (req, res) => {
  const { title, targetAmount, currentAmount, deadline, icon, notes } = req.body;
  const goal = await SavingsGoal.create({
    userId: req.user._id,
    title,
    targetAmount,
    currentAmount,
    deadline,
    icon,
    notes,
  });
  res.status(201).json({ success: true, goal });
};

const updateGoal = async (req, res) => {
  const goal = await SavingsGoal.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!goal) return res.status(404).json({ success: false, message: 'Goal not found' });
  res.json({ success: true, goal });
};

const deleteGoal = async (req, res) => {
  const goal = await SavingsGoal.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!goal) return res.status(404).json({ success: false, message: 'Goal not found' });
  res.json({ success: true, message: 'Goal deleted' });
};

module.exports = { getGoals, createGoal, updateGoal, deleteGoal };
