const recordService = require("./recordService");

function formatSummaryFromAggregate(rows) {
  const row = rows[0] || {};
  const totals = row.totals?.[0] || {};
  const totalIncome = totals.totalIncome || 0;
  const totalExpense = totals.totalExpense || 0;

  return {
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    categoryTotals: (row.byCategory || []).map((c) => ({
      category: c._id.category,
      type: c._id.type,
      total: c.total,
    })),
    monthlyTrends: (row.monthly || []).map((m) => ({
      year: m._id.year,
      month: m._id.month,
      income: m.income,
      expense: m.expense,
      net: m.income - m.expense,
    })),
    weeklyTrends: (row.weekly || []).map((w) => ({
      isoYear: w._id.year,
      isoWeek: w._id.week,
      income: w.income,
      expense: w.expense,
      net: w.income - w.expense,
    })),
  };
}

exports.getDashboardPayload = async (options = {}) => {
  const recentLimit = Math.min(
    50,
    Math.max(1, parseInt(options.recentLimit, 10) || 10),
  );

  const [aggResult, recentActivity] = await Promise.all([
    recordService.aggregateFinancials(),
    recordService.getRecentActivity(recentLimit),
  ]);

  const summary = formatSummaryFromAggregate(aggResult);

  return {
    ...summary,
    recentActivity,
  };
};
