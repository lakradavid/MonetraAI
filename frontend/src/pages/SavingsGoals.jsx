import { useState, useEffect } from 'react';
import { Plus, Trash2, Edit3, Target, CheckCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';
import Modal from '../components/ui/Modal';
import { PageLoader } from '../components/ui/LoadingSpinner';
import EmptyState from '../components/ui/EmptyState';
import { formatCurrency, formatDate } from '../utils/formatters';

const ICONS = ['🎯', '🏠', '✈️', '🚗', '💍', '📱', '📚', '🏋️', '💻', '🌴'];

export default function SavingsGoals() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editGoal, setEditGoal] = useState(null);
  const [form, setForm] = useState({
    title: '', targetAmount: '', currentAmount: '0',
    deadline: '', icon: '🎯', notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const fetchGoals = async () => {
    setLoading(true);
    try {
      const res = await api.get('/savings-goals');
      setGoals(res.data.goals);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchGoals(); }, []);

  const openCreate = () => {
    setEditGoal(null);
    setForm({ title: '', targetAmount: '', currentAmount: '0', deadline: '', icon: '🎯', notes: '' });
    setModalOpen(true);
  };
  const openEdit = (g) => {
    setEditGoal(g);
    setForm({
      title: g.title,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      deadline: g.deadline?.split('T')[0] || '',
      icon: g.icon || '🎯',
      notes: g.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editGoal) {
        await api.put(`/savings-goals/${editGoal._id}`, form);
      } else {
        await api.post('/savings-goals', form);
      }
      setModalOpen(false);
      fetchGoals();
    } finally {
      setSaving(false);
    }
  };

  const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-white font-bold text-2xl">Savings Goals</h1>
          <p className="text-gray-400 text-sm mt-0.5">Track progress towards your financial goals.</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <Plus size={18} /> Add Goal
        </button>
      </div>

      {/* Summary */}
      {goals.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card"><p className="text-gray-400 text-sm">Total Saved</p>
            <p className="text-emerald-400 text-2xl font-bold mt-1">{formatCurrency(totalSaved)}</p></div>
          <div className="card"><p className="text-gray-400 text-sm">Total Target</p>
            <p className="text-white text-2xl font-bold mt-1">{formatCurrency(totalTarget)}</p></div>
          <div className="card"><p className="text-gray-400 text-sm">Overall Progress</p>
            <p className="text-white text-2xl font-bold mt-1">
              {totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(1) : 0}%
            </p></div>
        </div>
      )}

      {/* Goals */}
      {loading ? (
        <PageLoader />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No savings goals yet"
          description="Create goals to stay motivated and track your progress."
          action={<button onClick={openCreate} className="btn-primary">Create Goal</button>}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {goals.map((g) => {
            const pct = Math.min((g.currentAmount / g.targetAmount) * 100, 100);
            const daysLeft = Math.ceil((new Date(g.deadline) - new Date()) / (1000 * 60 * 60 * 24));
            const isCompleted = g.status === 'completed' || pct >= 100;
            return (
              <motion.div
                key={g._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`card border ${isCompleted ? 'border-emerald-500/30' : 'border-navy-700'}`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{g.icon}</span>
                    <div>
                      <h3 className="text-white font-semibold">{g.title}</h3>
                      <p className="text-gray-500 text-xs">
                        {daysLeft > 0 ? `${daysLeft} days left` : 'Deadline passed'} · {formatDate(g.deadline)}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(g)} className="p-1.5 text-gray-400 hover:text-white hover:bg-navy-700 rounded-lg transition-colors">
                      <Edit3 size={14} />
                    </button>
                    <button onClick={() => setDeleteId(g._id)} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-400">{formatCurrency(g.currentAmount)} saved</span>
                    <span className="text-gray-400">{formatCurrency(g.targetAmount)}</span>
                  </div>
                  <div className="h-2.5 bg-navy-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${isCompleted ? 'bg-emerald-500' : 'bg-blue-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-gray-500 text-sm">
                    {formatCurrency(g.targetAmount - g.currentAmount)} remaining
                  </span>
                  {isCompleted ? (
                    <span className="badge badge-green flex items-center gap-1">
                      <CheckCircle size={12} /> Complete
                    </span>
                  ) : (
                    <span className="text-white font-semibold text-sm">{Math.round(pct)}%</span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={editGoal ? 'Edit Goal' : 'New Savings Goal'} size="sm">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Icon</label>
            <div className="flex flex-wrap gap-2">
              {ICONS.map((ic) => (
                <button key={ic} type="button" onClick={() => setForm({ ...form, icon: ic })}
                  className={`text-xl p-2 rounded-xl transition-colors ${form.icon === ic ? 'bg-emerald-500/20 ring-1 ring-emerald-500' : 'hover:bg-navy-700'}`}>
                  {ic}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Goal Title</label>
            <input className="input" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Target (₹)</label>
              <input type="number" min="1" className="input" value={form.targetAmount}
                onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} required />
            </div>
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Saved So Far (₹)</label>
              <input type="number" min="0" className="input" value={form.currentAmount}
                onChange={(e) => setForm({ ...form, currentAmount: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Target Date</label>
            <input type="date" className="input" value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })} required />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Goal" size="sm">
        <p className="text-gray-400 mb-6">Are you sure you want to delete this savings goal?</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="btn-secondary flex-1">Cancel</button>
          <button onClick={async () => { await api.delete(`/savings-goals/${deleteId}`); setDeleteId(null); fetchGoals(); }}
            className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl">Delete</button>
        </div>
      </Modal>
    </div>
  );
}
