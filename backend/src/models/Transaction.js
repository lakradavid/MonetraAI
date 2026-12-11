const mongoose = require('mongoose');

const CATEGORIES = [
  'Food',
  'Shopping',
  'Transportation',
  'Healthcare',
  'Education',
  'Entertainment',
  'Rent',
  'Utilities',
  'Salary',
  'Investments',
  'Freelance',
  'Refund',
  'Other',
];

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [300, 'Description too long'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount must be non-negative'],
    },
    // 'income' | 'expense'
    transactionType: {
      type: String,
      required: true,
      enum: ['income', 'expense'],
    },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
      default: 'Other',
    },
    transactionDate: {
      type: Date,
      required: true,
      index: true,
    },
    // 'manual' | 'csv' | 'pdf'
    source: {
      type: String,
      enum: ['manual', 'csv', 'pdf'],
      default: 'manual',
    },
    statementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UploadedStatement',
      default: null,
    },
    notes: { type: String, default: '', maxlength: 500 },
    isRecurring: { type: Boolean, default: false },
    tags: [{ type: String, maxlength: 50 }],
  },
  { timestamps: true }
);

// Compound index for fast per-user date range queries
transactionSchema.index({ userId: 1, transactionDate: -1 });
transactionSchema.index({ userId: 1, category: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
module.exports.CATEGORIES = CATEGORIES;
