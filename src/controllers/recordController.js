const recordService = require("../services/recordService");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

function parseAmount(amount) {
  if (typeof amount === "number" && !Number.isNaN(amount)) return amount;
  if (typeof amount === "string" && amount.trim() !== "") {
    const n = Number(amount);
    if (!Number.isNaN(n)) return n;
  }
  return null;
}

function parseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function validateRecordBody(body, { partial = false } = {}) {
  const { amount, type, category, date, note } = body;

  if (!partial) {
    if (parseAmount(amount) === null || parseAmount(amount) <= 0) {
      throw new AppError("Amount must be a positive number", 400);
    }
    if (!type || !["income", "expense"].includes(type)) {
      throw new AppError("Type must be income or expense", 400);
    }
    if (!category || String(category).trim() === "") {
      throw new AppError("Category is required", 400);
    }
    const parsedDate = parseDate(date);
    if (!parsedDate) {
      throw new AppError("Valid date is required", 400);
    }
  } else {
    if (amount !== undefined) {
      const a = parseAmount(amount);
      if (a === null || a <= 0) {
        throw new AppError("Amount must be a positive number", 400);
      }
    }
    if (type !== undefined && !["income", "expense"].includes(type)) {
      throw new AppError("Type must be income or expense", 400);
    }
    if (category !== undefined && String(category).trim() === "") {
      throw new AppError("Category cannot be empty", 400);
    }
    if (date !== undefined && !parseDate(date)) {
      throw new AppError("Valid date is required", 400);
    }
  }

  return {
    amount: amount !== undefined ? parseAmount(amount) : undefined,
    type,
    category: category !== undefined ? String(category).trim() : undefined,
    date: date !== undefined ? parseDate(date) : undefined,
    note: note !== undefined ? String(note) : undefined,
  };
}

exports.createRecord = asyncHandler(async (req, res) => {
  const validated = validateRecordBody(req.body);
  const record = await recordService.createRecord(
    {
      amount: validated.amount,
      type: validated.type,
      category: validated.category,
      date: validated.date,
      note: validated.note ?? "",
    },
    req.user._id,
  );

  const populated = await recordService.getRecordById(record._id.toString());

  res.status(201).json({
    success: true,
    message: "Record created",
    data: populated,
  });
});

exports.getRecords = asyncHandler(async (req, res) => {
  const result = await recordService.listRecords(req.query);
  res.json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

exports.getRecordById = asyncHandler(async (req, res) => {
  const record = await recordService.getRecordById(req.params.id);
  res.json({
    success: true,
    data: record,
  });
});

exports.updateRecord = asyncHandler(async (req, res) => {
  const validated = validateRecordBody(req.body, { partial: true });
  const payload = Object.fromEntries(
    Object.entries(validated).filter(([, v]) => v !== undefined),
  );
  const record = await recordService.updateRecord(req.params.id, payload);
  res.json({
    success: true,
    message: "Record updated",
    data: record,
  });
});

exports.deleteRecord = asyncHandler(async (req, res) => {
  await recordService.softDeleteRecord(req.params.id);
  res.json({
    success: true,
    message: "Record archived",
  });
});
