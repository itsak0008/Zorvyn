const asyncHandler = require("../utils/asyncHandler");
const dashboardService = require("../services/dashboardService");

exports.getSummary = asyncHandler(async (req, res) => {
  const payload = await dashboardService.getDashboardPayload({
    recentLimit: req.query.recentLimit,
  });

  if (req.user.role === "viewer") {
    const { totalIncome, totalExpense, netBalance, recentActivity } = payload;
    return res.json({
      success: true,
      data: {
        totalIncome,
        totalExpense,
        netBalance,
        recentActivity,
      },
    });
  }

  res.json({
    success: true,
    data: payload,
  });
});
