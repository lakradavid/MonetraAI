const mongoose = require('mongoose');

const uploadedStatementSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    fileType: { type: String, enum: ['csv', 'pdf'], required: true },
    filePath: { type: String, required: true },
    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'review', 'imported', 'failed'],
      default: 'pending',
    },
    // Extracted rows awaiting user review before final import
    extractedTransactions: { type: Array, default: [] },
    importedCount: { type: Number, default: 0 },
    errorMessage: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UploadedStatement', uploadedStatementSchema);
