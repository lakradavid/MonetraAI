/**
 * Formatting utilities — currency, dates, numbers.
 */

export function formatCurrency(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthYear(year, month) {
  return new Date(year, month - 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
}

export function formatNumber(n) {
  return new Intl.NumberFormat('en-IN').format(n);
}

export function getMonthName(month) {
  return new Date(2000, month - 1).toLocaleString('en-IN', { month: 'short' });
}

export function percentageChange(oldVal, newVal) {
  if (oldVal === 0) return null;
  return (((newVal - oldVal) / oldVal) * 100).toFixed(1);
}

export const CATEGORY_COLORS = {
  Food: '#10b981',
  Shopping: '#6366f1',
  Transportation: '#f59e0b',
  Healthcare: '#ec4899',
  Education: '#3b82f6',
  Entertainment: '#8b5cf6',
  Rent: '#ef4444',
  Utilities: '#14b8a6',
  Salary: '#22c55e',
  Investments: '#a855f7',
  Freelance: '#06b6d4',
  Refund: '#84cc16',
  Other: '#6b7280',
};

export const CATEGORY_ICONS = {
  Food: '🍔',
  Shopping: '🛍️',
  Transportation: '🚗',
  Healthcare: '🏥',
  Education: '📚',
  Entertainment: '🎬',
  Rent: '🏠',
  Utilities: '⚡',
  Salary: '💼',
  Investments: '📈',
  Freelance: '💻',
  Refund: '↩️',
  Other: '📦',
};
