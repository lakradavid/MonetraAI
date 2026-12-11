import { useState } from 'react';
import { FileText, Download, Loader, Sparkles } from 'lucide-react';
import api from '../services/api';

export default function Reports() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/ai/report', {});
      setReport(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate report. Ensure AI engine is running.');
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    if (!report) return;
    const blob = new Blob([report.report_text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monetra-report-${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-white font-bold text-2xl">Monthly Reports</h1>
          <p className="text-gray-400 text-sm mt-0.5">AI-generated comprehensive financial reports.</p>
        </div>
        <div className="flex gap-2">
          {report && (
            <button onClick={downloadReport} className="btn-secondary flex items-center gap-2 text-sm">
              <Download size={16} /> Download
            </button>
          )}
          <button onClick={generateReport} disabled={loading}
            className="btn-primary flex items-center gap-2">
            {loading ? <Loader size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {loading ? 'Generating...' : 'Generate Report'}
          </button>
        </div>
      </div>

      {error && (
        <div className="text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {!report && !loading && (
        <div className="card flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 bg-navy-800 rounded-2xl flex items-center justify-center mb-4">
            <FileText size={28} className="text-gray-500" />
          </div>
          <h3 className="text-white font-semibold text-lg mb-2">No report yet</h3>
          <p className="text-gray-400 text-sm max-w-sm mb-6">
            Click "Generate Report" to create an AI-powered monthly financial analysis based on your data.
          </p>
          <button onClick={generateReport} className="btn-primary flex items-center gap-2">
            <Sparkles size={16} /> Generate Report
          </button>
        </div>
      )}

      {loading && (
        <div className="card flex items-center justify-center py-20">
          <div className="text-center">
            <Loader size={32} className="animate-spin text-emerald-400 mx-auto mb-4" />
            <p className="text-gray-400">Analyzing your financial data with AI...</p>
          </div>
        </div>
      )}

      {report && !loading && (
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
              <FileText size={18} className="text-emerald-400" />
            </div>
            <div>
              <h2 className="text-white font-semibold">Monthly Financial Report</h2>
              <p className="text-gray-500 text-xs">{new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
            </div>
          </div>

          {/* Quick stats */}
          {report.data_summary?.current_month && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {[
                { label: 'Income', val: report.data_summary.current_month.income, color: 'text-emerald-400' },
                { label: 'Expenses', val: report.data_summary.current_month.expenses, color: 'text-red-400' },
                { label: 'Net Savings', val: report.data_summary.current_month.net_savings, color: 'text-blue-400' },
                { label: 'Savings Rate', val: `${report.data_summary.current_month.savings_rate}%`, color: 'text-purple-400', isStr: true },
              ].map(({ label, val, color, isStr }) => (
                <div key={label} className="p-3 bg-navy-800 rounded-xl">
                  <p className="text-gray-500 text-xs">{label}</p>
                  <p className={`${color} font-bold text-lg mt-0.5`}>
                    {isStr ? val : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val)}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Report text */}
          <div className="bg-navy-800 rounded-xl p-5">
            <pre className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap font-sans">
              {report.report_text}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
