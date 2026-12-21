import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Transaction from './models/Transaction.js';
import Habit from './models/Habit.js';
import Goal from './models/Goal.js';
import Holding from './models/Holding.js';
import Feedback from './models/Feedback.js';

const DEMO_EMAIL = 'demo@ipseity.app';
const DEMO_PASSWORD = 'Demo@12345';

 
let seed;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const between = (a, b) => Math.round(a + rand() * (b - a));
const pick = (list) => list[Math.floor(rand() * list.length)];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (y, m, day) => new Date(`${y}-${pad(m + 1)}-${pad(day)}T12:00:00`); // midday, so no time zone shifts the day

const now = new Date();
const todayStr = ymd(now);
const daysAgo = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return d; };

function buildData(userId) {
  seed = 20261217;
  const tx = [];
  const add = (type, amount, category, date, note) => {
    if (ymd(date) > todayStr) return; // never in the future
    tx.push({ user: userId, type, amount, category, date, note });
  };

  for (let back = 5; back >= 0; back--) {
    const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const y = first.getFullYear(), m = first.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    const day = (n) => Math.min(n, lastDay);

    add('income', 28000, 'Salary', at(y, m, 1), 'Internship stipend');
    if (back !== 4) add('income', between(4000, 9000), 'Freelance', at(y, m, day(between(12, 22))), 'Logo and poster design work');
    if (back === 2) add('income', 2000, 'Gift', at(y, m, 14), 'Birthday money from family');

    add('expense', 8500, 'Rent', at(y, m, 2), 'PG rent');
    add('expense', 399, 'Bills', at(y, m, 4), 'Mobile recharge');
    add('expense', 499, 'Bills', at(y, m, 6), 'Wi-Fi share');
    add('expense', between(550, 900), 'Bills', at(y, m, day(10)), 'Electricity share');
    add('expense', 199, 'Entertainment', at(y, m, 5), 'Netflix');

    for (let i = 0; i < between(16, 20); i++) {
      const kind = pick(['chai', 'lunch', 'lunch', 'dinner', 'swiggy', 'snacks']);
      const [amt, note] = {
        chai: [between(20, 50), 'Chai and snacks'],
        lunch: [between(90, 180), 'Mess / canteen lunch'],
        dinner: [between(120, 250), 'Dinner'],
        swiggy: [between(220, 420), 'Swiggy order'],
        snacks: [between(60, 140), 'Snacks'],
      }[kind];
      add('expense', amt, 'Food', at(y, m, day(between(1, 28))), note);
    }
    add('expense', between(800, 1100), 'Food', at(y, m, day(between(7, 12))), 'Monthly groceries');
    for (let i = 0; i < between(10, 14); i++)
      add('expense', between(20, 160), 'Transport', at(y, m, day(between(1, 28))), pick(['Metro card top-up', 'Auto ride', 'Bus pass', 'Ola ride']));
    if (rand() > 0.35) add('expense', between(600, 2200), 'Shopping', at(y, m, day(between(8, 26))), pick(['Clothes', 'Headphones', 'Shoes', 'Backpack']));
    if (rand() > 0.5) add('expense', between(150, 450), 'Entertainment', at(y, m, day(between(8, 26))), 'Movie with friends');
    if (rand() > 0.6) add('expense', between(200, 650), 'Health', at(y, m, day(between(5, 25))), pick(['Pharmacy', 'Doctor visit']));
    if (back === 3 || back === 1) add('expense', 499, 'Education', at(y, m, day(15)), 'Online course (React)');
  }

  // Habits: completions are 'YYYY-MM-DD' strings
  const dailyDates = (days, missChance, skipToday = false) => {
    const out = [];
    for (let i = skipToday ? 1 : 0; i < days; i++)
      if (rand() > missChance) out.push(ymd(daysAgo(i)));
    return out.reverse();
  };
  const streakDates = (len) => Array.from({ length: len }, (_, i) => ymd(daysAgo(i))).reverse();
  const weekly = [];
  for (let w = 0; w < 8; w++) if (w !== 3) weekly.push(ymd(daysAgo(w * 7)));
  const monthly = [];
  for (let b = 3; b >= 0; b--) monthly.push(ymd(new Date(now.getFullYear(), now.getMonth() - b, 3)));

  const habits = [
    { user: userId, name: 'Log every expense', frequency: 'daily', completions: streakDates(12) },
    { user: userId, name: 'Save ₹100 a day', frequency: 'daily', completions: [...new Set([...dailyDates(40, 0.2, true), ...streakDates(7)])].sort() },
    { user: userId, name: 'No Swiggy on weekdays', frequency: 'daily', completions: [...new Set([...dailyDates(30, 0.35, true), ...streakDates(3)])].sort() },
    { user: userId, name: 'Review weekly budget', frequency: 'weekly', completions: weekly.filter((d) => d <= todayStr).reverse() },
    { user: userId, name: 'Invest in SIP', frequency: 'monthly', completions: monthly.filter((d) => d <= todayStr) },
  ];

  const inMonths = (n) => new Date(now.getFullYear(), now.getMonth() + n, 28);
  const goals = [
    { user: userId, name: 'New laptop', targetAmount: 60000, savedAmount: 27500, deadline: inMonths(5) },
    { user: userId, name: 'Emergency fund', targetAmount: 50000, savedAmount: 18500, deadline: inMonths(10) },
    { user: userId, name: 'Goa trip with friends', targetAmount: 15000, savedAmount: 15000, deadline: inMonths(1) },
  ];

  const monthsBack = (n, d = 5) => new Date(now.getFullYear(), now.getMonth() - n, d, 12);
  const holdings = [
    { user: userId, name: 'Nifty 50 index fund', kind: 'investment', category: 'Mutual funds', amount: 12400, date: monthsBack(5) },
    { user: userId, name: 'Monthly SIP: flexi cap fund', kind: 'investment', category: 'SIP', amount: 6300, date: monthsBack(3) },
    { user: userId, name: 'Bank fixed deposit', kind: 'investment', category: 'Fixed deposit', amount: 20000, date: monthsBack(4) },
    { user: userId, name: 'Digital gold', kind: 'investment', category: 'Gold', amount: 4800, date: monthsBack(2) },
    { user: userId, name: 'Second-hand scooter', kind: 'asset', category: 'Vehicle', amount: 38000, date: monthsBack(5) },
    { user: userId, name: 'Gold chain (gift)', kind: 'asset', category: 'Jewellery', amount: 15000, date: monthsBack(5) },
    { user: userId, name: 'Cash at home', kind: 'asset', category: 'Cash in hand', amount: 2500, date: monthsBack(1) },
  ];

  const feedback = [
    { user: userId, type: 'feedback', message: 'Love the net worth chart. It would be great to export my expenses as a CSV file.', status: 'open' },
    { user: userId, type: 'complaint', message: 'My weekly habit showed as not done even though I ticked it on Sunday.', status: 'resolved',
      reply: 'Thanks for reporting this. Weeks now start on Monday, so a Sunday tick counts for the week that just ended. It should show correctly now.' },
  ];

  return { tx, habits, goals, holdings, feedback };
}

async function main() {
  const dry = process.argv.includes('--dry');
  const fakeId = new mongoose.Types.ObjectId();
  const data = buildData(fakeId);
  const docs = [
    ...data.tx.map((d) => new Transaction(d)), ...data.habits.map((d) => new Habit(d)),
    ...data.goals.map((d) => new Goal(d)), ...data.holdings.map((d) => new Holding(d)),
    ...data.feedback.map((d) => new Feedback(d)),
  ];
  for (const d of docs) {
    try { await d.validate(); } catch (e) { throw new Error('Invalid sample data: ' + e.message); }
  }

  const income = data.tx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = data.tx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  console.log(`Data checked: ${data.tx.length} transactions, ${data.habits.length} habits, ${data.goals.length} goals, ${data.holdings.length} holdings, ${data.feedback.length} feedback.`);
  console.log(`6-month income ₹${income.toLocaleString('en-IN')}, expenses ₹${expense.toLocaleString('en-IN')}, saved ₹${(income - expense).toLocaleString('en-IN')}`);
  if (dry) return;

  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing. Run this from the server folder that has your .env file.');
  await mongoose.connect(process.env.MONGO_URI);

  const old = await User.findOne({ email: DEMO_EMAIL });
  if (old) {
    const filter = { user: old._id };
    await Promise.all([Transaction, Habit, Goal, Holding, Feedback].map((M) => M.deleteMany(filter)));
    await User.deleteOne({ _id: old._id });
  }
  const user = await User.create({
    name: 'Aarav Sharma', email: DEMO_EMAIL, password: await bcrypt.hash(DEMO_PASSWORD, 10),
    occupation: 'Engineering student and intern', monthlyIncome: 28000,
    financialGoal: 'Buy a laptop and build a ₹50,000 emergency fund by next year',
  });
  const real = buildData(user._id);
  await Transaction.insertMany(real.tx);
  await Habit.insertMany(real.habits);
  await Goal.insertMany(real.goals);
  await Holding.insertMany(real.holdings);
  await Feedback.insertMany(real.feedback);
  console.log(`\nDone. Log in with  ${DEMO_EMAIL}  /  ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e.message); process.exit(1); });