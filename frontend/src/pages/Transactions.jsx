import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Trash2, Edit3, ArrowUpDown, CheckSquare } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';
import Modal from '../components/ui/Modal';
import { PageLoader } from '../components/ui/LoadingSpinner';
import EmptyState from '../components/ui/EmptyState';
import { formatCurrency, formatDate, CATEGORY_ICONS } from '../utils/formatters';

const CATEGORIES = ['Food','Shopping','Transportation','Healthcare','Education',
  'Entertainment','Rent','Utilities','Salary','Investments','Freelance','Refund','Other'];

const EMPTY_FORM = {
  description: '', amount: '', transactionType: 'expense',
  category: 'Other', transactionDate: new Date().toISOString().split('T')[0], notes: '',
};

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState({ search: '', category: '', type: '', page: 1 });
  const [deleteId, setDeleteId] = useState(null);

  // selection state
  const [selected, setSelected] = useState(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);  // delete selected
  const [confirmAll, setConfirmAll] = useState(false);     // delete all

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setSelected(new Set());
    try {
      const params = new URLSearchParams({
        page: filters.page, limit: 15,
        ...(filters.search && { search: filters.search }),
        ...(filters.category && { category: filters.category }),
        ...(filters.type && { type: filters.type }),
      });
      const res = await api.get(`/transactions?${params}`);
      setTransactions(res.data.transactions);
      setPagination(res.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  // ── selection helpers ──────────────────────────────────────────────────────
  const allSelected = transactions.length > 0 && transactions.every((tx) => selected.has(tx._id));
  const someSelected = selected.size > 0;

  const toggleAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(transactions.map((tx) => tx._id)));
    }
  };

  const toggleOne = (id) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  // ── crud ──────────────────────────────────────────────────────────────────
  const openCreate = () => { setEditTx(null); setForm(EMPTY_FORM); setModalOpen(true); };
  const openEdit = (tx) => {
    setEditTx(tx);
    setForm({
      description: tx.description,
      amount: tx.amount,
      transactionType: tx.transactionType,
      category: tx.category,
      transactionDate: tx.transactionDate.split('T')[0],
      notes: tx.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editTx) {
        await api.put(`/transactions/${editTx._id}`, form);
      } else {
        await api.post('/transactions', form);
      }
      setModalOpen(false);
      fetchTransactions();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/transactions/${id}`);
    setDeleteId(null);
    fetchTransactions();
  };

  const handleDeleteSelected = async () => {
    await api.delete('/transactions/bulk', { data: { ids: [...selected] } });
    setConfirmBulk(false);
    fetchTransactions();
  };

  const handleDeleteAll = async () => {
    await api.delete('/transactions/all');
    setConfirmAll(false);
    fetchTransactions();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-white font-bold text-2xl">Transactions</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            {pagination.total || 0} total transactions
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {someSelected && (
            <button
              onClick={() => setConfirmBulk(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-red-500/15 hover:bg-red-500/25 text-red-400 font-semibold rounded-xl transition-colors text-sm"
            >
              <Trash2 size={16} />
              Delete Selected ({selected.size})
            </button>
          )}
          <button
            onClick={() => setConfirmAll(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 font-semibold rounded-xl transition-colors text-sm border border-red-500/20"
          >
            <Trash2 size={16} />
            Delete All
          </button>
          <button onClick={openCreate} className="btn-primary flex items-center gap-2">
            <Plus size={18} /> Add Transaction
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card-sm flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            className="input pl-9 py-2 text-sm"
            placeholder="Search transactions..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
          />
        </div>
        <select
          className="input py-2 text-sm w-auto"
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}
        >
          <option value="">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <select
          className="input py-2 text-sm w-auto"
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-12"><PageLoader /></div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={ArrowUpDown}
            title="No transactions found"
            description="Add your first transaction or upload a bank statement to get started."
            action={<button onClick={openCreate} className="btn-primary">Add Transaction</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-navy-700">
                  {/* Select-all checkbox */}
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                    />
                  </th>
                  {['Description', 'Category', 'Date', 'Type', 'Amount', ''].map((h) => (
                    <th key={h} className="text-left text-gray-500 text-xs font-medium px-4 py-3 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <motion.tr
                    key={tx._id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className={`border-b border-navy-800 transition-colors
                      ${selected.has(tx._id) ? 'bg-red-500/5' : 'hover:bg-navy-800/50'}`}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(tx._id)}
                        onChange={() => toggleOne(tx._id)}
                        className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-white text-sm font-medium">{tx.description}</p>
                      {tx.notes && <p className="text-gray-500 text-xs">{tx.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-1.5 text-sm text-gray-300">
                        <span>{CATEGORY_ICONS[tx.category] || '📦'}</span>
                        {tx.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-sm">{formatDate(tx.transactionDate)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${tx.transactionType === 'income' ? 'badge-green' : 'badge-red'}`}>
                        {tx.transactionType}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-semibold text-sm ${tx.transactionType === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                        {tx.transactionType === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(tx)} className="p-1.5 text-gray-400 hover:text-white hover:bg-navy-700 rounded-lg transition-colors">
                          <Edit3 size={15} />
                        </button>
                        <button onClick={() => setDeleteId(tx._id)} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex justify-center gap-2">
          {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => setFilters({ ...filters, page: p })}
              className={`w-9 h-9 rounded-xl text-sm font-medium transition-colors
                ${filters.page === p ? 'bg-emerald-500 text-white' : 'bg-navy-800 text-gray-400 hover:text-white'}`}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={editTx ? 'Edit Transaction' : 'Add Transaction'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Description</label>
            <input className="input" value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Amount (₹)</label>
              <input type="number" min="0" step="0.01" className="input" value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Type</label>
              <select className="input" value={form.transactionType}
                onChange={(e) => setForm({ ...form, transactionType: e.target.value })}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Category</label>
              <select className="input" value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Date</label>
              <input type="date" className="input" value={form.transactionDate}
                onChange={(e) => setForm({ ...form, transactionDate: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Notes (optional)</label>
            <input className="input" value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving...' : editTx ? 'Update' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete single confirmation */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Transaction" size="sm">
        <p className="text-gray-400 mb-6">Are you sure you want to delete this transaction? This cannot be undone.</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="btn-secondary flex-1">Cancel</button>
          <button onClick={() => handleDelete(deleteId)} className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl transition-colors">
            Delete
          </button>
        </div>
      </Modal>

      {/* Delete selected confirmation */}
      <Modal open={confirmBulk} onClose={() => setConfirmBulk(false)} title="Delete Selected" size="sm">
        <p className="text-gray-400 mb-6">
          Delete <span className="text-white font-semibold">{selected.size}</span> selected transaction{selected.size !== 1 ? 's' : ''}? This cannot be undone.
        </p>
        <div className="flex gap-3">
          <button onClick={() => setConfirmBulk(false)} className="btn-secondary flex-1">Cancel</button>
          <button onClick={handleDeleteSelected} className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl transition-colors">
            Delete {selected.size} Transaction{selected.size !== 1 ? 's' : ''}
          </button>
        </div>
      </Modal>

      {/* Delete all confirmation */}
      <Modal open={confirmAll} onClose={() => setConfirmAll(false)} title="Delete All Transactions" size="sm">
        <p className="text-gray-400 mb-2">
          This will permanently delete <span className="text-white font-semibold">all {pagination.total} transactions</span> in your account.
        </p>
        <p className="text-red-400 text-sm mb-6">This action cannot be undone.</p>
        <div className="flex gap-3">
          <button onClick={() => setConfirmAll(false)} className="btn-secondary flex-1">Cancel</button>
          <button onClick={handleDeleteAll} className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl transition-colors">
            Delete All
          </button>
        </div>
      </Modal>
    </div>
  );
}
