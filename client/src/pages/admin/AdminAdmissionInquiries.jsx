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
  return date.toLocaleString();
};

const AdminAdmissionInquiries = () => {
  const [filter, setFilter] = useState("all");
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [statusMap, setStatusMap] = useState({});
  const [savingId, setSavingId] = useState(null);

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
                return (
                  <div key={id} className="admin-admission-inquiries-item">
                    <p className="admin-admission-inquiries-item-text">
                      Name: {inquiry.name}
                    </p>
                    <p className="admin-admission-inquiries-item-text">
                      Phone: {inquiry.phone}
                    </p>
                    {inquiry.email ? (
                      <p className="admin-admission-inquiries-item-text">
                        Email: {inquiry.email}
                      </p>
                    ) : null}
                    <p className="admin-admission-inquiries-item-text">
                      Level: {inquiry.selectedLevel ?? "-"}
                    </p>
                    <p className="admin-admission-inquiries-item-text">
                      Batch: {inquiry.batchId?.name || "Koi nahi"}
                    </p>
                    <p className="admin-admission-inquiries-item-text">
                      Date: {formatDate(inquiry.createdAt)}
                    </p>
                    <div className="admin-admission-inquiries-actions">
                      <select
                        className="admin-admission-inquiries-input"
                        value={statusMap[id] || inquiry.status || "new"}
                        onChange={(event) =>
                          setStatusMap((prev) => ({
                            ...prev,
                            [id]: event.target.value,
                          }))
                        }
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
