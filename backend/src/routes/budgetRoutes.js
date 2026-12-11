const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const { getBudgets, createBudget, updateBudget, deleteBudget } = require('../controllers/budgetController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

router.get('/', getBudgets);
router.post(
  '/',
  [
    body('category').notEmpty(),
    body('monthlyLimit').isFloat({ gt: 0 }).withMessage('Limit must be positive'),
    body('month').isInt({ min: 1, max: 12 }),
    body('year').isInt({ min: 2020 }),
  ],
  validate,
  createBudget
);
router.put('/:id', updateBudget);
router.delete('/:id', deleteBudget);

module.exports = router;
