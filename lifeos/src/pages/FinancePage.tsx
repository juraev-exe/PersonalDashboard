// ============================================
// LifeOS — Finance Page (Income & Expense Tracker)
// ============================================

import React, { useState, useMemo } from 'react';
import { useFinanceStore } from '../stores/financeStore';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { useToastStore } from '../stores/toastStore';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/financeCategories';
import { useCreateRequest } from '../hooks/useCreateRequest';
import type { Transaction } from '../stores/financeStore';
import { ArrowDownLeft, ArrowUpRight, ChartPie, Plus, ReceiptText, Trash2, Wallet } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import ShareDonut from '../components/ui/ShareDonut';
import StatTile from '../components/ui/StatTile';
import SwipeRow from '../components/ui/SwipeRow';

const money = (value: number) => value.toLocaleString(undefined, { style: 'currency', currency: 'USD' });
const wholeMoney = (value: number) => value.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export default function FinancePage() {
  const transactions = useFinanceStore((s) => s.transactions);
  const addTransaction = useFinanceStore((s) => s.addTransaction);
  const deleteTransaction = useFinanceStore((s) => s.deleteTransaction);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Filtering states
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategory, setFilterCategory] = useState('all');

  useCreateRequest(() => setIsModalOpen(true));

  const handleTypeChange = (newType: 'income' | 'expense') => {
    setType(newType);
    setCategory(newType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      useToastStore.getState().show({ id: `amount-${Date.now()}`, message: 'Enter an amount above 0.', warning: true });
      return;
    }

    await addTransaction({
      type,
      amount: Number(amount),
      category,
      description,
      date,
    });

    setIsModalOpen(false);
    // Reset form
    setAmount('');
    setDescription('');
    setDate(format(new Date(), 'yyyy-MM-dd'));
  };

  // Financial calculations
  const totalIncome = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const totalExpense = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const balance = totalIncome - totalExpense;

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return [...transactions]
      .filter((t) => {
        const matchesSearch = t.description.toLowerCase().includes(search.toLowerCase()) ||
          t.category.toLowerCase().includes(search.toLowerCase());
        const matchesType = filterType === 'all' || t.type === filterType;
        const matchesCategory = filterCategory === 'all' || t.category === filterCategory;
        return matchesSearch && matchesType && matchesCategory;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, search, filterType, filterCategory]);

  // Chart data (Expense breakdown)
  const chartData = useMemo(() => {
    const expenseData: Record<string, number> = {};
    transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        expenseData[t.category] = (expenseData[t.category] || 0) + t.amount;
      });

    return Object.keys(expenseData).map((cat) => ({
      name: cat,
      value: expenseData[cat],
    }));
  }, [transactions]);

  const spent = type === 'expense';

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Finance" subtitle="What comes in and what goes out.">
        <button type="button" onClick={() => setIsModalOpen(true)} className="btn btn-primary"><Plus size={16} /> Add transaction</button>
      </PageBanner>

      <div className="grid gap-3.5 md:grid-cols-3">
        <StatTile icon={Wallet} tone="blue" label="Balance" value={money(balance)} note="Everything in, minus everything out" />
        <StatTile icon={ArrowDownLeft} tone="green" label="Came in" value={money(totalIncome)} />
        <StatTile icon={ArrowUpRight} tone="coral" label="Went out" value={money(totalExpense)} />
      </div>

      <div className="grid gap-5 items-start max-md:gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Transactions">
          <CardHead icon={ReceiptText} title="Transactions" subtitle={`${filteredTransactions.length} shown`} />
          <div className="flex flex-wrap items-center gap-2.5">
            <input type="text" placeholder="Search" aria-label="Search transactions" value={search} onChange={(e) => setSearch(e.target.value)} className="input flex-1 min-w-[140px]" />
            <div className="segmented" role="group" aria-label="Kind">
              {(['all', 'expense', 'income'] as const).map((kind) => (
                <button key={kind} type="button" aria-pressed={filterType === kind} onClick={() => setFilterType(kind)}>{kind === 'all' ? 'All' : kind === 'expense' ? 'Out' : 'In'}</button>
              ))}
            </div>
            <select aria-label="Category" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="input w-auto! max-sm:w-full!">
              <option value="all">All categories</option>
              {[...new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES])].map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>

          {filteredTransactions.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-muted-foreground">{transactions.length === 0 ? 'Nothing added yet.' : 'Nothing matches.'}</p>
          ) : (
            <ul className="flex flex-col overflow-y-auto max-h-[520px] px-2.5 -mx-2.5">
              <AnimatePresence initial={false}>
                {filteredTransactions.map((t) => {
                  const name = t.description || t.category;
                  const income = t.type === 'income';
                  const remove = () => deleteWithUndo({ collection: 'transactions', item: t, name, remove: deleteTransaction, reload: useFinanceStore.getState().loadTransactions });
                  return (
                    <motion.li key={t.id} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -50 }} transition={{ duration: 0.15 }} data-tone={income ? 'green' : 'coral'}>
                      <SwipeRow name={name} onDelete={remove} className="list-row">
                      <span className="tone-icon">{income ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[14px] font-medium text-foreground truncate">{name}</span>
                        <span className="block text-[12.5px] text-muted-foreground truncate">{t.description ? `${t.category}, ` : ''}{format(parseISO(t.date), 'd MMM yyyy')}</span>
                      </span>
                      <span className="text-[14.5px] font-semibold tabular-nums shrink-0" style={{ color: income ? 'var(--green-ink)' : 'var(--foreground)' }}>{income ? '+' : '-'}{money(t.amount)}</span>
                      <button
                        type="button"
                        aria-label={`Delete ${name}`}
                        onClick={() => void remove()}
                        className="btn btn-ghost btn-icon shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                      </SwipeRow>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </section>

        <section className="tendly-card p-5 flex flex-col gap-5 min-w-0" aria-label="Where it goes">
          <CardHead icon={ChartPie} tone="coral" title="Where it goes" subtitle={chartData.length ? 'All spending so far' : 'Spending shows up here once you add some'} />
          {chartData.length > 0 && <ShareDonut parts={chartData} order={EXPENSE_CATEGORIES} format={wholeMoney} caption="spent" />}
        </section>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add transaction"
        footer={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="transaction-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="transaction-form" onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="segmented" role="group" aria-label="Kind">
            <button type="button" aria-pressed={spent} onClick={() => handleTypeChange('expense')} className="flex-1">Money out</button>
            <button type="button" aria-pressed={!spent} onClick={() => handleTypeChange('income')} className="flex-1">Money in</button>
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            <Field label="Amount in $" htmlFor="transaction-amount">
              <input id="transaction-amount" type="number" inputMode="decimal" step="0.01" min="0.01" required placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} className="input" />
            </Field>
            <Field label="Category" htmlFor="transaction-category">
              <select id="transaction-category" value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                {(spent ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </Field>
            <Field label="Date" htmlFor="transaction-date">
              <input id="transaction-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input" />
            </Field>
            <Field label="Description" htmlFor="transaction-description">
              <input id="transaction-description" type="text" placeholder={spent ? 'Groceries' : 'June salary'} value={description} onChange={(e) => setDescription(e.target.value)} className="input" />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
