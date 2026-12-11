const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  chatWithAI,
  getInsights,
  predictExpenses,
  detectAnomalies,
  clusterSpending,
  evaluateModel,
  ragIngest,
  ragQuery,
  agentExecute,
  generateReport,
} = require('../controllers/aiProxyController');

router.use(protect);

router.post('/chat', chatWithAI);
router.post('/insights', getInsights);
router.post('/predict', predictExpenses);
router.post('/anomalies', detectAnomalies);
router.post('/cluster', clusterSpending);
router.post('/evaluate', evaluateModel);
router.post('/rag/ingest', ragIngest);
router.post('/rag/query', ragQuery);
router.post('/agent', agentExecute);
router.post('/report', generateReport);

module.exports = router;
