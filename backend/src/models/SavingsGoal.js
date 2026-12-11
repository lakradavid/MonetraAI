const mongoose = require('mongoose');

const savingsGoalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      maxlength: [120, 'Title too long'],
    },
    targetAmount: {
      type: Number,
      required: true,
      min: [1, 'Target must be positive'],
    },
    currentAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    deadline: { type: Date, required: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
    },
    icon: { type: String, default: '🎯' },
    notes: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SavingsGoal', savingsGoalSchema);
