import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listLevels, listUpcomingBatches, createUpcomingBatch, updateUpcomingBatch, setUpcomingBatchHidden, deleteUpcomingBatch } from '../../services/adminService';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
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

// STEP CREATE-UB-TM – level ka display text (card + search dono ke liye)
const levelText = (batch) => {
  const level = batch?.levelId;
  if (level && typeof level === 'object') {
    return level.number
      ? `Level ${level.number} - ${level.title?.en || level.name || ''}`
      : level.title?.en || level.name || '';
  }
  return level ? String(level) : '';
};

const AdminUpcomingBatches = () => {
  const [levels, setLevels] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [editingId, setEditingId] = useState(null);

  // STEP CREATE-UB-TM – create/edit sheet (mobile: neeche se, laptop: side panel)
  const [panelOpen, setPanelOpen] = useState(false);
  // STEP CREATE-UB-TM – search (title / level)
  const [query, setQuery] = useState('');
  // STEP UPCOMING-MANAGE — visibility filter (All / Visible / Hidden)
  const [visibility, setVisibility] = useState('all');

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

  // pinId: create ke baad naya item list ke UPAR (client-side reorder, koi server change nahi)
  const loadBatches = async (pinId) => {
    setLoading(true);
    setError(null);
    try {
      const response = await listUpcomingBatches({ limit: 100 });
      let data = response?.data || [];
      if (pinId) {
        const index = data.findIndex(
          (batch) => String(batch.id || batch._id) === String(pinId)
        );
        if (index > 0) {
          const [pinned] = data.splice(index, 1);
          data = [pinned, ...data];
        }
      }
      setBatches(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLevels();
    loadBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const openCreate = () => {
    resetForm();
    setSuccess(null);
    setError(null);
    setPanelOpen(true);
  };

  const handleEdit = (batch) => {
    setEditingId(batch.id || batch._id);
    setTitleEn(batch.title?.en || '');
    setTitleUr(batch.title?.ur || '');
    setTitleAr(batch.title?.ar || '');
    setLevelId(batch.levelId?._id || batch.levelId || '');
    setStartDate(formatDate(batch.startDate));
    setIsActive(batch.isActive !== false);
    setSuccess(null);
    setPanelOpen(true);
  };

  const closePanel = () => {
    setPanelOpen(false);
    resetForm();
  };

  // Esc se sheet/panel band
  useEffect(() => {
    if (!panelOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen]);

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
      let createdId = null;
      if (editingId) {
        await updateUpcomingBatch(editingId, body);
        setSuccess('Upcoming batch updated.');
      } else {
        const response = await createUpcomingBatch(body);
        createdId = response?.data?.id || response?.data?._id || null;
        setSuccess('Upcoming batch created.');
      }
      closePanel();
      // Create ke baad list upar: search reset + reload (naya item top par)
      setQuery('');
      await loadBatches(createdId);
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

  const handleToggleHidden = async (batch) => {
    const id = batch.id || batch._id;
    const next = !batch.isHidden;
    setError(null);
    try {
      await setUpcomingBatchHidden(id, next);
      setBatches((prev) => prev.map((item) => {
        const itemId = item.id || item._id;
        return String(itemId) === String(id) ? { ...item, isHidden: next } : item;
      }));
      setSuccess(next ? 'Upcoming batch hidden.' : 'Upcoming batch is now visible.');
    } catch (err) {
      setError(err);
    }
  };

  // STEP CREATE-UB-TM + CARDS-SEARCH – search: title (en/ur/ar) ya level
  // (matchesQuery = normalizeText-based, utils/normalizeText.js)
  const visibleBatches = useMemo(() => batches.filter((batch) => {
    if (visibility === 'visible' && batch.isHidden) return false;
    if (visibility === 'hidden' && !batch.isHidden) return false;
    return matchesQuery(
      `${batch.title?.en || ''} ${batch.title?.ur || ''} ${batch.title?.ar || ''} ${levelText(batch)}`,
      query,
    );
  }), [batches, query, visibility]);

  const panelTitle = editingId ? 'Edit upcoming batch' : 'Create upcoming batch';

  return (
    <section className="admin-upcoming-batches">
      <div className="admin-upcoming-batches-container">
        <header className="admin-upcoming-batches-head">
          <h1 className="admin-upcoming-batches-title">Upcoming Batches</h1>
          <Button variant="primary" className="admin-upcoming-batches-create" onClick={openCreate}>
            + Create
          </Button>
        </header>

        {!panelOpen && error ? (
          <Banner type="error">{error?.message || 'We could not load upcoming batches. Please try again.'}</Banner>
        ) : null}

        {!panelOpen && success ? (
          <Banner type="success">{success}</Banner>
        ) : null}

        <div
          className={`admin-upcoming-batches-grid${panelOpen ? ' is-panel-open' : ''}`}
        >
          {/* ---------- Left: search + list (shared ListSearch + PortalCard) ---------- */}
          <div className="admin-upcoming-batches-list-col glass-card">
            <ListSearch
              id="admin-upcoming-batches-search"
              value={query}
              onChange={setQuery}
              placeholder="Search by title or level"
              ariaLabel="Search upcoming batches by title or level"
            />
            <div className="admin-upcoming-batches-filters" aria-label="Visibility filter">
              {['all', 'visible', 'hidden'].map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`admin-upcoming-batches-filter${visibility === key ? ' is-active' : ''}`}
                  aria-pressed={visibility === key}
                  onClick={() => setVisibility(key)}
                >
                  {key === 'all' ? 'All' : key === 'visible' ? 'Visible' : 'Hidden'}
                </button>
              ))}
            </div>

            {loading ? <Loader /> : null}

            {!loading && visibleBatches.length === 0 ? (
              <p className="admin-upcoming-batches-empty">
                {batches.length === 0 ? 'No upcoming batches' : 'No upcoming batches match this search'}
              </p>
            ) : null}

            {!loading && visibleBatches.length > 0 ? (
              <div className="admin-upcoming-batches-list">
                {visibleBatches.map((batch) => {
                  const id = batch.id || batch._id;
                  const isSelected = editingId === id;
                  const hidden = Boolean(batch.isHidden);
                  return (
                    <PortalCard
                      key={id}
                      title={batch.title?.en}
                      status={hidden ? 'Hidden' : (batch.isActive ? 'active' : 'paused')}
                      tone={hidden ? 'muted' : (batch.isActive ? 'ok' : 'muted')}
                      chips={[
                        `Level: ${levelText(batch) || '-'}`,
                        `Start: ${formatDate(batch.startDate)}`,
                      ]}
                      selected={isSelected}
                      onClick={() => handleEdit(batch)}
                      aria-label={`Edit ${batch.title?.en || 'upcoming batch'}`}
                      actions={
                        <>
                          <Button
                            variant="primary"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleEdit(batch);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleToggleHidden(batch);
                            }}
                          >
                            {hidden ? 'Show' : 'Hide'}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDelete(id);
                            }}
                          >
                            Delete
                          </Button>
                        </>
                      }
                    />
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* ---------- Right: create/edit sheet (mobile) / side panel (laptop) ---------- */}
          <div className={`admin-upcoming-batches-panel${panelOpen ? ' is-open' : ''}`}>
            <button
              className="admin-upcoming-batches-panel-backdrop"
              type="button"
              aria-label="Close form"
              onClick={closePanel}
            />
            <div className="admin-upcoming-batches-panel-card glass-card">
              <div className="admin-upcoming-batches-panel-head">
                <h2 className="admin-upcoming-batches-panel-title">{panelTitle}</h2>
                <button
                  className="admin-upcoming-batches-panel-close"
                  type="button"
                  aria-label="Close"
                  onClick={closePanel}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {error ? (
                <Banner type="error">{error?.message || 'We could not save upcoming batch. Please try again.'}</Banner>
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
                  <Button type="button" variant="ghost" onClick={closePanel}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export { AdminUpcomingBatches };
export default AdminUpcomingBatches;
