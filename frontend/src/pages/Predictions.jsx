import { useState, useEffect } from 'react';
import { TrendingUp, AlertTriangle, Grid, RefreshCw, Info } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, ReferenceLine, Cell,
} from 'recharts';
import api from '../services/api';
import { PageLoader } from '../components/ui/LoadingSpinner';
import { formatCurrency, getMonthName } from '../utils/formatters';

const TAB_ICONS = { prediction: TrendingUp, anomalies: AlertTriangle, clusters: Grid };

export default function Predictions() {
  const [tab, setTab] = useState('prediction');
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const endpoints = {
    prediction: '/ai/predict',
    anomalies: '/ai/anomalies',
    clusters: '/ai/cluster',
  };

  const fetchData = async (t = tab) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post(endpoints[t], {});
      setData((prev) => ({ ...prev, [t]: res.data }));
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error || 'AI engine unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!data[tab]) fetchData(tab);
  }, [tab]);

  const renderPrediction = () => {
    const d = data.prediction;
    if (!d) return null;
    if (d.error) return <div className="text-red-400 p-6">{d.error}</div>;

    const historyChart = d.history?.map((h) => ({
      month: `${getMonthName(h.month)} ${h.year}`,
      actual: h.total,
    })) || [];

    const lr = d.predictions?.linear_regression;
    const rf = d.predictions?.random_forest;

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="card">
            <p className="text-gray-400 text-sm mb-1">Linear Regression Prediction</p>
            <p className="text-white text-3xl font-bold">{formatCurrency(lr)}</p>
            <p className="text-gray-500 text-xs mt-1">Predicted next month expenses</p>
          </div>
          <div className="card">
            <p className="text-gray-400 text-sm mb-1">Random Forest Prediction</p>
            <p className="text-white text-3xl font-bold">{formatCurrency(rf)}</p>
            <p className="text-gray-500 text-xs mt-1">Predicted next month expenses</p>
          </div>
        </div>

        {/* History Chart */}
        <div className="card">
          <h3 className="text-white font-semibold mb-4">Historical Expense Trend</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={historyChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
              <XAxis dataKey="month" tick={{ fill: '#6b7280', fontSize: 11 }} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => formatCurrency(v)} contentStyle={{ background: '#0a1f3d', border: '1px solid #1e3a5f', borderRadius: 12 }} />
              <Line type="monotone" dataKey="actual" stroke="#10b981" strokeWidth={2} dot={{ fill: '#10b981', r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Model Metrics */}
        <div className="card">
          <h3 className="text-white font-semibold mb-4">Model Evaluation</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-700">
                  {['Model', 'MAE', 'RMSE', 'R²'].map((h) => (
                    <th key={h} className="text-gray-500 text-left pb-2 pr-6">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.metrics?.map((m) => (
                  <tr key={m.model} className="border-b border-navy-800">
                    <td className="py-2 pr-6 text-white font-medium">{m.model}</td>
                    <td className="py-2 pr-6 text-gray-300">{formatCurrency(m.MAE)}</td>
                    <td className="py-2 pr-6 text-gray-300">{formatCurrency(m.RMSE)}</td>
                    <td className="py-2 text-gray-300">{m.R2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-gray-500 text-xs mt-3 flex items-center gap-1">
            <Info size={12} /> {d.note}
          </p>
        </div>
      </div>
    );
  };

  const renderAnomalies = () => {
    const d = data.anomalies;
    if (!d) return null;
    if (d.error) return <div className="text-red-400 p-6">{d.error}</div>;

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card"><p className="text-gray-400 text-sm">Total Analyzed</p>
            <p className="text-white text-2xl font-bold mt-1">{d.total_transactions}</p></div>
          <div className="card"><p className="text-gray-400 text-sm">Anomalies Found</p>
            <p className="text-red-400 text-2xl font-bold mt-1">{d.anomalies_detected}</p></div>
          <div className="card"><p className="text-gray-400 text-sm">Normal Avg Amount</p>
            <p className="text-white text-2xl font-bold mt-1">{formatCurrency(d.normal_avg)}</p></div>
        </div>

        <div className="card">
          <h3 className="text-white font-semibold mb-4">
            Flagged Transactions
            <span className="ml-2 badge badge-red">{d.anomalies_detected}</span>
          </h3>
          {d.flagged_transactions?.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">No anomalies detected 🎉</p>
          ) : (
            <div className="space-y-3">
              {d.flagged_transactions?.map((tx, i) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-red-500/5 border border-red-500/20 rounded-xl">
                  <AlertTriangle size={18} className="text-red-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium">{tx.description}</p>
                    <p className="text-gray-500 text-xs">{tx.category} · {tx.date}</p>
                  </div>
                  <span className="text-red-400 font-semibold text-sm shrink-0">
                    {formatCurrency(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderClusters = () => {
    const d = data.clusters;
    if (!d) return null;
    if (d.error) return <div className="text-red-400 p-6">{d.error}</div>;

    const colors = ['#10b981', '#6366f1', '#f59e0b'];

    return (
      <div className="space-y-6">
        <div className="card">
          <h3 className="text-white font-semibold mb-4">Spending Behaviour Clusters</h3>
          <p className="text-gray-400 text-sm mb-6">
            K-Means clustering grouped your {d.clusters?.reduce((a, c) => a + c.months.length, 0)} months into {d.n_clusters} behavioural patterns.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {d.clusters?.map((cluster) => (
              <div key={cluster.cluster_id} className="p-4 bg-navy-800 rounded-xl border border-navy-700">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[cluster.cluster_id] }} />
                  <span className="text-white font-medium text-sm">Cluster {cluster.cluster_id + 1}</span>
                </div>
                <p className="text-emerald-400 text-xs font-medium mb-2">{cluster.pattern}</p>
                <div className="flex flex-wrap gap-1.5">
                  {cluster.months.map((m) => (
                    <span key={m} className="badge badge-blue">{m}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-gray-600 text-xs mt-4">{d.note}</p>
        </div>
      </div>
    );
  };

  const TABS = [
    { id: 'prediction', label: 'Expense Prediction' },
    { id: 'anomalies', label: 'Anomaly Detection' },
    { id: 'clusters', label: 'Spending Clusters' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-white font-bold text-2xl">ML Predictions</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            Machine learning models trained on your financial history.
          </p>
        </div>
        <button onClick={() => fetchData()} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-navy-900 p-1 rounded-xl border border-navy-700 w-fit">
        {TABS.map(({ id, label }) => {
          const Icon = TAB_ICONS[id];
          return (
            <button key={id} onClick={() => setTab(id)}
              className={`flex items-center gap-2 text-sm px-4 py-2 rounded-lg font-medium transition-all
                ${tab === id ? 'bg-emerald-500 text-white' : 'text-gray-400 hover:text-white'}`}>
              <Icon size={15} /> {label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {loading ? <PageLoader /> : (
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          {tab === 'prediction' && renderPrediction()}
          {tab === 'anomalies' && renderAnomalies()}
          {tab === 'clusters' && renderClusters()}
        </motion.div>
      )}
    </div>
  );
}
