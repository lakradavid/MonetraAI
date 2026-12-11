import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BrainCircuit, TrendingUp, Shield, Zap, MessageSquare, PieChart, ArrowRight } from 'lucide-react';

const FEATURES = [
  { icon: TrendingUp, title: 'Expense Prediction', desc: 'ML models predict your next month\'s spending with high accuracy.' },
  { icon: MessageSquare, title: 'AI Assistant', desc: 'Ask anything about your finances and get grounded, data-backed answers.' },
  { icon: PieChart, title: 'Smart Analytics', desc: 'Deep category analysis, spending trends, and behaviour clustering.' },
  { icon: Shield, title: 'Anomaly Detection', desc: 'Isolation Forest flags unusual transactions before they become problems.' },
  { icon: Zap, title: 'RAG Intelligence', desc: 'Retrieval-Augmented Generation ensures every AI answer cites real data.' },
  { icon: BrainCircuit, title: 'AI Agents', desc: 'Autonomous agents orchestrate financial tools to answer complex queries.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-navy-950 overflow-x-hidden">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-5 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-emerald-500 rounded-xl flex items-center justify-center">
            <BrainCircuit size={20} className="text-white" />
          </div>
          <span className="text-white font-bold text-xl">Monetra AI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-gray-300 hover:text-white text-sm font-medium transition-colors px-3 py-2">
            Sign In
          </Link>
          <Link to="/register" className="btn-primary text-sm py-2">
            Get Started
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="text-center py-24 px-6 max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-medium px-4 py-2 rounded-full mb-8">
            <Zap size={14} />
            Powered by Gemini AI · LangChain · RAG · ML
          </div>
          <h1 className="text-5xl sm:text-7xl font-black text-white mb-6 leading-none tracking-tight">
            Understand Your Money.
            <br />
            <span className="text-emerald-400">Predict Your Future.</span>
          </h1>
          <p className="text-gray-400 text-xl max-w-2xl mx-auto mb-10">
            Monetra AI is an intelligent financial analytics platform that uses machine learning,
            RAG, and AI agents to help you master your personal finances.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="btn-primary flex items-center gap-2 justify-center text-base py-3 px-8">
              Start Free <ArrowRight size={18} />
            </Link>
            <Link to="/login" className="btn-secondary flex items-center gap-2 justify-center text-base py-3 px-8">
              Demo: demo@monetra.ai
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Features */}
      <section className="py-20 px-6 max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-white mb-4">Every AI capability you need</h2>
          <p className="text-gray-400 max-w-xl mx-auto">
            Not a simple dashboard. A full financial intelligence ecosystem.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, desc }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="card hover:border-emerald-500/40 transition-colors"
            >
              <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center mb-4">
                <Icon size={20} className="text-emerald-400" />
              </div>
              <h3 className="text-white font-semibold mb-2">{title}</h3>
              <p className="text-gray-400 text-sm">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6 text-center">
        <div className="max-w-2xl mx-auto card border-emerald-500/30">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to take control?</h2>
          <p className="text-gray-400 mb-8">
            Create your account and start analyzing your finances with AI in minutes.
          </p>
          <Link to="/register" className="btn-primary inline-flex items-center gap-2 text-base py-3 px-8">
            Create Account <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <footer className="text-center py-8 text-gray-600 text-sm border-t border-navy-800">
        © 2025 Monetra AI · Built with React, Node.js, FastAPI, and Gemini
      </footer>
    </div>
  );
}
