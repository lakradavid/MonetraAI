const Transaction = require('../models/Transaction');

// GET /api/transactions
const getTransactions = async (req, res) => {
  const {
    page = 1,
    limit = 20,
    category,
    type,
    startDate,
    endDate,
    search,
    sort = '-transactionDate',
  } = req.query;

  const filter = { userId: req.user._id };
  if (category) filter.category = category;
  if (type) filter.transactionType = type;
  if (startDate || endDate) {
    filter.transactionDate = {};
    if (startDate) filter.transactionDate.$gte = new Date(startDate);
    if (endDate) filter.transactionDate.$lte = new Date(endDate);
  }
  if (search) {
    filter.description = { $regex: search, $options: 'i' };
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [transactions, total] = await Promise.all([
    Transaction.find(filter).sort(sort).skip(skip).limit(Number(limit)).lean(),
    Transaction.countDocuments(filter),
  ]);

  res.json({
    success: true,
    transactions,
    pagination: {
      total,
      page: Number(page),
      limit: Number(limit),
      pages: Math.ceil(total / Number(limit)),
    },
  });
};

// GET /api/transactions/:id
const getTransaction = async (req, res) => {
  const tx = await Transaction.findOne({ _id: req.params.id, userId: req.user._id });
  if (!tx) return res.status(404).json({ success: false, message: 'Transaction not found' });
  res.json({ success: true, transaction: tx });
};

// POST /api/transactions
const createTransaction = async (req, res) => {
  const { description, amount, transactionType, category, transactionDate, notes, tags } =
    req.body;

  const tx = await Transaction.create({
    userId: req.user._id,
    description,
    amount,
    transactionType,
    category,
    transactionDate,
    notes,
    tags,
    source: 'manual',
  });

  res.status(201).json({ success: true, transaction: tx });
};

// PUT /api/transactions/:id
const updateTransaction = async (req, res) => {
  const tx = await Transaction.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!tx) return res.status(404).json({ success: false, message: 'Transaction not found' });
  res.json({ success: true, transaction: tx });
};

// DELETE /api/transactions/:id
const deleteTransaction = async (req, res) => {
  const tx = await Transaction.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!tx) return res.status(404).json({ success: false, message: 'Transaction not found' });
  res.json({ success: true, message: 'Transaction deleted' });
};

// DELETE /api/transactions  (bulk delete by ids[])
const bulkDelete = async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ success: false, message: 'ids array required' });
  }
  const result = await Transaction.deleteMany({ _id: { $in: ids }, userId: req.user._id });
  res.json({ success: true, deleted: result.deletedCount });
};


// DELETE /api/transactions/all  (delete every transaction for the logged-in user)
const deleteAll = async (req, res) => {
  const result = await Transaction.deleteMany({ userId: req.user._id });
  res.json({ success: true, deleted: result.deletedCount });
};module.exports = {
  getTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  bulkDelete,
  deleteAll,
};
