/**
 * Seed script: creates one demo user with 6 months of realistic transactions.
 * Run once: npm run seed
 * Uses synthetic data only — no real financial information.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');

const CATEGORIES = ['Food', 'Shopping', 'Transportation', 'Healthcare', 'Education',
  'Entertainment', 'Rent', 'Utilities', 'Salary', 'Investments', 'Other'];

function rand(min, max) {
  return Math.round((Math.random() * (max - min) + min) * 100) / 100;
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Remove existing demo user
  const existing = await User.findOne({ email: 'demo@monetra.ai' });
  if (existing) {
    await Transaction.deleteMany({ userId: existing._id });
    await Budget.deleteMany({ userId: existing._id });
    await User.deleteOne({ _id: existing._id });
    console.log('Removed existing demo user data');
  }

  const user = await User.create({
    name: 'Demo User',
    email: 'demo@monetra.ai',
    passwordHash: 'Demo@1234',
  });
  console.log(`Created demo user: demo@monetra.ai / Demo@1234`);

  const now = new Date();
  const transactions = [];

  for (let m = 5; m >= 0; m--) {
    const year = now.getFullYear();
    const month = now.getMonth() - m; // may go negative — Date handles it
    const days = daysInMonth(year, month);

    // Monthly salary
    transactions.push({
      userId: user._id,
      description: 'Monthly Salary - TechCorp',
      amount: rand(65000, 75000),
      transactionType: 'income',
      category: 'Salary',
      transactionDate: new Date(year, month, 1),
      source: 'manual',
    });

    // Freelance (some months)
    if (Math.random() > 0.4) {
      transactions.push({
        userId: user._id,
        description: 'Freelance Project Payment',
        amount: rand(5000, 20000),
        transactionType: 'income',
        category: 'Freelance',
        transactionDate: new Date(year, month, rand(10, 20)),
        source: 'manual',
      });
    }

    // Rent
    transactions.push({
      userId: user._id,
      description: 'Monthly Rent',
      amount: 18000,
      transactionType: 'expense',
      category: 'Rent',
      transactionDate: new Date(year, month, 1),
      source: 'manual',
    });

    // Utilities
    transactions.push({
      userId: user._id,
      description: 'Electricity Bill',
      amount: rand(1200, 2200),
      transactionType: 'expense',
      category: 'Utilities',
      transactionDate: new Date(year, month, 5),
      source: 'manual',
    });
    transactions.push({
      userId: user._id,
      description: 'Internet Bill',
      amount: 999,
      transactionType: 'expense',
      category: 'Utilities',
      transactionDate: new Date(year, month, 5),
      source: 'manual',
    });

    // Food (8-12 entries)
    const foodCount = Math.floor(rand(8, 12));
    for (let i = 0; i < foodCount; i++) {
      const descs = ['Swiggy Order', 'Zomato Delivery', 'Grocery Store', 'Restaurant Dinner',
        'Cafe Coffee Day', 'Haldiram Snacks', 'BigBasket Groceries'];
      transactions.push({
        userId: user._id,
        description: descs[Math.floor(Math.random() * descs.length)],
        amount: rand(150, 1800),
        transactionType: 'expense',
        category: 'Food',
        transactionDate: new Date(year, month, Math.floor(rand(1, days))),
        source: 'manual',
      });
    }

    // Shopping
    for (let i = 0; i < Math.floor(rand(2, 5)); i++) {
      const descs = ['Amazon Purchase', 'Flipkart Order', 'Myntra Clothes', 'Electronics Store'];
      transactions.push({
        userId: user._id,
        description: descs[Math.floor(Math.random() * descs.length)],
        amount: rand(500, 8000),
        transactionType: 'expense',
        category: 'Shopping',
        transactionDate: new Date(year, month, Math.floor(rand(1, days))),
        source: 'manual',
      });
    }

    // Transportation
    transactions.push({
      userId: user._id,
      description: 'Uber Rides Monthly',
      amount: rand(800, 2500),
      transactionType: 'expense',
      category: 'Transportation',
      transactionDate: new Date(year, month, Math.floor(rand(15, 28))),
      source: 'manual',
    });

    // Entertainment
    transactions.push({
      userId: user._id,
      description: 'Netflix Subscription',
      amount: 649,
      transactionType: 'expense',
      category: 'Entertainment',
      transactionDate: new Date(year, month, 15),
      source: 'manual',
      isRecurring: true,
    });
    transactions.push({
      userId: user._id,
      description: 'Spotify Premium',
      amount: 119,
      transactionType: 'expense',
      category: 'Entertainment',
      transactionDate: new Date(year, month, 15),
      source: 'manual',
      isRecurring: true,
    });

    // Investment (some months)
    if (Math.random() > 0.3) {
      transactions.push({
        userId: user._id,
        description: 'SIP - Mutual Fund',
        amount: rand(3000, 10000),
        transactionType: 'expense',
        category: 'Investments',
        transactionDate: new Date(year, month, 10),
        source: 'manual',
        isRecurring: true,
      });
    }

    // Healthcare (occasional)
    if (Math.random() > 0.6) {
      transactions.push({
        userId: user._id,
        description: 'Medical Consultation',
        amount: rand(300, 1500),
        transactionType: 'expense',
        category: 'Healthcare',
        transactionDate: new Date(year, month, Math.floor(rand(1, days))),
        source: 'manual',
      });
    }
  }

  await Transaction.insertMany(transactions);
  console.log(`Inserted ${transactions.length} transactions`);

  // Current month budgets
  const cm = now.getMonth() + 1;
  const cy = now.getFullYear();
  const budgets = [
    { category: 'Food', monthlyLimit: 12000 },
    { category: 'Shopping', monthlyLimit: 10000 },
    { category: 'Transportation', monthlyLimit: 3000 },
    { category: 'Entertainment', monthlyLimit: 2000 },
    { category: 'Utilities', monthlyLimit: 4000 },
    { category: 'Healthcare', monthlyLimit: 3000 },
    { category: 'Investments', monthlyLimit: 10000 },
  ];

  for (const b of budgets) {
    await Budget.create({ userId: user._id, ...b, month: cm, year: cy });
  }
  console.log('Created budgets for current month');

  console.log('\n✅ Seed complete. Login: demo@monetra.ai / Demo@1234');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
