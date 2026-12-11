import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listLevels, listUpcomingBatches, createUpcomingBatch, updateUpcomingBatch, deleteUpcomingBatch } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminUpcomingBatches.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().split('T')[0];
};

const AdminUpcomingBatches = () => {
  const [levels, setLevels] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [titleEn, setTitleEn] = useState('');
  const [titleUr, setTitleUr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [levelId, setLevelId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadLevels = async () => {
    try {
      const response = await listLevels();
      setLevels(response?.data || []);
    } catch (err) {
      setError(err);
    }
  };

  const loadBatches = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listUpcomingBatches({ limit: 100 });
      setBatches(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLevels();
    loadBatches();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitleEn('');
    setTitleUr('');
    setTitleAr('');
    setLevelId('');
    setStartDate('');
    setIsActive(true);
  };

  const handleEdit = (batch) => {
    setEditingId(batch.id || batch._id);
    setTitleEn(batch.title?.en || '');
    setTitleUr(batch.title?.ur || '');
    setTitleAr(batch.title?.ar || '');
    setLevelId(batch.levelId?._id || batch.levelId || '');
    setStartDate(formatDate(batch.startDate));
    setIsActive(batch.isActive !== false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const title = {
        en: titleEn.trim(),
        ur: (titleUr || titleEn).trim(),
        ar: (titleAr || titleEn).trim()
      };
      const body = { title, levelId, startDate, isActive };
      if (editingId) {
        await updateUpcomingBatch(editingId, body);
        setSuccess('Upcoming batch updated.');
      } else {
        await createUpcomingBatch(body);
        setSuccess('Upcoming batch created.');
      }
      resetForm();
      await loadBatches();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this upcoming batch?')) return;
    setError(null);
    try {
      await deleteUpcomingBatch(id);
      await loadBatches();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section className="admin-upcoming-batches">
      <div className="admin-upcoming-batches-container">
        <div className="glass-card admin-upcoming-batches-card">
          <h1 className="admin-upcoming-batches-title">Upcoming Batches</h1>

          {error ? (
            <Banner type="error">{error?.message || 'We could not load upcoming batches. Please try again.'}</Banner>
          ) : null}

          {success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          <form className="admin-upcoming-batches-form" onSubmit={handleSubmit}>
            <div className="admin-upcoming-batches-field">
              <label className="admin-upcoming-batches-label" htmlFor="title-en">Title (EN)</label>
              <input
                id="title-en"
                className="admin-upcoming-batches-input"
                type="text"
                value={titleEn}
                onChange={(event) => setTitleEn(event.target.value)}
                required
              />
            </div>
            <div className="admin-upcoming-batches-field">
              <label className="admin-upcoming-batches-label" htmlFor="title-ur">Title (UR)</label>
              <input
                id="title-ur"
                className="admin-upcoming-batches-input"
                type="text"
                value={titleUr}
                onChange={(event) => setTitleUr(event.target.value)}
              />
            </div>
            <div className="admin-upcoming-batches-field">
              <label className="admin-upcoming-batches-label" htmlFor="title-ar">Title (AR)</label>
              <input
                id="title-ar"
                className="admin-upcoming-batches-input"
                type="text"
                value={titleAr}
                onChange={(event) => setTitleAr(event.target.value)}
              />
            </div>
            <div className="admin-upcoming-batches-field">
              <label className="admin-upcoming-batches-label" htmlFor="level-id">Level</label>
              <select
                id="level-id"
                className="admin-upcoming-batches-input"
                value={levelId}
                onChange={(event) => setLevelId(event.target.value)}
                required
              >
                <option value="">Select level</option>
                {levels.map((level) => (
                  <option key={level.id} value={level.id}>{`Level ${level.number} - ${level.name}`}</option>
                ))}
              </select>
            </div>
            <div className="admin-upcoming-batches-field">
              <label className="admin-upcoming-batches-label" htmlFor="start-date">Start Date</label>
              <input
                id="start-date"
                className="admin-upcoming-batches-input"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </div>
            <div className="admin-upcoming-batches-field admin-upcoming-batches-checkbox">
              <label className="admin-upcoming-batches-label">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) => setIsActive(event.target.checked)}
                />
                Active
              </label>
            </div>
            <div className="admin-upcoming-batches-actions">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update' : 'Create'}
              </Button>
              {editingId ? (
                <Button type="button" variant="ghost" onClick={resetForm}>
                  Cancel edit
                </Button>
              ) : null}
            </div>
          </form>

          {loading ? <Loader /> : null}

          {!loading && batches.length === 0 ? (
            <p className="admin-upcoming-batches-empty">No upcoming batches</p>
          ) : null}

          {!loading && batches.length > 0 ? (
            <div className="admin-upcoming-batches-list">
              {batches.map((batch) => {
                const id = batch.id || batch._id;
                return (
                  <div key={id} className="admin-upcoming-batches-item">
                    <p className="admin-upcoming-batches-item-text">Title: {batch.title?.en}</p>
                    <p className="admin-upcoming-batches-item-text">Level: {batch.levelId?.number ? `Level ${batch.levelId.number} - ${batch.levelId.title?.en || ''}` : batch.levelId}</p>
                    <p className="admin-upcoming-batches-item-text">Start: {formatDate(batch.startDate)}</p>
                    <p className="admin-upcoming-batches-item-text">Active: {String(batch.isActive)}</p>
                    <div className="admin-upcoming-batches-item-actions">
                      <Button variant="primary" onClick={() => handleEdit(batch)}>Edit</Button>
                      <Button variant="ghost" onClick={() => handleDelete(id)}>Delete</Button>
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

export { AdminUpcomingBatches };
export default AdminUpcomingBatches;