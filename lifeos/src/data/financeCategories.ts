// ============================================
// LifeOS — Income and expense categories
// ============================================

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other'];
export const EXPENSE_CATEGORIES = ['Food', 'Rent & Bills', 'Utilities', 'Travel/Transit', 'Subscribed Services', 'Shopping', 'Entertainment', 'Other'];

const KEYWORDS: Record<'income' | 'expense', [category: string, words: RegExp][]> = {
  income: [
    ['Salary', /\b(salary|wages?|paycheck|payday)\b/i],
    ['Freelance', /\b(freelance|client|project|gig|upwork|fiverr)\b/i],
    ['Investments', /\b(dividends?|stocks?|interest|investments?)\b/i],
    ['Gifts', /\b(gifts?|birthday)\b/i],
  ],
  expense: [
    ['Food', /\b(food|breakfast|lunch|dinner|snacks?|coffee|tea|groceries|grocery|restaurant|cafe|pizza|burgers?)\b/i],
    ['Rent & Bills', /\b(rent|bills?|mortgage|insurance)\b/i],
    ['Utilities', /\b(electricity|water|gas|internet|wi-?fi|phone|mobile)\b/i],
    ['Travel/Transit', /\b(taxi|bus|metro|train|flights?|fuel|petrol|parking|uber|tickets? to)\b/i],
    ['Subscribed Services', /\b(subscriptions?|netflix|spotify|youtube|icloud|hosting|domain)\b/i],
    ['Entertainment', /\b(movies?|cinema|games?|concert|party)\b/i],
    ['Shopping', /\b(clothes|shoes|shirts?|jacket|amazon|gifts?|books?|laptop|headphones)\b/i],
  ],
};

/** The best matching category for a description, or 'Other'. */
export function guessFinanceCategory(type: 'income' | 'expense', description: string): string {
  return KEYWORDS[type].find(([, words]) => words.test(description))?.[0] ?? 'Other';
}
