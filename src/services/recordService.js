const Record = require("../models/Record");
const AppError = require("../utils/AppError");
const mongoose = require("mongoose");

const baseMatch = () => ({ deletedAt: null });

exports.createRecord = async (data, userId) => {
  return Record.create({
    amount: data.amount,
    type: data.type,
    category: data.category,
    date: data.date,
    note: data.note ?? "",
    createdBy: userId,
  });
};

exports.buildFilterQuery = (query) => {
  const filter = { ...baseMatch() };

  if (query.type && ["income", "expense"].includes(query.type)) {
    filter.type = query.type;
  }

  if (query.category) {
    filter.category = new RegExp(
      `^${String(query.category).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
  }

  if (query.dateFrom || query.dateTo) {
    filter.date = {};
    if (query.dateFrom) {
      const d = new Date(query.dateFrom);
      if (Number.isNaN(d.getTime())) {
        throw new AppError("Invalid dateFrom", 400);
      }
      filter.date.$gte = d;
    }
    if (query.dateTo) {
      const d = new Date(query.dateTo);
      if (Number.isNaN(d.getTime())) {
        throw new AppError("Invalid dateTo", 400);
      }
      filter.date.$lte = d;
    }
  }

  if (query.search) {
    const term = String(query.search).trim();
    if (term) {
      filter.$or = [
        { note: new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
        { category: new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
      ];
    }
  }

  return filter;
};

exports.listRecords = async (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = exports.buildFilterQuery(query);

  const [items, total] = await Promise.all([
    Record.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("createdBy", "name email"),
    Record.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 0,
    },
  };
};

exports.getRecordById = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid record id", 400);
  }

  const record = await Record.findOne({
    _id: id,
    ...baseMatch(),
  }).populate("createdBy", "name email");

  if (!record) {
    throw new AppError("Record not found", 404);
  }

  return record;
};

exports.updateRecord = async (id, updates) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid record id", 400);
  }

  const allowed = ["amount", "type", "category", "date", "note"];
  const payload = {};
  for (const key of allowed) {
    if (updates[key] !== undefined) payload[key] = updates[key];
  }

  if (Object.keys(payload).length === 0) {
    throw new AppError("No valid fields to update", 400);
  }

  const record = await Record.findOneAndUpdate(
    { _id: id, ...baseMatch() },
    payload,
    { new: true, runValidators: true },
  ).populate("createdBy", "name email");

  if (!record) {
    throw new AppError("Record not found", 404);
  }

  return record;
};

exports.softDeleteRecord = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid record id", 400);
  }

  const record = await Record.findOneAndUpdate(
    { _id: id, ...baseMatch() },
    { deletedAt: new Date() },
    { new: true },
  );

  if (!record) {
    throw new AppError("Record not found", 404);
  }

  return record;
};

exports.aggregateFinancials = () => {
  return Record.aggregate([
    { $match: baseMatch() },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalIncome: {
                $sum: {
                  $cond: [{ $eq: ["$type", "income"] }, "$amount", 0],
                },
              },
              totalExpense: {
                $sum: {
                  $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0],
                },
              },
            },
          },
        ],
        byCategory: [
          {
            $group: {
              _id: { category: "$category", type: "$type" },
              total: { $sum: "$amount" },
            },
          },
          { $sort: { total: -1 } },
        ],
        monthly: [
          {
            $group: {
              _id: {
                year: { $year: "$date" },
                month: { $month: "$date" },
              },
              income: {
                $sum: {
                  $cond: [{ $eq: ["$type", "income"] }, "$amount", 0],
                },
              },
              expense: {
                $sum: {
                  $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0],
                },
              },
            },
          },
          { $sort: { "_id.year": 1, "_id.month": 1 } },
        ],
        weekly: [
          {
            $group: {
              _id: {
                year: { $isoWeekYear: "$date" },
                week: { $isoWeek: "$date" },
              },
              income: {
                $sum: {
                  $cond: [{ $eq: ["$type", "income"] }, "$amount", 0],
                },
              },
              expense: {
                $sum: {
                  $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0],
                },
              },
            },
          },
          { $sort: { "_id.year": 1, "_id.week": 1 } },
        ],
      },
    },
  ]);
};

exports.getRecentActivity = (limit = 10) => {
  return Record.find(baseMatch())
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .select("amount type category date note createdAt")
    .populate("createdBy", "name email");
};
