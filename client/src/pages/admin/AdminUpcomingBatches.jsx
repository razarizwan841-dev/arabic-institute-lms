import { useEffect, useMemo, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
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

const getLocale = (lang) => (lang === 'ur' ? 'ur-PK' : lang === 'ar' ? 'ar-SA' : 'en-US');
const getLang = () => {
  if (typeof document === 'undefined') return 'en';
  return document.documentElement.lang || 'en';
};

const toIsoDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
};

const formatDisplayDate = (value, lang) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getLocale(lang), { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
};

// STEP CREATE-UB-TM — level ka display text (card + search dono ke liye)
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
  const t = useTranslate();
  const lang = getLang();
  const [levels, setLevels] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [editingId, setEditingId] = useState(null);

  // STEP CREATE-UB-TM — create/edit sheet (mobile: neeche se, laptop: side panel)
  const [panelOpen, setPanelOpen] = useState(false);
  // STEP CREATE-UB-TM — search (title / level)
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
    setStartDate(toIsoDate(batch.startDate));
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
        setSuccess(t('admin.upcomingBatches.updated'));
      } else {
        const response = await createUpcomingBatch(body);
        createdId = response?.data?.id || response?.data?._id || null;
        setSuccess(t('admin.upcomingBatches.created'));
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
    if (!window.confirm(t('admin.upcomingBatches.deleteConfirm'))) return;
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
      setSuccess(next ? t('admin.upcomingBatches.hidden') : t('admin.upcomingBatches.visible'));
    } catch (err) {
      setError(err);
    }
  };

  // STEP CREATE-UB-TM + CARDS-SEARCH — search: title (en/ur/ar) ya level
  // (matchesQuery = normalizeText-based, utils/normalizeText.js)
  const visibleBatches = useMemo(() => batches.filter((batch) => {
    if (visibility === 'visible' && batch.isHidden) return false;
    if (visibility === 'hidden' && !batch.isHidden) return false;
    return matchesQuery(
      `${batch.title?.en || ''} ${batch.title?.ur || ''} ${batch.title?.ar || ''} ${levelText(batch)}`,
      query,
    );
  }), [batches, query, visibility]);

  const panelTitle = editingId ? t('admin.upcomingBatches.editTitle') : t('admin.upcomingBatches.createTitle');

  return (
    <section className="admin-upcoming-batches">
      <div className="admin-upcoming-batches-container">
        <header className="admin-upcoming-batches-head">
          <h1 className="admin-upcoming-batches-title">{t('admin.upcomingBatches.title')}</h1>
          <Button variant="primary" className="admin-upcoming-batches-create" onClick={openCreate}>
            {t('admin.upcomingBatches.createCta')}
          </Button>
        </header>

        {!panelOpen && error ? (
          <Banner type="error">{error?.message || t('admin.upcomingBatches.loadError')}</Banner>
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
              placeholder={t('admin.upcomingBatches.searchPlaceholder')}
              ariaLabel={t('admin.upcomingBatches.searchAria')}
            />
            <div className="admin-upcoming-batches-filters" aria-label={t('admin.upcomingBatches.filterAria')}>
              {[
                { key: 'all', label: t('admin.upcomingBatches.filterAll') },
                { key: 'visible', label: t('admin.upcomingBatches.filterVisible') },
                { key: 'hidden', label: t('admin.upcomingBatches.filterHidden') },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`admin-upcoming-batches-filter${visibility === item.key ? ' is-active' : ''}`}
                  aria-pressed={visibility === item.key}
                  onClick={() => setVisibility(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {loading ? <Loader /> : null}

            {!loading && visibleBatches.length === 0 ? (
              <p className="admin-upcoming-batches-empty">
                {batches.length === 0 ? t('admin.upcomingBatches.empty') : t('admin.upcomingBatches.noMatch')}
              </p>
            ) : null}

            {!loading && visibleBatches.length > 0 ? (
              <div className="admin-upcoming-batches-list">
                {visibleBatches.map((batch) => {
                  const id = batch.id || batch._id;
                  const isSelected = editingId === id;
                  const hidden = Boolean(batch.isHidden);
                  const levelValue = levelText(batch) || '-';
                  return (
                    <PortalCard
                      key={id}
                      title={batch.title?.en || batch.title?.ur || batch.title?.ar || '-'}
                      status={hidden ? t('admin.upcomingBatches.statusHidden') : (batch.isActive ? t('admin.upcomingBatches.statusActive') : t('admin.upcomingBatches.statusPaused'))}
                      tone={hidden ? 'muted' : (batch.isActive ? 'ok' : 'muted')}
                      chips={[
                        t('admin.upcomingBatches.levelChip', { value: levelValue }),
                        t('admin.upcomingBatches.startChip', { value: formatDisplayDate(batch.startDate, lang) }),
                      ]}
                      selected={isSelected}
                      onClick={() => handleEdit(batch)}
                      aria-label={t('admin.upcomingBatches.edit')}
                      actions={
                        <>
                          <Button
                            variant="primary"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleEdit(batch);
                            }}
                          >
                            {t('admin.upcomingBatches.edit')}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleToggleHidden(batch);
                            }}
                          >
                            {hidden ? t('admin.upcomingBatches.show') : t('admin.upcomingBatches.hide')}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDelete(id);
                            }}
                          >
                            {t('admin.upcomingBatches.delete')}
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
              aria-label={t('admin.upcomingBatches.closeForm')}
              onClick={closePanel}
            />
            <div className="admin-upcoming-batches-panel-card glass-card">
              <div className="admin-upcoming-batches-panel-head">
                <h2 className="admin-upcoming-batches-panel-title">{panelTitle}</h2>
                <button
                  className="admin-upcoming-batches-panel-close"
                  type="button"
                  aria-label={t('portal.common.close')}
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
                <Banner type="error">{error?.message || t('admin.upcomingBatches.saveError')}</Banner>
              ) : null}

              <form className="admin-upcoming-batches-form" onSubmit={handleSubmit}>
                <div className="admin-upcoming-batches-field">
                  <label className="admin-upcoming-batches-label" htmlFor="title-en">{t('admin.upcomingBatches.titleEn')}</label>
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
                  <label className="admin-upcoming-batches-label" htmlFor="title-ur">{t('admin.upcomingBatches.titleUr')}</label>
                  <input
                    id="title-ur"
                    className="admin-upcoming-batches-input"
                    type="text"
                    value={titleUr}
                    onChange={(event) => setTitleUr(event.target.value)}
                  />
                </div>
                <div className="admin-upcoming-batches-field">
                  <label className="admin-upcoming-batches-label" htmlFor="title-ar">{t('admin.upcomingBatches.titleAr')}</label>
                  <input
                    id="title-ar"
                    className="admin-upcoming-batches-input"
                    type="text"
                    value={titleAr}
                    onChange={(event) => setTitleAr(event.target.value)}
                  />
                </div>
                <div className="admin-upcoming-batches-field">
                  <label className="admin-upcoming-batches-label" htmlFor="level-id">{t('admin.upcomingBatches.level')}</label>
                  <select
                    id="level-id"
                    className="admin-upcoming-batches-input"
                    value={levelId}
                    onChange={(event) => setLevelId(event.target.value)}
                    required
                  >
                    <option value="">{t('admin.upcomingBatches.selectLevel')}</option>
                    {levels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {t('admin.upcomingBatches.levelOption', { number: level.number, name: level.name })}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-upcoming-batches-field">
                  <label className="admin-upcoming-batches-label" htmlFor="start-date">{t('admin.upcomingBatches.startDate')}</label>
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
                    {t('admin.upcomingBatches.active')}
                  </label>
                </div>
                <div className="admin-upcoming-batches-actions">
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? t('portal.common.saving') : (editingId ? t('admin.upcomingBatches.update') : t('admin.upcomingBatches.create'))}
                  </Button>
                  <Button type="button" variant="ghost" onClick={closePanel}>
                    {t('admin.upcomingBatches.cancel')}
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
