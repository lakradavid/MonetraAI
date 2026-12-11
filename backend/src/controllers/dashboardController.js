const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');

// GET /api/dashboard/summary
// Returns current-month KPIs and category breakdown
const getSummary = async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed

  const startOfMonth = new Date(year, month, 1);
  const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59);

  // Current month aggregation
  const [monthlyAgg] = await Transaction.aggregate([
    {
      $match: {
        userId,
        transactionDate: { $gte: startOfMonth, $lte: endOfMonth },
      },
    },
    {
      $group: {
        _id: null,
        totalIncome: {
          $sum: { $cond: [{ $eq: ['$transactionType', 'income'] }, '$amount', 0] },
        },
        totalExpenses: {
          $sum: { $cond: [{ $eq: ['$transactionType', 'expense'] }, '$amount', 0] },
        },
      },
    },
  ]);

  const totalIncome = monthlyAgg?.totalIncome || 0;
  const totalExpenses = monthlyAgg?.totalExpenses || 0;
  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? ((netSavings / totalIncome) * 100).toFixed(1) : 0;

  // Category breakdown (expenses only, current month)
  const categoryBreakdown = await Transaction.aggregate([
    {
      $match: {
        userId,
        transactionType: 'expense',
        transactionDate: { $gte: startOfMonth, $lte: endOfMonth },
      },
    },
    { $group: { _id: '$category', total: { $sum: '$amount' } } },
    { $sort: { total: -1 } },
  ]);

  // Last 6 months trend
  const sixMonthsAgo = new Date(year, month - 5, 1);
  const trendData = await Transaction.aggregate([
    {
      $match: {
        userId,
        transactionDate: { $gte: sixMonthsAgo, $lte: endOfMonth },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          type: '$transactionType',
        },
        total: { $sum: '$amount' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);

  // Recent transactions
  const recentTransactions = await Transaction.find({ userId })
    .sort({ transactionDate: -1 })
    .limit(5)
    .lean();

  // Budget utilization
  const budgets = await Budget.find({ userId, month: month + 1, year }).lean();
  const budgetUtilization = await Promise.all(
    budgets.map(async (b) => {
      const [spent] = await Transaction.aggregate([
        {
          $match: {
            userId,
            category: b.category,
            transactionType: 'expense',
            transactionDate: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      return {
        category: b.category,
        limit: b.monthlyLimit,
        spent: spent?.total || 0,
        remaining: b.monthlyLimit - (spent?.total || 0),
        percentage: (((spent?.total || 0) / b.monthlyLimit) * 100).toFixed(1),
      };
    })
  );

  res.json({
    success: true,
    summary: {
      totalIncome,
      totalExpenses,
      netSavings,
      savingsRate: Number(savingsRate),
      month: month + 1,
      year,
    },
    categoryBreakdown: categoryBreakdown.map((c) => ({ category: c._id, total: c.total })),
    trendData,
    recentTransactions,
    budgetUtilization,
  });
};

// GET /api/dashboard/trends?months=6
const getTrends = async (req, res) => {
  const userId = req.user._id;
  const months = Math.min(Number(req.query.months) || 6, 24);
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);

  const raw = await Transaction.aggregate([
    {
      $match: {
        userId,
        transactionDate: { $gte: startDate },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          type: '$transactionType',
        },
        total: { $sum: '$amount' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);

  res.json({ success: true, trends: raw });
};

module.exports = { getSummary, getTrends };
