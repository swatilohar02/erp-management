
import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "./ReportsPage.css";

// ==================== TYPES ====================

interface ReportRow {
  group_name: string;
  total_invoices: number;
  total_qty: number;
  net_total: number;
  total_tax: number;
  grand_total: number;
  outstanding_amount: number;
  paid_amount: number;
}

interface ReportSummary {
  total_invoices: number;
  total_qty: number;
  net_total: number;
  total_tax: number;
  grand_total: number;
  outstanding_amount: number;
  paid_amount: number;
}

interface Pagination {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

interface PurchaseReportResponse {
  success: number;
  message?: string;
  data: ReportRow[];
  summary: ReportSummary;
  pagination: Pagination;
}

// ==================== DEFAULT VALUES ====================

const emptySummary: ReportSummary = {
  total_invoices: 0,
  total_qty: 0,
  net_total: 0,
  total_tax: 0,
  grand_total: 0,
  outstanding_amount: 0,
  paid_amount: 0,
};

const emptyPagination: Pagination = {
  page: 1,
  limit: 10,
  totalRecords: 0,
  totalPages: 0,
};

// ==================== HELPER FUNCTIONS ====================

function getNativeDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const formatCurrency = (
  value: number | string | null | undefined
): string => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
};

const formatNumber = (
  value: number | string | null | undefined
): string => {
  return new Intl.NumberFormat("en-IN").format(Number(value) || 0);
};

const formatGroupName = (value: string): string => {
  if (!value) return "-";

  // Example: 2026-12 => December 2026
  if (/^\d{4}-\d{2}$/.test(value)) {
    const [year, month] = value.split("-");

    return new Date(
      Number(year),
      Number(month) - 1,
      1
    ).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
  }

  return value;
};

// ==================== COMPONENT ====================

export function PurchaseReportPage() {
  // Loading and error
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [fromDate, setFromDate] = useState<string>(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return getNativeDate(date);
  });

  const [toDate, setToDate] = useState<string>(() =>
    getNativeDate(new Date())
  );

  const [supplier, setSupplier] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [groupBy, setGroupBy] = useState("month");

  // Report data
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [summary, setSummary] =
    useState<ReportSummary>(emptySummary);

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [pagination, setPagination] =
    useState<Pagination>(emptyPagination);

  const totalPages = pagination.totalPages;

  // ==================== LOAD REPORT DATA ====================

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params: Record<string, string | number> = {
        fromDate,
        toDate,
        page,
        limit,
        groupBy,
      };

      if (supplier.trim()) {
        params.supplier = supplier.trim();
      }

      if (minAmount !== "") {
        params.minAmount = minAmount;
      }

      if (maxAmount !== "") {
        params.maxAmount = maxAmount;
      }

      const response = await api.get<PurchaseReportResponse>(
        "/reports/purchase_register",
        { params }
      );

      const result = response.data;

      if (!result || result.success !== 1) {
        throw new Error(
          result?.message || "Unable to generate purchase report"
        );
      }

      // Bind actual API summary
      setSummary({
        total_invoices: Number(result.summary?.total_invoices || 0),
        total_qty: Number(result.summary?.total_qty || 0),
        net_total: Number(result.summary?.net_total || 0),
        total_tax: Number(result.summary?.total_tax || 0),
        grand_total: Number(result.summary?.grand_total || 0),
        outstanding_amount: Number(
          result.summary?.outstanding_amount || 0
        ),
        paid_amount: Number(result.summary?.paid_amount || 0),
      });

      // Bind actual grouped report records
      setRows(
        Array.isArray(result.data) ? result.data : []
      );

      // Bind server-side pagination
      setPagination({
        page: Number(result.pagination?.page || page),
        limit: Number(result.pagination?.limit || limit),
        totalRecords: Number(
          result.pagination?.totalRecords || 0
        ),
        totalPages: Number(
          result.pagination?.totalPages || 0
        ),
      });
    } catch (err: unknown) {
      console.error("Purchase Report API Error:", err);

      const errorMessage =
        err instanceof Error
          ? err.message
          : "Unable to fetch purchase report";

      setError(errorMessage);
      setRows([]);
      setSummary(emptySummary);
      setPagination({
        ...emptyPagination,
        page,
        limit,
      });
    } finally {
      setLoading(false);
    }
  }, [
    fromDate,
    toDate,
    supplier,
    minAmount,
    maxAmount,
    groupBy,
    page,
    limit,
  ]);

  // Load report when filters or pagination change
  useEffect(() => {
    loadData();
  }, [loadData]);

  // ==================== APPLY FILTERS ====================

  const applyFilters = () => {
    if (page !== 1) {
      setPage(1);
    } else {
      loadData();
    }
  };

  // ==================== EXPORT CSV ====================

  const exportCSV = () => {
    if (rows.length === 0) return;

    const headers = [
      "Group",
      "Total Invoices",
      "Total Quantity",
      "Net Total",
      "Total Tax",
      "Grand Total",
      "Outstanding Amount",
      "Paid Amount",
    ];

    const csvRows = rows.map((row) => [
      row.group_name,
      row.total_invoices,
      row.total_qty,
      row.net_total,
      row.total_tax,
      row.grand_total,
      row.outstanding_amount,
      row.paid_amount,
    ]);

    const escapeCSV = (value: unknown) => {
      const text = String(value ?? "");
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...csvRows.map((row) =>
        row.map(escapeCSV).join(",")
      ),
    ].join("\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      `purchase_summary_${fromDate}_to_${toDate}.csv`;

    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    URL.revokeObjectURL(url);
  };

  // ==================== SUMMARY CARDS ====================

  const summaryCards = [
    {
      label: "Total Invoices",
      value: formatNumber(summary.total_invoices),
      icon: "📄",
    },
    {
      label: "Total Quantity",
      value: formatNumber(summary.total_qty),
      icon: "📦",
    },
    {
      label: "Net Total",
      value: formatCurrency(summary.net_total),
      icon: "💰",
    },
    {
      label: "Total Tax",
      value: formatCurrency(summary.total_tax),
      icon: "🧾",
    },
    {
      label: "Grand Total",
      value: formatCurrency(summary.grand_total),
      icon: "💵",
    },
    {
      label: "Outstanding",
      value: formatCurrency(summary.outstanding_amount),
      icon: "⏳",
    },
    {
      label: "Paid Amount",
      value: formatCurrency(summary.paid_amount),
      icon: "✅",
    },
  ];

  const groupLabel =
    groupBy === "month"
      ? "Month"
      : groupBy === "supplier"
        ? "Supplier"
        : "Company";

  // ==================== JSX ====================

  return (
    <div className="reports-container">

      {/* Header */}
      <div className="reports-header">
        <div>
          <h1>Purchase Register</h1>
          <p>
            Purchase summary and supplier-wise financial analysis
          </p>
        </div>

        <div className="reports-actions">
          <button
            onClick={exportCSV}
            className="btn btn-primary"
            disabled={rows.length === 0}
          >
            <DownloadIcon />
            Export CSV
          </button>

          <button
            onClick={loadData}
            disabled={loading}
            className="btn btn-outline"
          >
            <RefreshIcon className={loading ? "spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-card">
        <div className="filters-title">
          <FilterIcon />
          Filter Purchases
        </div>

        <div className="filter-grid">

          <div className="filter-group">
            <label>From Date</label>
            <input
              type="date"
              value={fromDate}
              max={toDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="filter-group">
            <label>To Date</label>
            <input
              type="date"
              value={toDate}
              min={fromDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="filter-group">
            <label>Supplier ID</label>
            <input
              type="text"
              placeholder="Enter supplier ID"
              value={supplier}
              onChange={(e) => {
                setSupplier(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="filter-group">
            <label>Min Amount (₹)</label>
            <input
              type="number"
              placeholder="Minimum amount"
              value={minAmount}
              onChange={(e) => {
                setMinAmount(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="filter-group">
            <label>Max Amount (₹)</label>
            <input
              type="number"
              placeholder="Maximum amount"
              value={maxAmount}
              onChange={(e) => {
                setMaxAmount(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="filter-group">
            <label>Group By</label>
            <select
              value={groupBy}
              onChange={(e) => {
                setGroupBy(e.target.value);
                setPage(1);
              }}
            >
              <option value="month">Month</option>
              <option value="supplier">Supplier</option>
              <option value="company">Company</option>
            </select>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
            }}
          >
            <button
              onClick={applyFilters}
              disabled={loading}
              className="btn btn-primary"
              style={{
                width: "100%",
                justifyContent: "center",
              }}
            >
              Apply Filters
            </button>
          </div>

        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="alert alert-error">
          <AlertIcon />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="alert alert-loading">
          Fetching purchase summary...
        </div>
      )}

      {/* Summary Cards */}
      <div className="purchase-summary-grid">
        {summaryCards.map((card) => (
          <div
            className="purchase-summary-card"
            key={card.label}
          >
            <div className="summary-card-top">
              <span className="summary-card-label">
                {card.label}
              </span>

              <span className="summary-card-icon">
                {card.icon}
              </span>
            </div>

            <div className="summary-card-value">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Grouped Summary Table */}
      <div className="table-card">

        <div className="reports-table-header">
          <div>
            <h3>Purchase Summary</h3>
            <p>
              {groupLabel}-wise purchase breakdown
            </p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="reports-table">

            <thead>
              <tr>
                <th>{groupLabel}</th>
                <th className="text-right">Invoices</th>
                <th className="text-right">Total Qty</th>
                <th className="text-right">Net Total</th>
                <th className="text-right">Total Tax</th>
                <th className="text-right">Grand Total</th>
                <th className="text-right">Outstanding</th>
                <th className="text-right">Paid Amount</th>
              </tr>
            </thead>

            <tbody>
              {rows.length === 0 && !loading ? (
                <tr>
                  <td colSpan={8} className="empty-state">
                    No purchase summary found.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={`${row.group_name}-${index}`}
                  >
                    <td>
                      <strong>
                        {formatGroupName(row.group_name)}
                      </strong>
                    </td>

                    <td className="text-right">
                      {formatNumber(row.total_invoices)}
                    </td>

                    <td className="text-right">
                      {formatNumber(row.total_qty)}
                    </td>

                    <td className="text-right">
                      {formatCurrency(row.net_total)}
                    </td>

                    <td className="text-right">
                      {formatCurrency(row.total_tax)}
                    </td>

                    <td className="text-right">
                      <strong>
                        {formatCurrency(row.grand_total)}
                      </strong>
                    </td>

                    <td className="text-right">
                      {formatCurrency(row.outstanding_amount)}
                    </td>

                    <td className="text-right">
                      {formatCurrency(row.paid_amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            {/* Footer Totals */}
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <td>
                    <strong>Total</strong>
                  </td>

                  <td className="text-right">
                    <strong>
                      {formatNumber(summary.total_invoices)}
                    </strong>
                  </td>

                  <td className="text-right">
                    <strong>
                      {formatNumber(summary.total_qty)}
                    </strong>
                  </td>

                  <td className="text-right">
                    <strong>
                      {formatCurrency(summary.net_total)}
                    </strong>
                  </td>

                  <td className="text-right">
                    <strong>
                      {formatCurrency(summary.total_tax)}
                    </strong>
                  </td>

                  <td className="text-right">
                    <strong>
                      {formatCurrency(summary.grand_total)}
                    </strong>
                  </td>

                  <td className="text-right">
                    <strong>
                      {formatCurrency(summary.outstanding_amount)}
                    </strong>
                  </td>

                  <td className="text-right">
                    <strong>
                      {formatCurrency(summary.paid_amount)}
                    </strong>
                  </td>
                </tr>
              </tfoot>
            )}

          </table>
        </div>

        {/* Pagination */}
        <div
          className="pagination"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "15px 20px",
            flexWrap: "wrap",
            gap: "15px",
            borderTop: "1px solid #eaeaea",
          }}
        >

          {/* Page Size */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span>Show:</span>

            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>

            <span>entries</span>
          </div>

          {/* Page Controls */}
          <div
            style={{
              display: "flex",
              gap: "5px",
              alignItems: "center",
            }}
          >
            <button
              onClick={() => setPage(1)}
              disabled={page === 1 || loading}
              className="btn btn-outline"
            >
              «
            </button>

            <button
              onClick={() =>
                setPage((p) => Math.max(1, p - 1))
              }
              disabled={page === 1 || loading}
              className="btn btn-outline"
            >
              ‹
            </button>

            <button className="btn btn-primary">
              {page}
            </button>

            <button
              onClick={() =>
                setPage((p) =>
                  Math.min(totalPages, p + 1)
                )
              }
              disabled={
                page >= totalPages ||
                totalPages === 0 ||
                loading
              }
              className="btn btn-outline"
            >
              ›
            </button>

            <button
              onClick={() => setPage(totalPages)}
              disabled={
                page >= totalPages ||
                totalPages === 0 ||
                loading
              }
              className="btn btn-outline"
            >
              »
            </button>
          </div>

          {/* Pagination Information */}
          <div
            style={{
              fontSize: "14px",
              color: "#777",
            }}
          >
            Showing{" "}
            {pagination.totalRecords === 0
              ? 0
              : (page - 1) * limit + 1}
            {" "}to{" "}
            {Math.min(
              page * limit,
              pagination.totalRecords
            )}
            {" "}of {pagination.totalRecords} groups
          </div>

        </div>
      </div>
    </div>
  );
}

// ==================== ICONS ====================

const DownloadIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const RefreshIcon = ({
  className,
}: {
  className?: string;
}) => (
  <svg
    className={className}
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
);

const FilterIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
);

const AlertIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);
