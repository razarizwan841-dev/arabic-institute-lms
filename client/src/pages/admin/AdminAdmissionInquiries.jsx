import { useEffect, useState } from "react";
import { Banner } from "../../components/common/Banner";
import { Loader } from "../../components/common/Loader";
import { Button } from "../../components/common/Button";
import {
  listAdmissionInquiries,
  updateAdmissionInquiryStatus,
} from "../../services/adminService";
import "../../components/common/Banner.css";
import "../../components/common/Loader.css";
import "../../components/common/Button.css";
import "./AdminAdmissionInquiries.css";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
};

const statusLabel = (status) => {
  const map = { new: "New", contacted: "Contacted", enrolled: "Enrolled", dropped: "Dropped" };
  return map[status] || status || "New";
};

const AdminAdmissionInquiries = () => {
  const [filter, setFilter] = useState("all");
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [statusMap, setStatusMap] = useState({});
  const [savingId, setSavingId] = useState(null);
  // STEP CARDS-INQ-CONTACT – UI-only expand (detail), logic/service unchanged
  const [expandedId, setExpandedId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = filter === "all" ? {} : { status: filter };
      const response = await listAdmissionInquiries(params);
      const data = response?.data || [];
      setInquiries(data);
      const map = {};
      data.forEach((item) => {
        const id = item.id || item._id;
        map[id] = item.status || "new";
      });
      setStatusMap(map);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filter]);

  const handleSave = async (id) => {
    setSavingId(id);
    setError(null);
    try {
      await updateAdmissionInquiryStatus(id, statusMap[id]);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="admin-admission-inquiries">
      <div className="admin-admission-inquiries-container">
        <div className="glass-card admin-admission-inquiries-card">
          <h1 className="admin-admission-inquiries-title">
            Admission Inquiries
          </h1>

          <div className="admin-admission-inquiries-filter">
            <label
              className="admin-admission-inquiries-label"
              htmlFor="inquiry-filter"
            >
              Filter
            </label>
            <select
              id="inquiry-filter"
              className="admin-admission-inquiries-input"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="enrolled">Enrolled</option>
              <option value="dropped">Dropped</option>
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">
              {error?.message ||
                "We could not load inquiries. Please try again."}
            </Banner>
          ) : null}

          {!loading && !error && inquiries.length === 0 ? (
            <p className="admin-admission-inquiries-empty">No inquiries</p>
          ) : null}

          {!loading && !error && inquiries.length > 0 ? (
            <div className="admin-admission-inquiries-list">
              {inquiries.map((inquiry) => {
                const id = inquiry.id || inquiry._id;
                const isExpanded = expandedId === id;
                const currentStatus = statusMap[id] || inquiry.status || "new";
                const email = (inquiry.email || "").trim();
                const phone = (inquiry.phone || "").trim();
                const levelValue = inquiry.selectedLevel;
                const batchName = (inquiry.batchId?.name || "").trim();
                const hasLevel = levelValue !== null && levelValue !== undefined && levelValue !== "";
                const hasBatch = Boolean(batchName);
                return (
                  <div
                    key={id}
                    className={`admin-admission-inquiries-item admin-inquiry-card${isExpanded ? " is-expanded" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedId((prev) => (prev === id ? null : id))}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setExpandedId((prev) => (prev === id ? null : id));
                      }
                    }}
                    aria-expanded={isExpanded}
                  >
                    <div className="admin-inquiry-card-top">
                      <div className="admin-inquiry-card-main">
                        <p className="admin-inquiry-card-name" title={inquiry.name || ""}>{inquiry.name || "—"}</p>
                        <span className="admin-inquiry-card-date">{formatDate(inquiry.createdAt)}</span>
                      </div>
                      <span className={`admin-inquiry-card-pill is-${currentStatus}`}>
                        {statusLabel(currentStatus)}
                      </span>
                    </div>

                    {email || phone ? (
                      <div className="admin-inquiry-card-contact" onClick={(e) => e.stopPropagation()}>
                        {email ? (
                          <a className="admin-inquiry-card-contact-link" href={`mailto:${email}`} title={email}>
                            {email}
                          </a>
                        ) : null}
                        {phone ? (
                          <a className="admin-inquiry-card-contact-link" href={`tel:${phone}`} title={phone}>
                            {phone}
                          </a>
                        ) : null}
                      </div>
                    ) : null}

                    {hasLevel || hasBatch ? (
                      <div className="admin-inquiry-card-meta">
                        {hasLevel ? (
                          <div className="admin-inquiry-card-meta-item">
                            <span className="admin-inquiry-card-meta-label">Level</span>
                            <span className="admin-inquiry-card-meta-value">{levelValue}</span>
                          </div>
                        ) : null}
                        {hasBatch ? (
                          <div className="admin-inquiry-card-meta-item">
                            <span className="admin-inquiry-card-meta-label">Batch</span>
                            <span className="admin-inquiry-card-meta-value" title={batchName}>{batchName}</span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="admin-inquiry-card-actions" onClick={(e) => e.stopPropagation()}>
                      <select
                        className="admin-admission-inquiries-input admin-inquiry-card-select"
                        value={currentStatus}
                        onChange={(event) =>
                          setStatusMap((prev) => ({
                            ...prev,
                            [id]: event.target.value,
                          }))
                        }
                        aria-label="Inquiry status"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="enrolled">Enrolled</option>
                        <option value="dropped">Dropped</option>
                      </select>
                      <Button
                        variant="primary"
                        disabled={savingId === id}
                        onClick={() => handleSave(id)}
                      >
                        {savingId === id ? "Saving..." : "Save"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminAdmissionInquiries };
export default AdminAdmissionInquiries;
