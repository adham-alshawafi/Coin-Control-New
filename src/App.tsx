/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Bell, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown,
  ChevronUp,
  LayoutDashboard, 
  Receipt, 
  Sparkles, 
  Wallet, 
  Calendar as CalendarIcon,
  TrendingUp,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Coins,
  Check,
  X,
  Edit2,
  RefreshCw,
  Trash2,
  Download,
  Settings,
  Plus
} from 'lucide-react';
import { Transaction, Budget } from './types';
import Markdown from 'react-markdown';
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const CATEGORIES = [
  'Housing', 'Utilities', 'Subscriptions', 'Income', 'Trading', 'Groceries', 'Dining', 'Transportation', 'Entertainment', 'Health', 'Other'
];

const ACCOUNT_OPTIONS = ['USD', 'BTC', 'ETH', 'SOL', 'Savings', 'Credit Card'];

export default function App() {
  const [categories, setCategories] = useState(['Housing', 'Utilities', 'Subscriptions', 'Income', 'Trading', 'Groceries', 'Dining', 'Transportation', 'Entertainment', 'Health', 'Other']);
  const [accountOptions, setAccountOptions] = useState(['USD', 'BTC', 'ETH', 'SOL', 'Savings', 'Credit Card']);
  const [transactionTypes, setTransactionTypes] = useState(['expense', 'income']);
  const [activeTab, setActiveTab] = useState('Month');
  const [selectedDate, setSelectedDate] = useState(10);
  const [accountFilter, setAccountFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('2026-05-01');
  const [endDate, setEndDate] = useState('2026-05-07');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState('Dashboard');
  const [searchTerm, setSearchTerm] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant', content: string }[]>([
    { role: 'assistant', content: 'Hello! I am your AI Finance Assistant. How can I help you today? You can ask about your spending or tell me to add a transaction like "I spent $20 on sushi today".' }
  ]);
  const [aiInputValue, setAiInputValue] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isCategorizing, setIsCategorizing] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ key: 'date' | 'amount' | 'category' | 'title', direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
  const [transactionToEdit, setTransactionToEdit] = useState<Transaction | null>(null);
  const [budgets, setBudgets] = useState<Budget[]>([
    { category: 'Housing', limit: 2000 },
    { category: 'Groceries', limit: 500 },
    { category: 'Dining', limit: 300 },
    { category: 'Transportation', limit: 200 },
    { category: 'Entertainment', limit: 150 },
    { category: 'Subscriptions', limit: 100 },
  ]);

  const [allTransactions, setAllTransactions] = useState<Transaction[]>([
    {
      id: '1',
      title: 'Monthly Rent',
      provider: 'Property Mgmt',
      amount: -1200.00,
      type: 'expense',
      status: 'completed',
      date: '2026-05-01',
      categoryIcon: 'home',
      account: 'USD',
      category: 'Housing'
    },
    {
      id: '2',
      title: 'Electric Bill',
      provider: 'Utility Provider Inc.',
      amount: -142.50,
      type: 'expense',
      status: 'due',
      date: '2026-05-12',
      categoryIcon: 'zap',
      account: 'USD'
    },
    {
      id: '3',
      title: 'Netflix Premium',
      provider: 'Subscription Renewal',
      amount: -19.99,
      type: 'expense',
      status: 'scheduled',
      date: '2026-05-12',
      categoryIcon: 'tv',
      account: 'USD'
    },
    {
      id: '6',
      title: 'Grocery Store',
      provider: 'Whole Foods',
      amount: -85.20,
      type: 'expense',
      status: 'completed',
      date: '2026-05-02',
      categoryIcon: 'shopping-cart',
      account: 'USD'
    }
  ]);

  const [editingCategoryTxId, setEditingCategoryTxId] = useState<string | null>(null);

  const runAICategorization = async () => {
    const toCategorize = allTransactions.filter(tx => !tx.category && !tx.suggestedCategory);
    if (toCategorize.length === 0) return;

    setIsCategorizing(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Categorize the following transactions into one of these categories: ${categories.join(', ')}.
        Return a JSON object where keys are transaction IDs and values are the suggested categories.
        Transactions:
        ${JSON.stringify(toCategorize.map(tx => ({ id: tx.id, title: tx.title, provider: tx.provider, amount: tx.amount })))}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: toCategorize.reduce((acc, tx) => {
              acc[tx.id] = { type: Type.STRING };
              return acc;
            }, {} as any)
          }
        }
      });

      const suggestions = JSON.parse(response.text);
      setAllTransactions(prev => prev.map(tx => {
        if (suggestions[tx.id]) {
          return { ...tx, suggestedCategory: suggestions[tx.id] };
        }
        return tx;
      }));
    } catch (error) {
      console.error("AI Categorization failed:", error);
    } finally {
      setIsCategorizing(false);
    }
  };

  const accounts = useMemo(() => ['All', ...accountOptions], [accountOptions]);

  const setPeriodRange = (period: 'today' | 'week' | 'month' | 'year') => {
    const now = new Date('2026-05-10');
    let start = new Date(now);
    let end = new Date(now);

    if (period === 'today') {
      // already set
    } else if (period === 'week') {
      start.setDate(now.getDate() - 7);
    } else if (period === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === 'year') {
      start = new Date(now.getFullYear(), 0, 1);
    }

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  };

  const quickUpdateTx = (id: string, updates: Partial<Transaction>) => {
    setAllTransactions(prev => prev.map(tx => 
      tx.id === id ? { ...tx, ...updates, suggestedCategory: updates.category ? undefined : tx.suggestedCategory } : tx
    ));
    setEditingCategoryTxId(null);
  };

  const deleteTransaction = (id: string) => {
    if (window.confirm('Are you sure you want to delete this transaction?')) {
      setAllTransactions(prev => prev.filter(tx => tx.id !== id));
      if (expandedTxId === id) setExpandedTxId(null);
    }
  };

  const startEditing = (tx: Transaction) => {
    setTransactionToEdit(tx);
    setActiveView('Analytics');
  };

  const handleSort = (key: 'date' | 'amount' | 'category' | 'title') => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const filteredTransactions = useMemo(() => {
    let result = allTransactions.filter(tx => {
      const matchesAccount = accountFilter === 'All' || tx.account === accountFilter;
      const matchesTypeFilter = typeFilter === 'all' || tx.type === typeFilter;
      const txDate = new Date(tx.date);
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(endDate) : null;
      
      const matchesDate = (!start || txDate >= start) && (!end || txDate <= end);
      
      // Advanced Search Logic
      let matchesSearch = true;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const searchAmount = parseFloat(term);
        const now = new Date('2026-05-10');
        
        const matchesText = tx.title.toLowerCase().includes(term) || 
                          tx.provider.toLowerCase().includes(term) || 
                          (tx.category && tx.category.toLowerCase().includes(term));
        
        const matchesType = (term.includes('income') && tx.type === 'income') || 
                           (term.includes('expense') && tx.type === 'expense');

        const matchesAmount = !isNaN(searchAmount) && Math.abs(tx.amount) === Math.abs(searchAmount);

        // Date keyword support
        let matchesDateKeyword = false;
        if (term.includes('today')) {
          matchesDateKeyword = tx.date === '2026-05-10';
        } else if (term.includes('yesterday')) {
          const yesterday = new Date(now);
          yesterday.setDate(now.getDate() - 1);
          matchesDateKeyword = tx.date === yesterday.toISOString().split('T')[0];
        } else if (term.includes('may')) {
          matchesDateKeyword = tx.date.startsWith('2026-05');
        }
        
        matchesSearch = matchesText || matchesType || matchesAmount || matchesDateKeyword;
      }

      return matchesAccount && matchesTypeFilter && matchesDate && matchesSearch;
    });

    result.sort((a, b) => {
      const { key, direction } = sortConfig;
      let valA: any = a[key] || '';
      let valB: any = b[key] || '';

      if (key === 'amount') {
        valA = Math.abs(a.amount);
        valB = Math.abs(b.amount);
      }

      if (valA < valB) return direction === 'asc' ? -1 : 1;
      if (valA > valB) return direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [allTransactions, accountFilter, startDate, endDate, sortConfig]);

  const totalIncome = useMemo(() => filteredTransactions
    .filter(tx => tx.type === 'income')
    .reduce((acc, tx) => acc + tx.amount, 0), [filteredTransactions]);
  
  const totalExpenses = useMemo(() => Math.abs(
    filteredTransactions
      .filter(tx => tx.type === 'expense')
      .reduce((acc, tx) => acc + tx.amount, 0)
  ), [filteredTransactions]);

  const totalBalance = totalIncome - totalExpenses;

  const getStatsForPeriod = (days: number) => {
    const now = new Date('2026-05-10');
    const cutoff = new Date(now);
    cutoff.setDate(now.getDate() - days);
    
    const relevant = allTransactions.filter(tx => new Date(tx.date) >= cutoff && new Date(tx.date) <= now);
    const income = relevant.filter(tx => tx.type === 'income').reduce((acc, tx) => acc + tx.amount, 0);
    const expense = Math.abs(relevant.filter(tx => tx.type === 'expense').reduce((acc, tx) => acc + tx.amount, 0));
    return { income, expense, net: income - expense };
  };

  const dayStats = getStatsForPeriod(1);
  const weekStats = getStatsForPeriod(7);
  const monthStats = getStatsForPeriod(30);
  const yearStats = getStatsForPeriod(365);

  const categorySpending = useMemo(() => {
    const spending: Record<string, number> = {};
    const now = new Date('2026-05-10');
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    allTransactions
      .filter(tx => tx.type === 'expense' && tx.category && new Date(tx.date) >= startOfMonth)
      .forEach(tx => {
        spending[tx.category!] = (spending[tx.category!] || 0) + Math.abs(tx.amount);
      });
    return spending;
  }, [allTransactions]);

  const updateBudget = (category: string, limit: number) => {
    setBudgets(prev => {
      const exists = prev.find(b => b.category === category);
      if (exists) {
        return prev.map(b => b.category === category ? { ...b, limit } : b);
      }
      return [...prev, { category, limit }];
    });
  };

  const handleAiChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInputValue.trim() || isAiLoading) return;

    const userMessage = aiInputValue.trim();
    setChatMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setAiInputValue('');
    setIsAiLoading(true);

    try {
      const chat = ai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction: `You are a helpful Financial Assistant. You have access to the user's transactions: ${JSON.stringify(allTransactions)}.
          Users can ask questions about their spending, or request to add a transaction.
          To ADD a transaction:
          1. Output a JSON command starting with "FIX_TRANSACTION:" followed by the transaction object. 
          2. Always try to find: title, amount (negative for expenses), type, provider, date, category, and notes.
          3. Follow the JSON with a human-readable structured summary text formatted as a bulleted list.
          
          Example: "I spent $50 on groceries yesterday" -> "FIX_TRANSACTION:{\"title\":\"Groceries\",\"amount\":-50,\"type\":\"expense\",\"date\":\"2026-05-09\",\"category\":\"Groceries\",\"provider\":\"Store\"}
          SUMMARY:
          - Title: Groceries
          - Amount: $50.00 (Expense)
          - Date: 2026-05-09
          - Category: Groceries"
  
          Today's date is 2026-05-10. Current accounts: ${accountOptions.join(', ')}.
          Categories available: ${categories.join(', ')}.`
        }
      });

      const result = await chat.sendMessage({ message: userMessage });
      const text = result.text;

      if (text.includes('FIX_TRANSACTION:')) {
        const parts = text.split('FIX_TRANSACTION:');
        const afterFix = parts[1].trim();
        const jsonEndIndex = afterFix.indexOf('}') + 1;
        const jsonStr = afterFix.substring(0, jsonEndIndex);
        const remainingText = afterFix.substring(jsonEndIndex).trim();

        try {
          const newTxData = JSON.parse(jsonStr);
          const newTx: Transaction = {
            id: Math.random().toString(36).substr(2, 9),
            title: newTxData.title || 'AI Entry',
            provider: newTxData.provider || 'AI Assistant',
            amount: newTxData.amount,
            type: newTxData.type || (newTxData.amount > 0 ? 'income' : 'expense'),
            status: 'completed',
            date: newTxData.date || new Date().toISOString().split('T')[0],
            category: newTxData.category,
            categoryIcon: 'sparkles',
            account: newTxData.account || 'USD',
            notes: newTxData.notes || '',
          };
          setAllTransactions(prev => [newTx, ...prev]);
          
          let confirmationText = remainingText || `I've successfully added this transaction to your history.`;
          if (!confirmationText.includes('SUMMARY:')) {
            confirmationText = `### Transaction Confirmed\n\n${confirmationText}\n\n**Details:**\n- **Asset:** ${newTx.title}\n- **Amount:** ${Math.abs(newTx.amount).toFixed(2)} (${newTx.type})\n- **Date:** ${newTx.date}\n- **Category:** ${newTx.category}\n- **Account:** ${newTx.account}`;
          }
          
          setChatMessages(prev => [...prev, { role: 'assistant', content: confirmationText }]);
        } catch (e) {
          setChatMessages(prev => [...prev, { role: 'assistant', content: text }]);
        }
      } else {
        setChatMessages(prev => [...prev, { role: 'assistant', content: text }]);
      }
    } catch (error) {
      console.error("AI Chat failed:", error);
      setChatMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I encountered an error processing your request." }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Title', 'Provider', 'Account', 'Category', 'Amount', 'Type', 'Status', 'Notes'];
    const rows = filteredTransactions.map(tx => [
      tx.date,
      `"${tx.title}"`,
      `"${tx.provider}"`,
      tx.account,
      tx.category || tx.suggestedCategory || '',
      tx.amount.toString(),
      tx.type,
      tx.status,
      `"${tx.notes || ''}"`
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `transactions_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const transactionTable = (
    <section className="bento-card p-0 overflow-hidden">
      <div className="p-4 border-b border-outline flex flex-col xl:flex-row justify-between items-start xl:items-center bg-surface-container-low gap-4 text-[11px]">
        <div className="flex flex-col gap-1">
          <h3 className="headline-sm text-white">{activeView === 'History' ? 'Transaction History' : 'Log History'}</h3>
          <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider">
            {activeView === 'History' ? `Showing ${filteredTransactions.length} items` : 'Date Range Filter'}
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4 w-full xl:w-auto">
          <button
            onClick={runAICategorization}
            disabled={isCategorizing}
            className={`bg-brand-primary/10 text-brand-primary border border-brand-primary/30 px-3 py-2 rounded flex items-center gap-2 hover:bg-brand-primary/20 transition-all ${isCategorizing ? 'animate-pulse cursor-not-allowed' : ''}`}
          >
            <Sparkles className={`w-3.4 h-3.4 ${isCategorizing ? 'animate-spin' : ''}`} />
            <span>{isCategorizing ? 'Categorizing...' : 'AI Categorize'}</span>
          </button>

          <button
            onClick={exportToCSV}
            className="bg-brand-success/10 text-brand-success border border-brand-success/30 px-3 py-2 rounded flex items-center gap-2 hover:bg-brand-success/20 transition-all font-bold"
          >
            <Download className="w-4 h-4" />
            <span className="uppercase">Export CSV</span>
          </button>
          
          <div className="flex items-center gap-1 bg-surface ring-1 ring-outline/30 p-1 rounded">
            {['all', ...transactionTypes].map(t => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 text-[9px] font-bold rounded uppercase transition-all ${
                  typeFilter === t ? 'bg-brand-primary text-black' : 'text-on-surface-variant hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1 ring-1 ring-outline/30 p-2 rounded bg-surface">
            <span className="text-[9px] font-bold text-on-surface-variant uppercase">Start Date</span>
            <input 
              type="date" 
              value={startDate} 
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent text-white font-mono focus:outline-none placeholder:text-on-surface-variant/50"
            />
          </div>
          <div className="flex flex-col gap-1 ring-1 ring-outline/30 p-2 rounded bg-surface">
            <span className="text-[9px] font-bold text-on-surface-variant uppercase">End Date</span>
            <input 
              type="date" 
              value={endDate} 
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent text-white font-mono focus:outline-none placeholder:text-on-surface-variant/50"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto scrollbar-hide ml-auto">
            {accounts.map(acc => (
              <button
                key={acc}
                onClick={() => setAccountFilter(acc)}
                className={`px-3 py-1 text-[10px] font-bold rounded-full transition-all border whitespace-nowrap ${
                  accountFilter === acc 
                    ? 'bg-brand-primary text-black border-brand-primary' 
                    : 'text-on-surface-variant border-outline hover:border-brand-primary/50'
                }`}
              >
                {acc}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="label-md text-[9px] text-on-surface-variant border-b border-outline bg-surface-container-low/50">
              <th className="py-2 px-4 uppercase cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('date')}>
                <div className="flex items-center gap-1">
                  Date {sortConfig.key === 'date' && (sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                </div>
              </th>
              <th className="py-2 px-4 uppercase cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('title')}>
                <div className="flex items-center gap-1">
                  Asset {sortConfig.key === 'title' && (sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                </div>
              </th>
              <th className="py-2 px-4 uppercase">Account</th>
              <th className="py-2 px-4 uppercase cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('category')}>
                <div className="flex items-center gap-1">
                  Category {sortConfig.key === 'category' && (sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                </div>
              </th>
              <th className="py-2 px-4 uppercase text-right cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('amount')}>
                <div className="flex items-center justify-end gap-1">
                  Amount {sortConfig.key === 'amount' && (sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                </div>
              </th>
              <th className="py-2 px-4 text-right uppercase">Status</th>
              <th className="py-2 px-4 text-right uppercase">Actions</th>
              <th className="py-2 px-4 text-right uppercase">Details</th>
            </tr>
          </thead>
          <tbody className="text-[11px] font-mono">
            {filteredTransactions.map((tx, i) => (
              <React.Fragment key={`${tx.id}-${i}`}>
                <tr className={`transaction-row border-b border-outline/30 ${expandedTxId === tx.id ? 'bg-surface-container-high' : ''}`}>
                  <td className="py-2.5 px-4 text-on-surface-variant">{tx.date}</td>
                  <td className="py-2.5 px-4 text-white font-bold">{tx.title}</td>
                  <td className="py-2.5 px-4 font-mono">
                    <button 
                      onClick={() => setEditingCategoryTxId(tx.id)}
                      className="bg-surface-container-high px-1.5 py-0.5 rounded text-[10px] text-on-surface-variant border border-outline/30 hover:border-brand-primary transition-colors cursor-pointer"
                    >
                      {tx.account}
                    </button>
                  </td>
                  <td className="py-2.5 px-4 relative">
                    {tx.category ? (
                      <div className="flex items-center gap-2">
                        <span className="text-white">{tx.category}</span>
                        <button onClick={() => setEditingCategoryTxId(tx.id)} className="text-on-surface-variant hover:text-white transition-colors cursor-pointer">
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </div>
                    ) : tx.suggestedCategory ? (
                      <div className="flex items-center gap-2">
                        <span className="text-brand-primary animate-pulse font-bold">{tx.suggestedCategory}</span>
                        <div className="flex gap-1">
                          <button 
                            onClick={() => quickUpdateTx(tx.id, { category: tx.suggestedCategory! })}
                            className="p-1 bg-brand-success/20 text-brand-success rounded hover:bg-brand-success/30 transition-colors"
                            title="Confirm"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button 
                            onClick={() => setEditingCategoryTxId(tx.id)}
                            className="p-1 bg-brand-primary/20 text-brand-primary rounded hover:bg-brand-primary/30 transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button 
                        onClick={() => setEditingCategoryTxId(tx.id)}
                        className="text-on-surface-variant italic hover:text-brand-primary transition-colors cursor-pointer"
                      >
                        Uncategorized
                      </button>
                    )}

                    {editingCategoryTxId === tx.id && (
                      <div className="absolute left-4 top-10 z-[100] bg-surface-container-high border border-outline rounded-md shadow-2xl p-3 min-w-[220px] animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex flex-col gap-3">
                          {/* Category Section */}
                          <div className="space-y-1.5">
                              <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Category</label>
                              <div className="relative">
                                <input 
                                  type="text" 
                                  defaultValue={tx.category || tx.suggestedCategory || ''}
                                  placeholder="Custom name..."
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      quickUpdateTx(tx.id, { category: e.currentTarget.value });
                                    }
                                  }}
                                  className="w-full bg-surface border border-outline/30 rounded px-2 py-1.5 text-[10px] text-white focus:outline-none focus:border-brand-primary"
                                />
                                <div className="absolute right-2 top-1.5 text-[9px] text-on-surface-variant pointer-events-none">↵</div>
                              </div>
                              <div className="flex flex-wrap gap-1 mt-1 max-h-[100px] overflow-y-auto scrollbar-hide py-1">
                                {categories.map(cat => (
                                  <button
                                    key={cat}
                                    onClick={() => quickUpdateTx(tx.id, { category: cat })}
                                    className={`px-2 py-1 text-[9px] rounded border transition-colors ${
                                      tx.category === cat 
                                        ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/50' 
                                        : 'text-on-surface-variant border-outline/20 hover:text-white hover:border-brand-primary/50'
                                    }`}
                                  >
                                    {cat}
                                  </button>
                                ))}
                                <button
                                  onClick={() => {
                                    const newCat = prompt('Enter new category:');
                                    if (newCat && !categories.includes(newCat)) {
                                      setCategories(prev => [...prev, newCat]);
                                      quickUpdateTx(tx.id, { category: newCat });
                                    }
                                  }}
                                  className="px-2 py-1 text-[9px] rounded border border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-black transition-colors font-bold"
                                >
                                  + ADD
                                </button>
                              </div>
                          </div>

                          {/* Type Section */}
                          <div className="space-y-1.5 pt-2 border-t border-outline/20">
                              <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Type</label>
                              <div className="flex flex-wrap gap-1">
                                {transactionTypes.map(t => (
                                  <button
                                    key={t}
                                    onClick={() => quickUpdateTx(tx.id, { type: t })}
                                    className={`px-2 py-1 text-[9px] rounded border transition-colors ${
                                      tx.type === t 
                                        ? 'bg-brand-primary text-black border-brand-primary font-bold' 
                                        : 'text-on-surface-variant border-outline/20 hover:text-white hover:border-brand-primary/50'
                                    }`}
                                  >
                                    {t}
                                  </button>
                                ))}
                                <button
                                  onClick={() => {
                                    const newType = prompt('Enter new type:');
                                    if (newType && !transactionTypes.includes(newType.toLowerCase())) {
                                      setTransactionTypes(prev => [...prev, newType.toLowerCase()]);
                                      quickUpdateTx(tx.id, { type: newType.toLowerCase() });
                                    }
                                  }}
                                  className="px-2 py-1 text-[9px] rounded border border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-black transition-colors font-bold"
                                >
                                  + ADD
                                </button>
                              </div>
                          </div>

                          {/* Account Section */}
                          <div className="space-y-1.5 pt-2 border-t border-outline/20">
                              <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Account</label>
                              <div className="flex flex-wrap gap-1">
                                {accountOptions.map(acc => (
                                  <button
                                    key={acc}
                                    onClick={() => quickUpdateTx(tx.id, { account: acc })}
                                    className={`px-2 py-1 text-[9px] rounded border transition-colors ${
                                      tx.account === acc 
                                        ? 'bg-brand-primary text-black border-brand-primary font-bold' 
                                        : 'text-on-surface-variant border-outline/20 hover:text-white hover:border-brand-primary/50'
                                    }`}
                                  >
                                    {acc}
                                  </button>
                                ))}
                                <button
                                  onClick={() => {
                                    const newAcc = prompt('Enter new account:');
                                    if (newAcc && !accountOptions.includes(newAcc)) {
                                      setAccountOptions(prev => [...prev, newAcc]);
                                      quickUpdateTx(tx.id, { account: newAcc });
                                    }
                                  }}
                                  className="px-2 py-1 text-[9px] rounded border border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-black transition-colors font-bold"
                                >
                                  + ADD
                                </button>
                              </div>
                          </div>
                          
                          <button 
                            onClick={() => setEditingCategoryTxId(null)}
                            className="text-[9px] text-on-surface-variant hover:text-white hover:bg-brand-error/10 py-1.5 rounded text-center font-bold uppercase transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </td>
                  <td className={`py-2.5 px-4 text-right font-bold ${tx.type === 'income' ? 'text-brand-success' : 'text-brand-error'}`}>
                    {tx.amount > 0 ? '+' : '-'}${Math.abs(tx.amount).toFixed(2)}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <span className={`text-[10px] ${tx.status === 'completed' ? 'bg-brand-success/10 text-brand-success' : 'bg-brand-primary/10 text-brand-primary'} px-1.5 py-0.5 rounded shadow-sm`}>
                      {tx.status === 'completed' ? 'Success' : 'Pending'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                       <button
                         onClick={() => startEditing(tx)}
                         className="p-1 hover:bg-brand-primary/10 text-on-surface-variant hover:text-brand-primary rounded transition-colors"
                         title="Edit"
                       >
                         <Edit2 className="w-3 h-3" />
                       </button>
                       <button
                         onClick={() => deleteTransaction(tx.id)}
                         className="p-1 hover:bg-brand-error/10 text-on-surface-variant hover:text-brand-error rounded transition-colors"
                         title="Delete"
                       >
                         <Trash2 className="w-3 h-3" />
                       </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      onClick={() => setExpandedTxId(expandedTxId === tx.id ? null : tx.id)}
                      className="text-brand-primary hover:bg-brand-primary/10 p-1 rounded transition-colors"
                    >
                      {expandedTxId === tx.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </td>
                </tr>
                {expandedTxId === tx.id && (
                  <tr className="bg-surface-container-low/50 border-b border-outline/30 animate-in fade-in slide-in-from-top-1 duration-200">
                    <td colSpan={8} className="p-4">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-6">
                        <div className="space-y-1">
                          <p className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Provider</p>
                          <p className="text-[12px] text-white font-bold">{tx.provider}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Category</p>
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] text-white font-bold uppercase">{tx.category || tx.suggestedCategory || 'None'}</span>
                            <span className="text-[12px] text-brand-primary font-bold uppercase">{tx.categoryIcon}</span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Status</p>
                          <p className="text-[12px] text-on-surface-variant font-medium capitalize">{tx.status}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Account</p>
                          <p className="text-[12px] text-white font-bold">{tx.account}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Transaction ID</p>
                          <p className="text-[10px] text-on-surface-variant font-mono truncate max-w-[120px]">{tx.id}</p>
                        </div>
                        {tx.notes && (
                          <div className="col-span-2 sm:col-span-5 space-y-1">
                            <p className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Notes</p>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">{tx.notes}</p>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
            {filteredTransactions.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-on-surface-variant text-[11px]">
                  No transactions found for the selected range/account.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="flex min-h-screen bg-surface font-sans text-on-surface">
      {/* Sidebar Navigation */}
      <aside className="w-60 border-r border-outline flex flex-col hidden lg:flex bg-surface-container-low shrink-0 sticky top-0 h-screen">
        <div className="p-4 flex items-center gap-3">
          <div className="w-8 h-8 bg-brand-primary rounded flex items-center justify-center shadow-[0_0_15px_rgba(180,255,54,0.3)]">
            <Coins className="w-5 h-5 text-black" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-white uppercase">
            Coin <span className="text-brand-primary">Control</span>
          </h1>
        </div>
        
        <nav className="flex-1 px-4 space-y-1">
          {[
            { icon: LayoutDashboard, label: 'Dashboard' },
            { icon: Wallet, label: 'Budgets' },
            { icon: CalendarIcon, label: 'Calendar' },
            { icon: Receipt, label: 'Analytics' },
            { icon: Wallet, label: 'Assets' },
            { icon: Sparkles, label: 'AI Entry' },
            { icon: CalendarIcon, label: 'History' },
            { icon: Settings, label: 'Settings' },
          ].map((item) => {
            const isActive = activeView === item.label;
            return (
              <button
                key={item.label}
                onClick={() => setActiveView(item.label)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors ${
                  isActive 
                    ? 'bg-surface-container-high text-brand-primary' 
                    : 'text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                <item.icon className="w-4 h-4" />
                <span className="text-sm font-medium">{item.label}</span>
                {isActive && <div className="ml-auto w-1 h-4 bg-brand-primary rounded-full" />}
              </button>
            );
          })}
        </nav>

        <div className="p-4 bg-surface-container-low border-t border-outline">
          <div className="bg-surface-container-high rounded p-3 mb-4 border border-outline/30">
            <p className="label-md text-brand-primary mb-1">AI TRADE SUGGESTION</p>
            <p className="text-[11px] text-on-surface leading-relaxed italic">
              "Portfolio volatility is high. Consider diversifying into stable pools."
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-slate-700 overflow-hidden ring-1 ring-outline">
               <img src="https://images.unsplash.com/photo-1599566150163-29194dcaad36?q=80&w=100&auto=format&fit=crop" alt="User" />
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-semibold text-white truncate">adham-alshawafi</p>
              <p className="text-[10px] text-on-surface-variant uppercase tracking-wider">Pro Tier</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen">
        {/* Advanced Summary Header */}
        <section className="bg-surface-container-low border-b border-outline px-6 py-3 grid grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
          {[
            { label: 'DAILY', stats: dayStats },
            { label: 'WEEKLY', stats: weekStats },
            { label: 'MONTHLY', stats: monthStats },
            { label: 'YEARLY', stats: yearStats }
          ].map((period) => (
            <div key={period.label} className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-bold text-on-surface-variant tracking-widest">{period.label}</p>
                <div className="flex gap-2 text-[8px] font-mono">
                  <span className="text-brand-success font-bold">+{Math.round(period.stats.income)}</span>
                  <span className="text-brand-error font-bold">-{Math.round(period.stats.expense)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between bg-surface/50 rounded px-2 py-1 border border-outline/10">
                <span className={`text-[12px] font-mono font-bold ${period.stats.net >= 0 ? 'text-brand-success' : 'text-brand-error'}`}>
                  ${Math.abs(period.stats.net).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
                <div className="text-[8px] text-on-surface-variant font-bold uppercase">Net Balance</div>
              </div>
            </div>
          ))}
        </section>

        {/* Header Bar */}
        <header className="h-16 border-b border-outline flex items-center justify-between px-6 bg-surface shrink-0">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Period:</span>
                <div className="flex items-center gap-2 bg-surface-container-high rounded border border-outline/30 px-2 h-8">
                  <input 
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent text-white font-mono text-[11px] focus:text-brand-primary outline-none cursor-pointer"
                  />
                  <span className="text-[9px] text-on-surface-variant font-bold leading-none">{">>>"}</span>
                  <input 
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent text-white font-mono text-[11px] focus:text-brand-primary outline-none cursor-pointer"
                  />
                </div>
              </div>
              
              <div className="hidden md:flex items-center gap-2 px-3 h-8 rounded-full bg-brand-primary/5 border border-brand-primary/20">
                <div className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse" />
                <span className="text-[10px] font-bold text-brand-primary uppercase tracking-tight">
                  {filteredTransactions.length} Transactions Found
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {[
                { label: 'Today', value: 'today' },
                { label: 'This Week', value: 'week' },
                { label: 'This Month', value: 'month' },
                { label: 'This Year', value: 'year' },
              ].map((p) => (
                <button
                  key={p.value}
                  onClick={() => setPeriodRange(p.value as any)}
                  className="px-2 py-0.5 rounded border border-outline/20 text-[9px] font-bold uppercase text-on-surface-variant hover:border-brand-primary hover:text-white transition-all transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-surface-container-high h-10 px-3 flex items-center rounded text-[11px] text-on-surface-variant gap-2 border border-outline hidden sm:flex">
                <Search className="w-3.5 h-3.5" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search income, expense, rent..." 
                  className="bg-transparent border-none outline-none text-white w-48 font-medium placeholder:text-on-surface-variant/50"
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="p-1 hover:text-white transition-colors">
                    <X className="w-3 h-3" />
                  </button>
                )}
            </div>
            <button className="bg-brand-primary text-black text-[11px] font-bold px-4 h-8 rounded hover:bg-brand-primary/80 transition-colors uppercase">
              Deposit
            </button>
            <button className="text-on-surface-variant hover:text-on-surface relative">
              <Bell className="w-5 h-5" />
              <div className="absolute top-0 right-0 w-2 h-2 bg-brand-error rounded-full border-2 border-surface" />
            </button>
          </div>
        </header>

        <div className="flex-1 p-6 space-y-6 pb-24 lg:pb-6">
          {activeView === 'History' ? (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              {transactionTable}
            </div>
          ) : activeView === 'Settings' ? (
            <section className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="headline-md text-white">App Settings</h2>
                  <p className="text-[11px] text-on-surface-variant font-bold uppercase tracking-widest">Manage your preferences and accounts</p>
                </div>
              </div>
              <div className="bento-card p-12 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 bg-surface-container-high rounded-full flex items-center justify-center border border-outline/30">
                  <Settings className="w-8 h-8 text-on-surface-variant" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white mb-2">Settings are coming soon</h3>
                  <p className="text-sm text-on-surface-variant max-w-sm mx-auto">
                    We are working on bringing you more customization options, notification preferences, and account management tools.
                  </p>
                </div>
                <button 
                  onClick={() => setActiveView('Dashboard')}
                  className="bg-brand-primary text-black px-6 py-2 rounded-full text-xs font-bold uppercase"
                >
                  Return to Dashboard
                </button>
              </div>
            </section>
          ) : activeView === 'AI Entry' ? (
            <section className="max-w-4xl mx-auto min-h-[700px] flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="flex items-center justify-between mb-8 shrink-0">
                <div>
                  <h2 className="headline-md text-white flex items-center gap-3">
                    <Sparkles className="w-8 h-8 text-brand-primary" />
                    AI Finance Assistant
                  </h2>
                  <p className="text-[11px] text-on-surface-variant font-bold uppercase tracking-widest">Ask questions or add transactions naturally</p>
                </div>
                <button onClick={() => setActiveView('Dashboard')} className="text-on-surface-variant hover:text-white transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 bg-surface-container-high/20 border border-outline/30 rounded-xl flex flex-col overflow-hidden mb-4">
                <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
                  {chatMessages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed markdown-body ${
                        msg.role === 'user' 
                          ? 'bg-brand-primary text-black font-medium' 
                          : 'bg-surface-container-high border border-outline/30 text-white'
                      }`}>
                        <Markdown>{msg.content}</Markdown>
                      </div>
                    </div>
                  ))}
                  {isAiLoading && (
                    <div className="flex justify-start">
                      <div className="bg-surface-container-high border border-outline/30 text-white rounded-2xl p-4 font-mono text-[10px] flex items-center gap-3">
                        <div className="w-1.5 h-1.5 bg-brand-primary rounded-full animate-bounce" />
                        <div className="w-1.5 h-1.5 bg-brand-primary rounded-full animate-bounce [animation-delay:0.2s]" />
                        <div className="w-1.5 h-1.5 bg-brand-primary rounded-full animate-bounce [animation-delay:0.4s]" />
                        <span>PROCESSING...</span>
                      </div>
                    </div>
                  )}
                </div>

                <form onSubmit={handleAiChat} className="p-4 bg-surface-container-high/40 border-t border-outline/30 flex gap-3">
                  <input 
                    type="text"
                    value={aiInputValue}
                    onChange={(e) => setAiInputValue(e.target.value)}
                    placeholder="Ask a question or enter a transaction..."
                    className="flex-1 bg-surface border border-outline/30 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors"
                  />
                  <button 
                    disabled={isAiLoading || !aiInputValue.trim()}
                    type="submit" 
                    className="bg-brand-primary text-black font-bold px-6 rounded-lg hover:bg-brand-primary/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    <span>SEND</span>
                    <Sparkles className="w-4 h-4" />
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
                <button 
                  onClick={() => setAiInputValue("How much did I spend on food this month?")}
                  className="bg-surface-container p-3 rounded-lg border border-outline/20 text-left hover:border-brand-primary transition-colors group"
                >
                  <p className="text-[10px] text-on-surface-variant font-bold uppercase mb-1">Analyze Spending</p>
                  <p className="text-[11px] text-white group-hover:text-brand-primary transition-colors">"Analyze my food budget..."</p>
                </button>
                <button 
                  onClick={() => setAiInputValue("Check my budget for Housing")}
                  className="bg-surface-container p-3 rounded-lg border border-outline/20 text-left hover:border-brand-primary transition-colors group"
                >
                  <p className="text-[10px] text-on-surface-variant font-bold uppercase mb-1">Check Budgets</p>
                  <p className="text-[11px] text-white group-hover:text-brand-primary transition-colors">"Am I over my rent budget?"</p>
                </button>
                 <button 
                  onClick={() => setAiInputValue("I spent $50 on gas today")}
                  className="bg-surface-container p-3 rounded-lg border border-outline/20 text-left hover:border-brand-primary transition-colors group"
                >
                  <p className="text-[10px] text-on-surface-variant font-bold uppercase mb-1">Quick Input</p>
                  <p className="text-[11px] text-white group-hover:text-brand-primary transition-colors">"Spent $50 on gas today"</p>
                </button>
              </div>
            </section>
          ) : activeView === 'Budgets' ? (
            <section className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="headline-md text-white">Monthly Budgets</h2>
                  <p className="text-[11px] text-on-surface-variant font-bold uppercase tracking-widest">Manage your spending limits by category</p>
                </div>
                <button onClick={() => setActiveView('Dashboard')} className="text-on-surface-variant hover:text-white transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categories.map(category => {
                  const budget = budgets.find(b => b.category === category);
                  const actual = categorySpending[category] || 0;
                  const percentage = budget ? Math.min(100, (actual / budget.limit) * 100) : 0;
                  
                  return (
                    <div key={category} className="bento-card p-6 border-l-4 transition-all hover:scale-[1.01]" style={{ borderLeftColor: percentage > 100 ? 'var(--color-brand-error)' : percentage > 80 ? 'var(--color-brand-warning)' : 'var(--color-brand-primary)' }}>
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h4 className="text-white font-bold text-sm">{category}</h4>
                          <p className="text-[10px] text-on-surface-variant uppercase font-bold tracking-tighter">Budget Status</p>
                        </div>
                        <div className="text-right">
                          <input 
                            type="number"
                            value={budget?.limit || 0}
                            onChange={(e) => updateBudget(category, parseFloat(e.target.value) || 0)}
                            className="bg-surface-container-high border border-outline/30 rounded px-2 py-1 text-xs text-white w-24 text-right font-mono focus:border-brand-primary outline-none"
                          />
                          <p className="text-[8px] text-on-surface-variant uppercase mt-1">Set Limit</p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] font-mono">
                          <span className="text-on-surface-variant">Spent: <span className="text-white font-bold">${actual.toFixed(2)}</span></span>
                          <span className={`${percentage > 100 ? 'text-brand-error' : 'text-brand-primary'} font-bold`}>{percentage.toFixed(1)}%</span>
                        </div>
                        <div className="h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                          <div 
                            className={`h-full transition-all duration-500 rounded-full ${percentage > 100 ? 'bg-brand-error' : percentage > 80 ? 'bg-brand-warning' : 'bg-brand-primary'}`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[9px] text-on-surface-variant uppercase font-bold">
                          <span>$0</span>
                          <span>Remaining: ${(budget ? Math.max(0, budget.limit - actual) : 0).toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : activeView === 'Calendar' ? (
            <section className="bento-card min-h-[800px] flex flex-col animate-in fade-in zoom-in-95 duration-500">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="headline-md text-white">Financial Calendar</h2>
                  <p className="text-[11px] text-on-surface-variant font-bold uppercase">Activity heatmap for May 2026</p>
                </div>
                <div className="flex gap-4">
                  <div className="flex items-center gap-2 text-[10px] text-on-surface-variant">
                    <div className="w-2 h-2 rounded-full bg-brand-success" /> Income
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-on-surface-variant">
                    <div className="w-2 h-2 rounded-full bg-brand-error" /> Expense
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-px bg-outline/40 border border-outline/40 flex-1">
                {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(d => (
                  <div key={d} className="bg-surface-container-low p-2 text-center text-[9px] font-bold text-on-surface-variant">{d}</div>
                ))}
                {Array.from({ length: 35 }, (_, i) => {
                  const day = i - 4;
                  if (day < 1 || day > 31) return <div key={i} className="bg-surface-container-low/20" />;
                  
                  const dateStr = `2026-05-${day.toString().padStart(2, '0')}`;
                  const dayTxs = allTransactions.filter(tx => tx.date === dateStr);
                  const dayIncome = dayTxs.filter(tx => tx.type === 'income').reduce((acc, tx) => acc + tx.amount, 0);
                  const dayExpense = Math.abs(dayTxs.filter(tx => tx.type === 'expense').reduce((acc, tx) => acc + tx.amount, 0));

                  return (
                    <button 
                      key={i} 
                      onClick={() => {
                        setSelectedDate(day);
                        setActiveView('Dashboard');
                      }}
                      className="bg-surface p-2 flex flex-col gap-1 border border-outline/10 hover:bg-surface-container-low transition-colors group text-left w-full h-full"
                    >
                      <span className="text-[11px] font-mono text-on-surface-variant group-hover:text-white">{day}</span>
                      <div className="flex-1 flex flex-col justify-end gap-1">
                        {dayIncome > 0 && <div className="h-1 bg-brand-success rounded-full opacity-60" style={{ width: `${Math.min(100, (dayIncome/1000)*100)}%` }} />}
                        {dayExpense > 0 && <div className="h-1 bg-brand-error rounded-full opacity-60" style={{ width: `${Math.min(100, (dayExpense/1000)*100)}%` }} />}
                        {(dayIncome > 0 || dayExpense > 0) && (
                          <div className="flex justify-between text-[8px] font-mono mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="text-brand-success">${Math.round(dayIncome)}</span>
                            <span className="text-brand-error">-${Math.round(dayExpense)}</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : activeView === 'Analytics' ? (
            <section className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="headline-md text-white">Analytics & Management</h2>
                  <p className="text-[11px] text-on-surface-variant font-bold uppercase tracking-widest">Financial breakdown and transaction control</p>
                </div>
                <button 
                  onClick={() => {
                    setActiveView('Dashboard');
                    setTransactionToEdit(null);
                  }} 
                  className="text-on-surface-variant hover:text-white transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Quick Expense Add Feature */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-12 bento-card">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-tight flex items-center gap-2">
                       <TrendingUp className="w-4 h-4 text-brand-error" />
                       Quick Add Expense
                    </h3>
                  </div>
                  <form 
                    className="flex flex-wrap gap-4 items-end"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const amount = parseFloat(formData.get('amount') as string);
                      if (isNaN(amount)) return;

                      const newTx: Transaction = {
                        id: Math.random().toString(36).substr(2, 9),
                        title: `Expense: ${formData.get('category')}`,
                        provider: 'Quick Entry',
                        amount: -Math.abs(amount),
                        type: 'expense',
                        status: 'completed',
                        date: formData.get('date') as string,
                        category: formData.get('category') as string,
                        categoryIcon: 'sparkles',
                        account: 'USD',
                        notes: 'Quickly added via Analytics view.'
                      };
                      setAllTransactions(prev => [newTx, ...prev]);
                      e.currentTarget.reset();
                    }}
                  >
                    <div className="flex flex-col gap-1.5 flex-1 min-w-[150px]">
                      <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Category</label>
                      <div className="flex gap-2">
                        <select 
                          name="category"
                          required
                          className="flex-1 bg-surface border border-outline/30 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary/50"
                        >
                          {categories.filter(c => c !== 'Income').map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const newCat = prompt('Enter new category:');
                            if (newCat && !categories.includes(newCat)) {
                              setCategories(prev => [...prev, newCat]);
                            }
                          }}
                          className="p-2 border border-outline/30 rounded text-brand-primary hover:bg-brand-primary/10 transition-colors"
                          title="Add Category"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 w-32">
                        <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Amount ($)</label>
                        <input 
                          type="number" 
                          name="amount"
                          step="0.01"
                          required
                          placeholder="0.00"
                          className="bg-surface border border-outline/30 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary/50 font-mono"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5 w-40">
                        <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-widest">Date</label>
                        <input 
                          type="date" 
                          name="date"
                          required
                          defaultValue={new Date().toISOString().split('T')[0]}
                          className="bg-surface border border-outline/30 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary/50 font-mono"
                        />
                    </div>
                    <button 
                      type="submit"
                      className="bg-brand-error/20 text-brand-error border border-brand-error/30 px-6 py-2 rounded text-xs font-bold uppercase hover:bg-brand-error/30 transition-all h-[36px]"
                    >
                      Add Expense
                    </button>
                  </form>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-xs font-bold text-white uppercase tracking-widest">{transactionToEdit ? 'Edit Transaction Details' : 'Full Transaction Form'}</h3>
                <div className="flex-1 h-px bg-outline/20"></div>
              </div>

              <form 
                className="bento-card space-y-6 p-8"
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const amountValue = parseFloat(formData.get('amount') as string) * (formData.get('type') === 'expense' ? -1 : 1);
                  
                  if (transactionToEdit) {
                    setAllTransactions(prev => prev.map(tx => 
                      tx.id === transactionToEdit.id ? {
                        ...tx,
                        title: formData.get('title') as string,
                        provider: formData.get('provider') as string,
                        amount: amountValue,
                        type: formData.get('type') as 'income' | 'expense',
                        date: formData.get('date') as string,
                        category: formData.get('category') as string,
                        account: formData.get('account') as string,
                        notes: formData.get('notes') as string,
                      } : tx
                    ));
                    setTransactionToEdit(null);
                  } else {
                    const newTx: Transaction = {
                      id: Math.random().toString(36).substr(2, 9),
                      title: formData.get('title') as string,
                      provider: formData.get('provider') as string,
                      amount: amountValue,
                      type: formData.get('type') as 'income' | 'expense',
                      status: 'completed',
                      date: formData.get('date') as string,
                      category: formData.get('category') as string,
                      categoryIcon: 'coins',
                      account: formData.get('account') as string,
                      notes: formData.get('notes') as string,
                    };
                    setAllTransactions(prev => [newTx, ...prev]);
                  }
                  setActiveView('History');
                }}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Transaction Title</label>
                    <input 
                      name="title" 
                      required 
                      defaultValue={transactionToEdit?.title || ''}
                      placeholder="e.g. Monthly Rent"
                      className="w-full bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Provider / Vendor</label>
                    <input 
                      name="provider" 
                      required 
                      defaultValue={transactionToEdit?.provider || ''}
                      placeholder="e.g. Property Mgmt"
                      className="w-full bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Date</label>
                    <input 
                      name="date" 
                      type="date" 
                      required 
                      defaultValue={transactionToEdit?.date || new Date().toISOString().split('T')[0]}
                      className="w-full bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors font-mono" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Type</label>
                    <div className="flex gap-2">
                      <select 
                        name="type" 
                        defaultValue={transactionToEdit?.type || 'expense'}
                        className="flex-1 bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors appearance-none"
                      >
                        {transactionTypes.map(t => (
                          <option key={t} value={t}>{t === 'expense' ? 'Expense (-)' : t === 'income' ? 'Income (+)' : t}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const newType = prompt('Enter new transaction type:');
                          if (newType && !transactionTypes.includes(newType.toLowerCase())) {
                            setTransactionTypes(prev => [...prev, newType.toLowerCase()]);
                          }
                        }}
                        className="p-3 border border-outline/30 rounded text-brand-primary hover:bg-brand-primary/10 transition-colors h-[48px]"
                        title="Add Type"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Amount</label>
                    <input 
                      name="amount" 
                      type="number" 
                      step="0.01" 
                      required 
                      defaultValue={transactionToEdit ? Math.abs(transactionToEdit.amount) : ''}
                      placeholder="0.00"
                      className="w-full bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors font-mono" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Category</label>
                    <div className="flex gap-2">
                      <select 
                        name="category" 
                        defaultValue={transactionToEdit?.category || ''}
                        className="flex-1 bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors appearance-none"
                      >
                        <option value="">Select Category</option>
                        {categories.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const newCat = prompt('Enter new category:');
                          if (newCat && !categories.includes(newCat)) {
                            setCategories(prev => [...prev, newCat]);
                          }
                        }}
                        className="p-3 border border-outline/30 rounded text-brand-primary hover:bg-brand-primary/10 transition-colors h-[48px]"
                        title="Add Category"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Account</label>
                    <div className="flex gap-2">
                      <select 
                        name="account" 
                        defaultValue={transactionToEdit?.account || 'USD'}
                        className="flex-1 bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors appearance-none"
                      >
                        {accountOptions.map(acc => (
                          <option key={acc} value={acc}>{acc}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const newAcc = prompt('Enter new account:');
                          if (newAcc && !accountOptions.includes(newAcc)) {
                            setAccountOptions(prev => [...prev, newAcc]);
                          }
                        }}
                        className="p-3 border border-outline/30 rounded text-brand-primary hover:bg-brand-primary/10 transition-colors h-[48px]"
                        title="Add Account"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Notes</label>
                  <textarea 
                    name="notes" 
                    rows={3} 
                    defaultValue={transactionToEdit?.notes || ''}
                    placeholder="Add additional details..."
                    className="w-full bg-surface border border-outline/30 rounded px-4 py-3 text-white focus:outline-none focus:border-brand-primary/50 transition-colors resize-none"
                  ></textarea>
                </div>

                <div className="pt-4">
                  <button type="submit" className="w-full bg-brand-primary text-black font-bold py-4 rounded-lg hover:bg-brand-primary/90 transition-all flex items-center justify-center gap-2">
                    <Check className="w-5 h-5" />
                    <span>{transactionToEdit ? 'SAVE CHANGES' : 'CONFIRM TRANSACTION'}</span>
                  </button>
                </div>
              </form>
            </section>
          ) : (
            <>
              {/* Internal Dashboard Specifics */}
              {activeView === 'Dashboard' && (
                <section className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-top-4 duration-500">
                  <div className="bento-card">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="headline-sm text-white">Monthly Budgets Progress</h3>
                      <button onClick={() => setActiveView('Budgets')} className="text-[10px] font-bold text-brand-primary uppercase hover:underline">View All</button>
                    </div>
                    <div className="space-y-6">
                      {budgets.slice(0, 4).map(budget => {
                        const actual = categorySpending[budget.category] || 0;
                        const percentage = Math.min(100, (actual / budget.limit) * 100);
                        return (
                          <div key={budget.category} className="space-y-1.5 focus-ring rounded-lg p-2 -mx-2 hover:bg-surface-container-high/20 transition-colors">
                            <div className="flex justify-between items-center">
                              <span className="text-[11px] font-bold text-white uppercase tracking-tight">{budget.category}</span>
                              <span className="text-[10px] font-mono text-on-surface-variant">
                                <span className={percentage > 100 ? 'text-brand-error' : 'text-white'}>${actual.toFixed(0)}</span> / ${budget.limit}
                              </span>
                            </div>
                            <div className="h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                              <div 
                                className={`h-full transition-all duration-1000 ${percentage > 100 ? 'bg-brand-error' : percentage > 80 ? 'bg-brand-warning' : 'bg-brand-primary'}`}
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bento-card">
                     <div className="flex items-center justify-between mb-6">
                      <h3 className="headline-sm text-white">Projected vs Actual</h3>
                      <div className="flex gap-4">
                        <div className="flex items-center gap-2 text-[9px] text-on-surface-variant font-bold uppercase"><div className="w-2 h-2 rounded-full bg-brand-primary" /> Actual</div>
                        <div className="flex items-center gap-2 text-[9px] text-on-surface-variant font-bold uppercase"><div className="w-2 h-2 rounded-full bg-surface-container-high" /> Budget</div>
                      </div>
                    </div>
                    <div className="h-48 flex items-end gap-4 px-2">
                       {budgets.slice(0, 5).map(budget => {
                         const actual = categorySpending[budget.category] || 0;
                         const max = Math.max(actual, budget.limit);
                         return (
                           <div key={budget.category} className="flex-1 flex flex-col items-center gap-2">
                             <div className="w-full flex-1 flex items-end gap-1 px-1">
                               <div className="flex-1 bg-surface-container-high rounded-t" style={{ height: `${(budget.limit / max) * 100}%` }} />
                               <div className={`flex-1 rounded-t ${actual > budget.limit ? 'bg-brand-error' : 'bg-brand-primary'}`} style={{ height: `${(actual / max) * 100}%` }} />
                             </div>
                             <span className="text-[8px] font-bold text-on-surface-variant uppercase truncate w-full text-center">{budget.category.slice(0, 4)}</span>
                           </div>
                         );
                       })}
                    </div>
                  </div>
                </section>
              )}

              {/* Quick Stats Summary */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bento-card !p-4 border-l-4 border-l-brand-success/50 flex flex-col justify-center">
              <p className="label-md text-on-surface-variant mb-1">Income</p>
              <p className="text-xl font-mono font-bold text-brand-success">
                +${totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bento-card !p-4 border-l-4 border-l-brand-error/50 flex flex-col justify-center">
              <p className="label-md text-on-surface-variant mb-1">Expenses</p>
              <p className="text-xl font-mono font-bold text-brand-error">
                -${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bento-card !p-4 border-l-4 border-l-brand-primary/50 flex flex-col justify-center">
              <p className="label-md text-on-surface-variant mb-1">Total Balance</p>
              <p className="text-xl font-mono font-bold text-white">
                ${totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-8 bento-card flex justify-between items-start">
              <div>
                <p className="label-md text-on-surface-variant mb-2">Estimated Net Worth</p>
                <h2 className="numeral-xl text-white leading-none">$142,502.94</h2>
                <div className="flex items-center gap-2 mt-4">
                  <span className="text-brand-success text-[11px] font-bold">
                    +$4,231.50 (3.06%)
                  </span>
                  <span className="text-[11px] text-on-surface-variant font-normal">Last 24h</span>
                </div>
              </div>
              <div className="flex p-1 bg-surface-container-high rounded border border-outline/50">
                {['7D', '1M', '1Y'].map(p => (
                  <button 
                    key={p}
                    onClick={() => setActiveTab(p)}
                    className={`w-10 h-8 text-[11px] font-bold rounded transition-all ${activeTab === p ? 'bg-surface text-brand-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-4 grid grid-rows-2 gap-4">
              <div className="bento-card relative overflow-hidden flex flex-col justify-between p-4">
                 <p className="label-md text-on-surface-variant">PnL Analysis</p>
                 <div className="flex items-end justify-between">
                   <h3 className="text-xl font-mono text-brand-success">+$8,402</h3>
                   <div className="flex items-end gap-1 h-8">
                     <div className="w-1 bg-outline/30 h-2"></div>
                     <div className="w-1 bg-outline/30 h-4"></div>
                     <div className="w-1 bg-brand-success h-6"></div>
                     <div className="w-1 bg-brand-success h-8"></div>
                   </div>
                 </div>
              </div>
              <div className="bento-card relative overflow-hidden flex flex-col justify-between p-4">
                 <p className="label-md text-on-surface-variant">Avg Vol.</p>
                 <div className="flex items-end justify-between">
                    <h3 className="text-xl font-mono text-white">$1.2M</h3>
                    <span className="text-[10px] text-on-surface-variant uppercase font-bold">Stable</span>
                 </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-8 bento-card">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <h3 className="headline-sm text-white">May 2026</h3>
                  <div className="flex gap-1">
                    <button className="p-1 hover:bg-surface-container-high rounded transition-colors text-on-surface-variant hover:text-white"><ChevronLeft className="w-4 h-4" /></button>
                    <button className="p-1 hover:bg-surface-container-high rounded transition-colors text-on-surface-variant hover:text-white"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                </div>
                <div className="flex gap-4">
                  {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(d => (
                    <div key={d} className="label-md text-[9px] text-on-surface-variant w-8 text-center">{d}</div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-7 gap-px bg-outline/40 border border-outline/40">
                {Array.from({ length: 35 }, (_, i) => {
                  const day = i - 4; // May 2026 starts on Friday
                  if (day < 1 || day > 31) return <div key={i} className="aspect-square bg-surface-container-low" />;
                  const dateStr = `2026-05-${day.toString().padStart(2, '0')}`;
                  const isSelected = selectedDate === day;
                  const hasBill = allTransactions.some(tx => tx.date === dateStr && tx.type === 'expense');
                  const inRange = (startDate && dateStr >= startDate) && (endDate && dateStr <= endDate);

                  return (
                    <button
                      key={i}
                      onClick={() => setSelectedDate(day)}
                      className={`relative aspect-square flex items-center justify-center bg-surface transition-all ${
                        isSelected ? 'bg-surface-container-high' : inRange ? 'bg-brand-primary/10' : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <span className={`text-[12px] font-mono ${isSelected ? 'text-brand-primary font-bold' : inRange ? 'text-white' : 'text-on-surface-variant'}`}>
                        {day}
                      </span>
                      {isSelected && <div className="absolute inset-0 border-2 border-brand-primary/50" />}
                      {hasBill && !isSelected && <div className="absolute bottom-1.5 w-1 h-1 bg-brand-error rounded-full shadow-[0_0_8px_rgba(246,70,93,0.5)]" />}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-4 flex flex-col gap-5">
              <div className="bento-card">
                 <h3 className="headline-sm text-white mb-4">Account Mix</h3>
                 <div className="flex items-center gap-6">
                   <div className="w-24 h-24 rounded-full border-[10px] border-brand-primary border-r-brand-success border-b-on-surface-variant flex items-center justify-center shrink-0">
                     <span className="text-[10px] font-bold text-on-surface-variant">BALANCE</span>
                   </div>
                   <div className="flex-1 space-y-2 overflow-hidden">
                     {accounts.map((acc, idx) => {
                       const balance = allTransactions
                         .filter(tx => tx.account === acc)
                         .reduce((sum, tx) => sum + tx.amount, 0);
                       const total = allTransactions.reduce((sum, tx) => sum + tx.amount, 0);
                       const percentage = total > 0 ? (balance / total) * 100 : 0;
                       
                       const colors = ['bg-brand-primary', 'bg-brand-success', 'bg-brand-warning', 'bg-brand-error'];
                       const color = colors[idx % colors.length];

                       return (
                         <div key={acc} className="flex justify-between items-center text-xs">
                           <span className="flex items-center gap-2 truncate">
                             <div className={`w-2 h-2 ${color} rounded-full`}></div> 
                             {acc}
                           </span>
                           <span className="font-mono">{percentage.toFixed(1)}%</span>
                         </div>
                       );
                     })}
                   </div>
                 </div>
              </div>

              <div className="bento-card flex-1">
                <h3 className="headline-sm text-white mb-4">Breakdown - May {selectedDate}</h3>
                <div className="space-y-3">
                  {allTransactions
                    .filter(tx => new Date(tx.date).getDate() === selectedDate)
                    .map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between p-3 bg-surface-container-high/30 rounded-md border border-outline/20 hover:border-outline transition-all">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-md ${tx.type === 'expense' ? 'bg-brand-error/10 text-brand-error' : 'bg-brand-success/10 text-brand-success'}`}>
                            {tx.type === 'expense' ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                          </div>
                          <div className="overflow-hidden">
                            <p className="text-[12px] font-bold text-white truncate">{tx.title}</p>
                            <p className="text-[10px] text-on-surface-variant truncate">{tx.provider}</p>
                          </div>
                        </div>
                        <p className={`text-[12px] font-mono font-bold shrink-0 ${tx.type === 'expense' ? 'text-brand-error' : 'text-brand-success'}`}>
                          {tx.amount > 0 ? '+' : ''}{tx.amount.toFixed(2)}
                        </p>
                      </div>
                    ))}
                  {allTransactions.filter(tx => new Date(tx.date).getDate() === selectedDate).length === 0 && (
                    <p className="text-[11px] text-on-surface-variant italic py-4 text-center">No activity on this date.</p>
                  )}
                </div>
              </div>
            </section>
          </div>

          <section className="bento-card p-0 overflow-hidden">
            {transactionTable}
          </section>
        </>
      )}
        </div>
      </main>

      {/* Bottom Nav for Mobile */}
      <nav className="fixed bottom-0 mt-auto left-0 w-full z-50 flex justify-around items-center px-4 pb-8 pt-4 bg-surface-container border-t border-outline lg:hidden">
        {[
          { icon: LayoutDashboard, label: 'Dash', view: 'Dashboard' },
          { icon: Wallet, label: 'Budget', view: 'Budgets' },
          { icon: CalendarIcon, label: 'Cal', view: 'Calendar' },
          { icon: Receipt, label: 'Logs', view: 'Analytics' },
          { icon: Sparkles, label: 'AI', view: 'AI Entry' },
          { icon: CalendarIcon, label: 'History', view: 'History' },
        ].map((item) => {
          const isActive = activeView === item.view;
          return (
            <button 
              key={item.label}
              onClick={() => setActiveView(item.view)}
              className={`flex flex-col items-center p-2 rounded-lg transition-colors ${isActive ? 'text-brand-primary bg-brand-primary/10 px-4 shadow-sm' : 'text-on-surface-variant'}`}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] mt-1 font-bold uppercase tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
