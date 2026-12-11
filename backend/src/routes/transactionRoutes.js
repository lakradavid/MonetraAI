const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const {
  getTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  bulkDelete,
  deleteAll,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const txValidation = [
  body('description').trim().notEmpty().withMessage('Description required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be positive'),
  body('transactionType').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('transactionDate').isISO8601().withMessage('Valid date required'),
];

router.use(protect);

router.get('/', getTransactions);
router.get('/:id', getTransaction);
router.post('/', txValidation, validate, createTransaction);
router.put('/:id', updateTransaction);
router.delete('/all', deleteAll);
router.delete('/bulk', bulkDelete);
router.delete('/:id', deleteTransaction);

module.exports = router;
