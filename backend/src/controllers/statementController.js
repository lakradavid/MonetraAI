const path = require('path');
const fs = require('fs');
const axios = require('axios');
const UploadedStatement = require('../models/UploadedStatement');
const Transaction = require('../models/Transaction');

// POST /api/statements/upload
const uploadStatement = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded' });
  }

  const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
  if (!['csv', 'pdf'].includes(ext)) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ success: false, message: 'Only CSV and PDF files allowed' });
  }

  const statement = await UploadedStatement.create({
    userId: req.user._id,
    fileName: req.file.filename,
    originalName: req.file.originalname,
    fileType: ext,
    filePath: req.file.path,
    processingStatus: 'processing',
  });

  // Send to Python AI engine for extraction.
  // Await in serverless/production so the invocation isn't frozen before processing finishes.
  if (process.env.VERCEL) {
    await processStatement(statement, req.user._id.toString());
    const updated = await UploadedStatement.findById(statement._id).lean();
    return res.status(201).json({ success: true, statement: updated || statement });
  }

  processStatement(statement, req.user._id.toString()).catch((err) =>
    console.error('Statement processing error:', err.message)
  );

  res.status(201).json({ success: true, statement });
};

async function processStatement(statement, userId) {
  try {
    const fileBuffer = await fs.promises.readFile(statement.filePath);
    const contentType = statement.fileType === 'pdf' ? 'application/pdf' : 'text/csv';
    const formData = new FormData();
    formData.append('file', new Blob([fileBuffer], { type: contentType }), statement.originalName);
    formData.append('userId', userId);
    formData.append('statementId', statement._id.toString());

    const response = await axios.post(
      `${process.env.AI_ENGINE_URL}/ai/statements/extract`,
      formData,
      { timeout: 60000 }
    );

    await UploadedStatement.findByIdAndUpdate(statement._id, {
      processingStatus: 'review',
      extractedTransactions: response.data.transactions,
    });
  } catch (err) {
    await UploadedStatement.findByIdAndUpdate(statement._id, {
      processingStatus: 'failed',
      errorMessage: err.message,
    });
  } finally {
    if (process.env.VERCEL && statement.filePath) {
      fs.promises.unlink(statement.filePath).catch(() => {});
    }
  }
}

// GET /api/statements
const getStatements = async (req, res) => {
  const statements = await UploadedStatement.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, statements });
};

// GET /api/statements/:id
const getStatement = async (req, res) => {
  const statement = await UploadedStatement.findOne({
    _id: req.params.id,
    userId: req.user._id,
  }).lean();
  if (!statement) return res.status(404).json({ success: false, message: 'Statement not found' });
  res.json({ success: true, statement });
};

// POST /api/statements/:id/import
// Body: { transactions: [...corrected rows] }
const importStatement = async (req, res) => {
  const statement = await UploadedStatement.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!statement) return res.status(404).json({ success: false, message: 'Statement not found' });
  if (statement.processingStatus === 'imported') {
    return res.status(400).json({ success: false, message: 'Already imported' });
  }

  const rows = req.body.transactions;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ success: false, message: 'No transactions to import' });
  }

  const docs = rows.map((r) => ({
    userId: req.user._id,
    description: r.description,
    amount: Number(r.amount),
    transactionType: r.transactionType,
    category: r.category || 'Other',
    transactionDate: new Date(r.transactionDate),
    source: statement.fileType,
    statementId: statement._id,
    notes: r.notes || '',
  }));

  await Transaction.insertMany(docs);
  await UploadedStatement.findByIdAndUpdate(statement._id, {
    processingStatus: 'imported',
    importedCount: docs.length,
  });

  res.json({ success: true, imported: docs.length });
};

module.exports = { uploadStatement, getStatements, getStatement, importStatement };
