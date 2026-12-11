import { useState, useEffect } from 'react';
import { Plus, Trash2, Edit3, Target } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';
import Modal from '../components/ui/Modal';
import { PageLoader } from '../components/ui/LoadingSpinner';
import EmptyState from '../components/ui/EmptyState';
import { formatCurrency } from '../utils/formatters';

const CATEGORIES = ['Food','Shopping','Transportation','Healthcare','Education',
  'Entertainment','Rent','Utilities','Investments','Other'];

export default function Budgets() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editBudget, setEditBudget] = useState(null);
  const [form, setForm] = useState({ category: 'Food', monthlyLimit: '', month, year });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const fetchBudgets = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/budgets?month=${month}&year=${year}`);
      setBudgets(res.data.budgets);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBudgets(); }, [month, year]);

  const openCreate = () => {
    setEditBudget(null);
    setForm({ category: 'Food', monthlyLimit: '', month, year });
    setModalOpen(true);
  };
  const openEdit = (b) => {
    setEditBudget(b);
    setForm({ category: b.category, monthlyLimit: b.monthlyLimit, month: b.month, year: b.year });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editBudget) {
        await api.put(`/budgets/${editBudget._id}`, form);
      } else {
        await api.post('/budgets', { ...form, month, year });
      }
      setModalOpen(false);
      fetchBudgets();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving budget');
    } finally {
      setSaving(false);
    }
  };

  const totalBudgeted = budgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const totalSpent = budgets.reduce((s, b) => s + (b.spent || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-white font-bold text-2xl">Budget Management</h1>
          <p className="text-gray-400 text-sm mt-0.5">Set and track monthly spending limits.</p>
        </div>
        <div className="flex gap-2">
          <select className="input py-2 text-sm w-auto"
            value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2000, m - 1).toLocaleString('en-IN', { month: 'long' })}
              </option>
            ))}
          </select>
          <select className="input py-2 text-sm w-auto" value={year}
            onChange={(e) => setYear(Number(e.target.value))}>
            {[2023, 2024, 2025].map((y) => <option key={y}>{y}</option>)}
          </select>
          <button onClick={openCreate} className="btn-primary flex items-center gap-2">
            <Plus size={18} /> Add Budget
          </button>
        </div>
      </div>

      {/* Summary */}
      {budgets.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card">
            <p className="text-gray-400 text-sm">Total Budgeted</p>
            <p className="text-white text-2xl font-bold mt-1">{formatCurrency(totalBudgeted)}</p>
          </div>
          <div className="card">
            <p className="text-gray-400 text-sm">Total Spent</p>
            <p className="text-red-400 text-2xl font-bold mt-1">{formatCurrency(totalSpent)}</p>
          </div>
          <div className="card">
            <p className="text-gray-400 text-sm">Remaining</p>
            <p className={`text-2xl font-bold mt-1 ${totalBudgeted - totalSpent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {formatCurrency(totalBudgeted - totalSpent)}
            </p>
          </div>
        </div>
      )}

      {/* Budget cards */}
      {loading ? (
        <PageLoader />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No budgets set"
          description="Create category budgets to track and control your spending."
          action={<button onClick={openCreate} className="btn-primary">Create Budget</button>}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {budgets.map((b) => {
            const pct = Math.min((b.spent / b.monthlyLimit) * 100, 100);
            const isOver = b.spent > b.monthlyLimit;
            const isWarn = pct >= 80;
            return (
              <motion.div
                key={b._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`card border ${isOver ? 'border-red-500/30' : 'border-navy-700'}`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-white font-semibold">{b.category}</h3>
                    <p className="text-gray-500 text-xs mt-0.5">Monthly limit</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(b)} className="p-1.5 text-gray-400 hover:text-white hover:bg-navy-700 rounded-lg transition-colors">
                      <Edit3 size={14} />
                    </button>
                    <button onClick={() => setDeleteId(b._id)} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-400">{formatCurrency(b.spent || 0)} spent</span>
                    <span className="text-gray-400">{formatCurrency(b.monthlyLimit)} limit</span>
                  </div>
                  <div className="h-2.5 bg-navy-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${isOver ? 'bg-red-500' : isWarn ? 'bg-yellow-500' : 'bg-emerald-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className={`text-sm font-semibold ${isOver ? 'text-red-400' : 'text-emerald-400'}`}>
                    {isOver ? `${formatCurrency(b.spent - b.monthlyLimit)} over` : `${formatCurrency(b.monthlyLimit - b.spent)} left`}
                  </span>
                  <span className={`badge ${isOver ? 'badge-red' : isWarn ? 'badge-yellow' : 'badge-green'}`}>
                    {Math.round(pct)}%
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={editBudget ? 'Edit Budget' : 'Add Budget'} size="sm">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Category</label>
            <select className="input" value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Monthly Limit (₹)</label>
            <input type="number" min="1" className="input" value={form.monthlyLimit}
              onChange={(e) => setForm({ ...form, monthlyLimit: e.target.value })} required />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Budget" size="sm">
        <p className="text-gray-400 mb-6">Delete this budget? Your transactions won't be affected.</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="btn-secondary flex-1">Cancel</button>
          <button onClick={async () => { await api.delete(`/budgets/${deleteId}`); setDeleteId(null); fetchBudgets(); }}
            className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl">Delete</button>
        </div>
      </Modal>
    </div>
  );
}
