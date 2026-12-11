/**
 * Express proxy to the Python FastAPI AI engine.
 * Forwards authenticated requests, injecting userId so the Python
 * service never trusts the frontend directly.
 */
const axios = require('axios');

const AI_URL = () => process.env.AI_ENGINE_URL || 'http://localhost:8000';

const proxyToAI = (aiPath) => async (req, res) => {
  try {
    const payload = {
      ...req.body,
      userId: req.user._id.toString(), // server-side userId injection
    };

    const response = await axios.post(`${AI_URL()}${aiPath}`, payload, {
      timeout: 120000,
      headers: { 'Content-Type': 'application/json' },
    });

    res.json(response.data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    res.status(503).json({ success: false, message: 'AI engine unavailable', detail: err.message });
  }
};

module.exports = {
  chatWithAI: proxyToAI('/ai/chat'),
  getInsights: proxyToAI('/ai/financial-insights'),
  predictExpenses: proxyToAI('/ai/predict-expenses'),
  detectAnomalies: proxyToAI('/ai/detect-anomalies'),
  clusterSpending: proxyToAI('/ai/cluster-spending'),
  evaluateModel: proxyToAI('/ai/evaluate-model'),
  ragIngest: proxyToAI('/ai/rag/ingest'),
  ragQuery: proxyToAI('/ai/rag/query'),
  agentExecute: proxyToAI('/ai/agent/execute'),
  generateReport: proxyToAI('/ai/generate-report'),
};
