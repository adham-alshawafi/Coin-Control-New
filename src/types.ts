export interface Transaction {
  id: string;
  title: string;
  provider: string;
  amount: number;
  type: string;
  status: 'due' | 'scheduled' | 'completed';
  date: string;
  categoryIcon: string;
  account: string;
  category?: string;
  suggestedCategory?: string;
  notes?: string;
}

export interface DailyBreakdown {
  date: string;
  transactions: Transaction[];
}

export interface Budget {
  category: string;
  limit: number;
}

export interface MonthData {
  name: string;
  year: number;
  billsPending: number;
  totalBillsDue: number;
  monthlyProjection: number;
  savingsGoalStatus: string;
  dailyBreakdown: DailyBreakdown;
}
