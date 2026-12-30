// Simple mongo-sanitize middleware (body/query/params) - strips keys starting with '$' or containing '.'
function sanitizeValue(value) {
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      out[k] = sanitizeValue(v);
    }
    return out;
  }
  return value;
}

function mongoSanitize() {
  return (req, _res, next) => {
    if (req.body && typeof req.body === 'object') req.body = sanitizeValue(req.body);
    if (req.query && typeof req.query === 'object') req.query = sanitizeValue(req.query);
    if (req.params && typeof req.params === 'object') req.params = sanitizeValue(req.params);
    next();
  };
}

export default mongoSanitize;
