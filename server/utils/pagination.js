// Standard Pagination Utility (TECHNICAL_STANDARDS.md section 3 & 5)
const { DEFAULTS } = require('../config/constants');

function getPagination(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || DEFAULTS.PAGINATION_PAGE);
  const limit = Math.min(
    DEFAULTS.PAGINATION_MAX_LIMIT,
    Math.max(1, parseInt(query.limit, 10) || DEFAULTS.PAGINATION_LIMIT)
  );
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

function formatPaginatedResponse(items = [], total = 0, page = 1, limit = 20) {
  return {
    data: items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

module.exports = {
  getPagination,
  formatPaginatedResponse
};
