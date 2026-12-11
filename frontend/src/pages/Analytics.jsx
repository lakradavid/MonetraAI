import { useState, useEffect } from 'react';
import { RefreshCw, Sparkles, Loader } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, CartesianGrid,
} from 'recharts';
import api from '../services/api';
import { PageLoader } from '../components/ui/LoadingSpinner';
import { formatCurrency, getMonthName, CATEGORY_COLORS } from '../utils/formatters';

export default function Analytics() {
  const [summary, setSummary] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [ingestLoading, setIngestLoading] = useState(false);
  const [ingestMsg, setIngestMsg] = useState('');

  useEffect(() => {
    api.get('/dashboard/summary')
      .then((r) => setSummary(r.data))
      .finally(() => setLoadingSummary(false));
  }, []);

  const fetchInsights = async () => {
    setLoadingInsights(true);
    try {
      const res = await api.post('/ai/insights', {});
      setInsights(res.data);
    } catch (err) {
      setInsights({ error: err.response?.data?.message || 'AI engine unavailable.' });
    } finally {
      setLoadingInsights(false);
    }
  };

  const ingestRAG = async () => {
    setIngestLoading(true);
    try {
      const res = await api.post('/ai/rag/ingest', {});
      setIngestMsg(`✅ Ingested ${res.data.documents_ingested} documents into the knowledge base.`);
    } catch {
      setIngestMsg('❌ Ingest failed. Check AI engine connection.');
    } finally {
      setIngestLoading(false);
    }
  };

  if (loadingSummary) return <PageLoader />;

  const { categoryBreakdown = [], trendData = [] } = summary || {};

  // Build bar chart data
  const trendMap = {};
  trendData.forEach(({ _id, total }) => {
    const key = `${getMonthName(_id.month)}`;
    if (!trendMap[key]) trendMap[key] = { month: key, income: 0, expenses: 0 };
    if (_id.type === 'income') trendMap[key].income = total;
    else trendMap[key].expenses = total;
  });
  const barData = Object.values(trendMap).slice(-6);

  const pieData = categoryBreakdown.slice(0, 8).map((c) => ({
    name: c.category,
    value: c.total,
    color: CATEGORY_COLORS[c.category] || '#6b7280',
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-white font-bold text-2xl">Financial Analytics</h1>
          <p className="text-gray-400 text-sm mt-0.5">Deep dive into your spending patterns.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={ingestRAG} disabled={ingestLoading}
            className="btn-secondary flex items-center gap-2 text-sm">
            {ingestLoading ? <Loader size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Sync RAG
          </button>
          <button onClick={fetchInsights} disabled={loadingInsights} className="btn-primary flex items-center gap-2 text-sm">
            <Sparkles size={16} /> {loadingInsights ? 'Generating...' : 'AI Insights'}
          </button>
        </div>
      </div>

      {ingestMsg && (
        <div className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
          {ingestMsg}
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Bar chart */}
        <div className="card">
          <h2 className="text-white font-semibold mb-5">Income vs Expenses (6 months)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={barData} barCategoryGap="30%">
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
              <XAxis dataKey="month" tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 12 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => formatCurrency(v)} contentStyle={{ background: '#0a1f3d', border: '1px solid #1e3a5f', borderRadius: 12 }} />
              <Legend wrapperStyle={{ color: '#9ca3af', fontSize: 12 }} />
              <Bar dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} name="Income" />
              <Bar dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} name="Expenses" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pie */}
        <div className="card">
          <h2 className="text-white font-semibold mb-5">Category Distribution</h2>
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <ResponsiveContainer width={180} height={180}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" paddingAngle={2}>
                  {pieData.map((e) => <Cell key={e.name} fill={e.color} />)}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(v)} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2">
              {pieData.map((item) => (
                <div key={item.name} className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-gray-400">{item.name}</span>
                  </div>
                  <span className="text-white font-medium">{formatCurrency(item.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* AI Insights */}
      {insights && (
        <div className="card border-emerald-500/20">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
              <Sparkles size={18} className="text-emerald-400" />
            </div>
            <h2 className="text-white font-semibold">AI-Generated Insights</h2>
          </div>

          {insights.error ? (
            <p className="text-red-400 text-sm">{insights.error}</p>
          ) : (
            <div className="prose prose-invert max-w-none">
              <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                {insights.narrative_insights}
              </p>
              {insights.over_budget_categories?.length > 0 && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                  <p className="text-red-400 text-sm font-medium">Over-budget categories:</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {insights.over_budget_categories.map((c) => (
                      <span key={c} className="badge badge-red">{c}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
