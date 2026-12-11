import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Wallet, TrendingUp, TrendingDown, PiggyBank,
  RefreshCw, Upload, Sparkles,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { Link } from 'react-router-dom';
import api from '../services/api';
import StatCard from '../components/ui/StatCard';
import { PageLoader } from '../components/ui/LoadingSpinner';
import {
  formatCurrency, formatDate, getMonthName, CATEGORY_COLORS,
} from '../utils/formatters';
import { useAuth } from '../context/AuthContext';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-navy-800 border border-navy-700 rounded-xl p-3 text-sm">
      <p className="text-gray-300 font-medium mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data);
    } catch (err) {
      setError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDashboard(); }, []);

  if (loading) return <PageLoader />;
  if (error) return (
    <div className="text-center py-20 text-red-400">{error}</div>
  );

  const { summary, categoryBreakdown, trendData, recentTransactions, budgetUtilization } = data;

  // Build monthly trend chart data
  const trendMap = {};
  trendData.forEach(({ _id, total }) => {
    const key = `${getMonthName(_id.month)} ${_id.year}`;
    if (!trendMap[key]) trendMap[key] = { month: key, income: 0, expenses: 0 };
    if (_id.type === 'income') trendMap[key].income = total;
    else trendMap[key].expenses = total;
  });
  const chartData = Object.values(trendMap).slice(-6);

  // Pie chart data
  const pieData = categoryBreakdown.slice(0, 7).map((c) => ({
    name: c.category,
    value: c.total,
    color: CATEGORY_COLORS[c.category] || '#6b7280',
  }));

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-white font-bold text-2xl">
            {greeting()}, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-gray-400 text-sm mt-0.5">
            Here's your financial overview for this month.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/upload" className="btn-secondary flex items-center gap-2 text-sm py-2">
            <Upload size={16} /> Upload Statement
          </Link>
          <button onClick={fetchDashboard} className="btn-secondary p-2.5">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Balance"
          value={formatCurrency(summary.totalIncome - summary.totalExpenses)}
          icon={Wallet}
          iconColor="emerald"
          subtitle="Net this month"
        />
        <StatCard
          title="Monthly Income"
          value={formatCurrency(summary.totalIncome)}
          icon={TrendingUp}
          iconColor="blue"
          subtitle={`Month ${summary.month}/${summary.year}`}
        />
        <StatCard
          title="Monthly Expenses"
          value={formatCurrency(summary.totalExpenses)}
          icon={TrendingDown}
          iconColor="red"
          subtitle="Total spent"
        />
        <StatCard
          title="Net Savings"
          value={formatCurrency(summary.netSavings)}
          icon={PiggyBank}
          iconColor="purple"
          subtitle={`${summary.savingsRate}% savings rate`}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Spending Trends — 2 cols */}
        <div className="xl:col-span-2 card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-white font-semibold">Spending Trends</h2>
            <span className="badge badge-green">Last 6 months</span>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ color: '#9ca3af', fontSize: 12 }} />
              <Area type="monotone" dataKey="income" stroke="#10b981" fill="url(#incomeGrad)" strokeWidth={2} name="Income" />
              <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#expenseGrad)" strokeWidth={2} name="Expenses" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Category Pie */}
        <div className="card">
          <h2 className="text-white font-semibold mb-6">Expense Categories</h2>
          {pieData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={75}
                    dataKey="value" paddingAngle={2}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 mt-2">
                {pieData.slice(0, 5).map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-gray-400">{item.name}</span>
                    </div>
                    <span className="text-white font-medium">{formatCurrency(item.value)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-gray-500 text-sm text-center py-10">No expense data yet</p>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="card">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-semibold">Recent Transactions</h2>
            <Link to="/transactions" className="text-emerald-400 hover:text-emerald-300 text-sm">
              View all →
            </Link>
          </div>
          <div className="space-y-3">
            {recentTransactions.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-8">No transactions yet</p>
            ) : (
              recentTransactions.map((tx) => (
                <div key={tx._id} className="flex items-center gap-3 p-3 bg-navy-800 rounded-xl">
                  <div className="w-9 h-9 bg-navy-700 rounded-xl flex items-center justify-center text-base">
                    {tx.transactionType === 'income' ? '💰' : '💸'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{tx.description}</p>
                    <p className="text-gray-500 text-xs">{tx.category} · {formatDate(tx.transactionDate)}</p>
                  </div>
                  <span className={`text-sm font-semibold ${tx.transactionType === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {tx.transactionType === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Budget Utilization */}
        <div className="card">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-semibold">Budget Status</h2>
            <Link to="/budgets" className="text-emerald-400 hover:text-emerald-300 text-sm">
              Manage →
            </Link>
          </div>
          <div className="space-y-4">
            {budgetUtilization.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-8">No budgets set for this month</p>
            ) : (
              budgetUtilization.slice(0, 5).map((b) => {
                const pct = Math.min(Number(b.percentage), 100);
                const isOver = pct >= 100;
                const isWarn = pct >= 80;
                return (
                  <div key={b.category}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="text-gray-300">{b.category}</span>
                      <span className={isOver ? 'text-red-400' : isWarn ? 'text-yellow-400' : 'text-gray-400'}>
                        {formatCurrency(b.spent)} / {formatCurrency(b.limit)}
                      </span>
                    </div>
                    <div className="h-2 bg-navy-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOver ? 'bg-red-500' : isWarn ? 'bg-yellow-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* AI Insights CTA */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="card border-emerald-500/30 bg-gradient-to-r from-emerald-500/5 to-transparent"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500/20 rounded-xl flex items-center justify-center shrink-0">
            <Sparkles size={22} className="text-emerald-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-semibold">Get AI-powered insights</h3>
            <p className="text-gray-400 text-sm">
              Monetra's AI has analyzed your spending patterns. See personalized recommendations.
            </p>
          </div>
          <Link to="/analytics" className="btn-primary text-sm py-2 shrink-0">
            View Insights
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
