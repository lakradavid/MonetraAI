import { useState, useRef, useEffect } from 'react';
import { Upload as UploadIcon, FileText, CheckCircle, AlertCircle, Eye, Download } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';
import { PageLoader } from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';
import { formatCurrency, formatDate } from '../utils/formatters';

const CATEGORIES = ['Food','Shopping','Transportation','Healthcare','Education',
  'Entertainment','Rent','Utilities','Salary','Investments','Freelance','Refund','Other'];

export default function Upload() {
  const [statements, setStatements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [reviewStatement, setReviewStatement] = useState(null);
  const [reviewRows, setReviewRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef();

  const fetchStatements = async () => {
    try {
      const res = await api.get('/statements');
      setStatements(res.data.statements);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStatements(); }, []);

  const handleFile = async (file) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('statement', file);
    setUploading(true);
    try {
      await api.post('/statements/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await fetchStatements();
    } catch (err) {
      alert(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const openReview = async (stmt) => {
    if (!stmt.extractedTransactions?.length) {
      alert('No transactions extracted yet. Statement may still be processing.');
      return;
    }
    setReviewStatement(stmt);
    setReviewRows(stmt.extractedTransactions.map((tx) => ({ ...tx, selected: true })));
  };

  const handleImport = async () => {
    const selected = reviewRows.filter((r) => r.selected);
    if (selected.length === 0) return;
    setImporting(true);
    try {
      await api.post(`/statements/${reviewStatement._id}/import`, { transactions: selected });
      setReviewStatement(null);
      fetchStatements();
      alert(`Successfully imported ${selected.length} transactions!`);
    } catch (err) {
      alert(err.response?.data?.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const statusColors = {
    pending: 'badge-yellow',
    processing: 'badge-blue',
    review: 'badge-yellow',
    imported: 'badge-green',
    failed: 'badge-red',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-white font-bold text-2xl">Bank Statement Upload</h1>
        <p className="text-gray-400 text-sm mt-0.5">
          Upload CSV or PDF bank statements. AI will extract and categorize transactions.
        </p>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
        onClick={() => fileRef.current.click()}
        className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all
          ${dragOver ? 'border-emerald-500 bg-emerald-500/5' : 'border-navy-700 hover:border-emerald-500/50 hover:bg-navy-800/30'}`}
      >
        <input ref={fileRef} type="file" accept=".csv,.pdf" className="hidden"
          onChange={(e) => handleFile(e.target.files[0])} />
        <div className="w-14 h-14 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <UploadIcon size={26} className="text-emerald-400" />
        </div>
        <h3 className="text-white font-semibold mb-2">
          {uploading ? 'Uploading...' : 'Drop your bank statement here'}
        </h3>
        <p className="text-gray-400 text-sm">CSV or PDF · Max 10 MB</p>
        {uploading && (
          <div className="mt-4 text-emerald-400 text-sm">Processing with AI...</div>
        )}
      </div>

      {/* Template download hint */}
      <div className="card-sm border border-blue-500/20 bg-blue-500/5">
        <p className="text-blue-400 text-sm">
          <strong>CSV format:</strong> Your file should have columns for Date, Description, and Amount (or Debit/Credit).
          Common Indian bank formats (HDFC, SBI, ICICI) are supported automatically.
        </p>
      </div>

      {/* Statements list */}
      <div className="card">
        <h2 className="text-white font-semibold mb-5">Uploaded Statements</h2>
        {loading ? (
          <PageLoader />
        ) : statements.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">No statements uploaded yet.</p>
        ) : (
          <div className="space-y-3">
            {statements.map((stmt) => (
              <motion.div key={stmt._id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-4 p-4 bg-navy-800 rounded-xl">
                <div className="w-10 h-10 bg-navy-700 rounded-xl flex items-center justify-center">
                  <FileText size={20} className="text-gray-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-medium truncate">{stmt.originalName}</p>
                  <p className="text-gray-500 text-xs">
                    {stmt.fileType.toUpperCase()} · {new Date(stmt.createdAt).toLocaleDateString('en-IN')}
                    {stmt.importedCount > 0 && ` · ${stmt.importedCount} imported`}
                  </p>
                </div>
                <span className={`badge ${statusColors[stmt.processingStatus]}`}>
                  {stmt.processingStatus}
                </span>
                {stmt.processingStatus === 'review' && (
                  <button onClick={() => openReview(stmt)}
                    className="btn-primary text-xs py-1.5 flex items-center gap-1">
                    <Eye size={14} /> Review
                  </button>
                )}
                {stmt.processingStatus === 'failed' && (
                  <span className="text-red-400 text-xs">{stmt.errorMessage}</span>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Review Modal */}
      <Modal open={!!reviewStatement} onClose={() => setReviewStatement(null)}
        title={`Review Transactions — ${reviewStatement?.originalName}`} size="xl">
        <div className="space-y-4">
          <p className="text-gray-400 text-sm">
            Review and correct the extracted transactions before importing. Deselect any rows you don't want.
          </p>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {reviewRows.map((row, i) => (
              <div key={i} className={`flex gap-3 p-3 rounded-xl transition-colors
                ${row.selected ? 'bg-navy-800' : 'bg-navy-900 opacity-50'}`}>
                <input type="checkbox" checked={row.selected}
                  onChange={(e) => {
                    const updated = [...reviewRows];
                    updated[i].selected = e.target.checked;
                    setReviewRows(updated);
                  }}
                  className="mt-0.5 accent-emerald-500"
                />
                <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                  <div>
                    <label className="text-gray-500 text-xs block">Description</label>
                    <input className="input py-1 text-sm" value={row.description}
                      onChange={(e) => { const r = [...reviewRows]; r[i].description = e.target.value; setReviewRows(r); }} />
                  </div>
                  <div>
                    <label className="text-gray-500 text-xs block">Amount</label>
                    <input type="number" className="input py-1 text-sm" value={row.amount}
                      onChange={(e) => { const r = [...reviewRows]; r[i].amount = e.target.value; setReviewRows(r); }} />
                  </div>
                  <div>
                    <label className="text-gray-500 text-xs block">Category</label>
                    <select className="input py-1 text-sm" value={row.category}
                      onChange={(e) => { const r = [...reviewRows]; r[i].category = e.target.value; setReviewRows(r); }}>
                      {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-gray-500 text-xs block">Type</label>
                    <select className="input py-1 text-sm" value={row.transactionType}
                      onChange={(e) => { const r = [...reviewRows]; r[i].transactionType = e.target.value; setReviewRows(r); }}>
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center pt-2">
            <p className="text-gray-400 text-sm">
              {reviewRows.filter((r) => r.selected).length} of {reviewRows.length} selected
            </p>
            <div className="flex gap-3">
              <button onClick={() => setReviewStatement(null)} className="btn-secondary">Cancel</button>
              <button onClick={handleImport} disabled={importing} className="btn-primary">
                {importing ? 'Importing...' : 'Import Selected'}
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
