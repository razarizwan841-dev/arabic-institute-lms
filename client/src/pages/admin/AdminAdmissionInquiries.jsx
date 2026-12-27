import { useEffect, useRef, useState } from "react";
import { Banner } from "../../components/common/Banner";
import { Loader } from "../../components/common/Loader";
import { Button } from "../../components/common/Button";
import { ListSearch } from "../../components/common/ListSearch";
import { useTranslate } from "../../hooks/useTranslate";
import {
  listAdmissionInquiries,
  updateAdmissionInquiryStatus,
} from "../../services/adminService";
import "../../components/common/Banner.css";
import "../../components/common/Loader.css";
import "../../components/common/Button.css";
import "../../components/common/ListSearch.css";
import "./AdminAdmissionInquiries.css";

const LIMIT = 20;

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
};

const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 6h16v12H4z" />
    <path d="m22 7-9.4 6.5a1 1 0 0 1-1.2 0L2 7" />
  </svg>
);

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 5.17 12.8 19.8 19.8 0 0 1 2.11 4.14 2 2 0 0 1 4.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L8.09 10a16 16 0 0 0 5.91 5.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.9Z" />
  </svg>
);

const AdminAdmissionInquiries = () => {
  const t = useTranslate();
  const statusLabel = (status) => {
    const map = {
      new: t('admin.inquiries.statusNew'),
      contacted: t('admin.inquiries.statusContacted'),
      enrolled: t('admin.inquiries.statusEnrolled'),
      dropped: t('admin.inquiries.statusDropped'),
    };
    return map[status] || status || t('admin.inquiries.statusNew');
  };
  const filters = [
    { key: "all", label: t('admin.inquiries.filterAll') },
    { key: "new", label: t('admin.inquiries.statusNew') },
    { key: "contacted", label: t('admin.inquiries.statusContacted') },
    { key: "enrolled", label: t('admin.inquiries.statusEnrolled') },
    { key: "dropped", label: t('admin.inquiries.statusDropped') },
  ];
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: LIMIT, total: 0, totalPages: 0 });
  const [counts, setCounts] = useState({ all: 0, new: 0, contacted: 0, enrolled: 0, dropped: 0 });
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [statusMap, setStatusMap] = useState({});
  const [savingId, setSavingId] = useState(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    const params = { page: 1, limit: LIMIT };
    if (filter !== "all") params.status = filter;
    if (debouncedQuery) params.q = debouncedQuery;

    listAdmissionInquiries(params)
      .then((response) => {
        if (reqId !== requestIdRef.current) return;
        const data = response?.data || [];
        setItems(data);
        setMeta(response?.meta || { page: 1, limit: LIMIT, total: data.length, totalPages: 1 });
        setCounts(response?.counts || { all: 0, new: 0, contacted: 0, enrolled: 0, dropped: 0 });
        const map = {};
        data.forEach((item) => {
          map[item.id || item._id] = item.status || "new";
        });
        setStatusMap(map);
      })
      .catch((err) => {
        if (reqId !== requestIdRef.current) return;
        setError(err);
      })
      .finally(() => {
        if (reqId === requestIdRef.current) setLoading(false);
      });
  }, [filter, debouncedQuery]);

  const handleLoadMore = async () => {
    const nextPage = (meta?.page || 1) + 1;
    const reqId = ++requestIdRef.current;
    setLoadingMore(true);
    setError(null);
    try {
      const params = { page: nextPage, limit: LIMIT };
      if (filter !== "all") params.status = filter;
      if (debouncedQuery) params.q = debouncedQuery;
      const response = await listAdmissionInquiries(params);
      if (reqId !== requestIdRef.current) return;
      const data = response?.data || [];
      setItems((prev) => [...prev, ...data]);
      setMeta(response?.meta || meta);
      setCounts(response?.counts || counts);
      setStatusMap((prev) => {
        const next = { ...prev };
        data.forEach((item) => {
          next[item.id || item._id] = item.status || "new";
        });
        return next;
      });
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err);
    } finally {
      if (reqId === requestIdRef.current) setLoadingMore(false);
    }
  };

  const handleSave = async (id) => {
    const nextStatus = statusMap[id];
    setSavingId(id);
    setError(null);
    try {
      await updateAdmissionInquiryStatus(id, nextStatus);
      setItems((prev) =>
        prev.map((item) => {
          const itemId = item.id || item._id;
          return itemId === id ? { ...item, status: nextStatus } : item;
        })
      );
      try {
        const countsRes = await listAdmissionInquiries({ page: 1, limit: 1 });
        if (countsRes?.counts) setCounts(countsRes.counts);
      } catch {
        // counts refetch failed; local card update already applied
      }
    } catch (err) {
      setError(err);
    } finally {
      setSavingId(null);
    }
  };

  const hasMore = (meta?.page || 0) < (meta?.totalPages || 0);
  const isFiltering = filter !== "all" || Boolean(debouncedQuery);

  return (
    <section className="admin-admission-inquiries">
      <div className="admin-admission-inquiries-container">
        <div className="admin-admission-inquiries-header">
          <h1 className="admin-admission-inquiries-title">{t('admin.inquiries.title')}</h1>
        </div>

        <ListSearch
          id="admin-admission-inquiries-search"
          value={query}
          onChange={setQuery}
          placeholder={t('admin.inquiries.searchPlaceholder')}
          ariaLabel="Search admission inquiries"
          className="admin-admission-inquiries-search"
        />

        <div className="admin-admission-inquiries-filters" aria-label={t('admin.inquiries.filterAria')}>
          {filters.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`admin-admission-inquiries-filter-chip${filter === item.key ? " is-active" : ""}`}
              onClick={() => setFilter(item.key)}
            >
              <span>{item.label}</span>
              <span className="admin-admission-inquiries-filter-count">{counts[item.key]}</span>
            </button>
          ))}
        </div>

        {loading && items.length === 0 ? <Loader /> : null}

        {error ? (
          <Banner type="error">
            {error?.message || "We could not load inquiries. Please try again."}
          </Banner>
        ) : null}

        {!loading && !error && items.length === 0 ? (
          <p className="admin-admission-inquiries-empty">
            {isFiltering ? t('admin.inquiries.noMatch') : t('admin.inquiries.empty')}
          </p>
        ) : null}

        {items.length > 0 ? (
          <div className="admin-admission-inquiries-list">
            {items.map((inquiry) => {
              const id = inquiry.id || inquiry._id;
              const serverStatus = inquiry.status || "new";
              const currentStatus = statusMap[id] || serverStatus;
              const email = (inquiry.email || "").trim();
              const phone = (inquiry.phone || "").trim();
              const levelValue = inquiry.selectedLevel;
              const batchName = (inquiry.batchId?.name || "").trim();
              const hasLevel =
                levelValue !== null && levelValue !== undefined && levelValue !== "";
              const hasBatch = Boolean(batchName);
              const showMeta = hasLevel || hasBatch;
              const isDirty = currentStatus !== serverStatus;

              return (
                <article key={id} className="admin-admission-inquiries-item admin-inquiry-card">
                  <div className="admin-inquiry-card-top">
                    <div className="admin-inquiry-card-identity">
                      <span className="admin-inquiry-card-avatar" aria-hidden="true">
                        {(inquiry.name || "?").trim().charAt(0).toUpperCase() || "?"}
                      </span>
                      <p className="admin-inquiry-card-name-line">
                        <span className="admin-inquiry-card-name" title={inquiry.name || ""}>
                          {inquiry.name || "?"}
                        </span>
                        <span className="admin-inquiry-card-date">{formatDate(inquiry.createdAt)}</span>
                      </p>
                    </div>
                    <span className={`admin-inquiry-card-pill is-${currentStatus}`}>
                      <span className="admin-inquiry-card-pill-dot" aria-hidden="true" />
                      {statusLabel(currentStatus)}
                    </span>
                  </div>

                  {email || phone ? (
                    <div className="admin-inquiry-card-contact">
                      {email ? (
                        <a
                          className="admin-inquiry-card-contact-row"
                          href={`mailto:${email}`}
                          title={email}
                        >
                          <span className="admin-inquiry-card-contact-icon">
                            <MailIcon />
                          </span>
                          <span className="admin-inquiry-card-contact-text is-email">{email}</span>
                        </a>
                      ) : null}
                      {phone ? (
                        <a
                          className="admin-inquiry-card-contact-row is-phone"
                          href={`tel:${phone}`}
                          title={phone}
                        >
                          <span className="admin-inquiry-card-contact-icon">
                            <PhoneIcon />
                          </span>
                          <span className="admin-inquiry-card-contact-text is-phone">{phone}</span>
                        </a>
                      ) : null}
                    </div>
                  ) : null}

                  {showMeta ? (
                    <p className="admin-inquiry-card-meta-line">
                      {hasLevel ? <span className="admin-inquiry-card-meta-level">Level {levelValue}</span> : null}
                      {hasLevel ? <span className="admin-inquiry-card-meta-sep" aria-hidden="true">{"\u00B7"}</span> : null}
                      {hasBatch ? (
                        <span className="admin-inquiry-card-meta-batch" title={batchName}>{batchName}</span>
                      ) : (
                        <span className="admin-inquiry-card-meta-batch is-empty">{t('admin.inquiries.noBatch')}</span>
                      )}
                    </p>
                  ) : null}

                  <div className="admin-inquiry-card-actions">
                    <select
                      className="admin-admission-inquiries-input admin-inquiry-card-select"
                      value={currentStatus}
                      onChange={(event) =>
                        setStatusMap((prev) => ({
                          ...prev,
                          [id]: event.target.value,
                        }))
                      }
                      aria-label={t('admin.inquiries.statusAria')}
                    >
                      <option value="new">{t('admin.inquiries.statusNew')}</option>
                      <option value="contacted">{t('admin.inquiries.statusContacted')}</option>
                      <option value="enrolled">{t('admin.inquiries.statusEnrolled')}</option>
                      <option value="dropped">{t('admin.inquiries.statusDropped')}</option>
                    </select>
                    <Button
                      variant="primary"
                      className="admin-inquiry-card-save-btn"
                      disabled={savingId === id || !isDirty}
                      onClick={() => handleSave(id)}
                    >
                      {savingId === id ? t('admin.inquiries.saving') : t('admin.inquiries.save')}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        {!loading && !error && hasMore ? (
          <div className="admin-admission-inquiries-load-more">
            <Button variant="secondary" disabled={loadingMore} onClick={handleLoadMore}>
              {loadingMore ? t('admin.inquiries.loading') : t('admin.inquiries.loadMore')}
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { AdminAdmissionInquiries };
export default AdminAdmissionInquiries;
