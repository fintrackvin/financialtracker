
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
export interface FixedExpense {
    id: string;
    name: string;
    amount: number;
    frequency: 'monthly' | 'semi-monthly';
    dueDay: number; // 1-31
    terminationDate?: string; // ISO date string YYYY-MM-DD
}

export interface UnplannedExpense {
    id: string;
    name: string;
    amount: number;
    date: string; // ISO date string YYYY-MM-DD
}

export interface IncomeSettings {
    semiMonthlyAmount: number;
    payoutDay1: number;
    payoutDay2: number;
}

export interface AppState {
    income: IncomeSettings;
    fixedExpenses: FixedExpense[];
    unplannedExpenses: UnplannedExpense[];
    // Tracks which fixed expenses are paid for a given month
    // Key: `${expenseId}_${year}-${month}` (e.g., "exp123_2023-10")
    paidStatus: Record<string, boolean>;
}
