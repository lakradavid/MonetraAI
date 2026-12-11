const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');

const getBudgets = async (req, res) => {
  const { month, year } = req.query;
  const filter = { userId: req.user._id };
  if (month) filter.month = Number(month);
  if (year) filter.year = Number(year);

  const budgets = await Budget.find(filter).lean();

  // Enrich each budget with actual spending
  const now = new Date();
  const enriched = await Promise.all(
    budgets.map(async (b) => {
      const startOfMonth = new Date(b.year, b.month - 1, 1);
      const endOfMonth = new Date(b.year, b.month, 0, 23, 59, 59);
      const [agg] = await Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            category: b.category,
            transactionType: 'expense',
            transactionDate: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      const spent = agg?.total || 0;
      return {
        ...b,
        spent,
        remaining: b.monthlyLimit - spent,
        percentage: ((spent / b.monthlyLimit) * 100).toFixed(1),
      };
    })
  );

  res.json({ success: true, budgets: enriched });
};

const createBudget = async (req, res) => {
  const { category, monthlyLimit, month, year } = req.body;
  const budget = await Budget.create({
    userId: req.user._id,
    category,
    monthlyLimit,
    month,
    year,
  });
  res.status(201).json({ success: true, budget });
};

const updateBudget = async (req, res) => {
  const budget = await Budget.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!budget) return res.status(404).json({ success: false, message: 'Budget not found' });
  res.json({ success: true, budget });
};

const deleteBudget = async (req, res) => {
  const budget = await Budget.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!budget) return res.status(404).json({ success: false, message: 'Budget not found' });
  res.json({ success: true, message: 'Budget deleted' });
};

module.exports = { getBudgets, createBudget, updateBudget, deleteBudget };
