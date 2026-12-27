import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { useTranslate } from '../../hooks/useTranslate';
import { matchesQuery } from '../../utils/normalizeText';
import { listLevels } from '../../services/adminService';
import {
  listMyBooks,
  presignBook,
  confirmBook,
  deleteBook,
  setBookHidden,
} from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherBooks.css';

// R2-S1 – BOOK_MAX_MB = 100 (server, API_CONTRACT, STORAGE_SPEC ke saath)
const MAX_BOOK_SIZE_BYTES = 100 * 1024 * 1024;

// STEP CARDS-SEARCH – book status -> PortalCard status tone
const BOOK_STATUS_TONE = {
  ready: 'ok',
  uploading: 'info',
  rejected: 'danger',
};

const formatSize = (bytes) => {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024 * 1024) return `${(value / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${value} B`;
};

const messageForError = (err, t) => {
  switch (err?.code) {
    case 'STORAGE_BLOCKED':
      return t('teacher.books.errStorageBlocked');
    case 'UPLOAD_LIMIT_REACHED':
      return t('teacher.books.errUploadLimit');
    case 'FILE_TOO_LARGE':
      return t('teacher.books.errTooLarge');
    case 'FILE_REJECTED':
      return t('teacher.books.errRejected');
    case 'FILE_TYPE_NOT_ALLOWED':
      return t('teacher.books.errTypeNotAllowed');
    default:
      return err?.message || t('teacher.books.errGeneric');
  }
};

// Browser se seedha R2 PUT (server par file nahi guzarti), progress ke saath
const putFileToR2 = (url, file, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', file.type || 'application/pdf');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`R2 upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading to storage'));
    xhr.send(file);
  });

const TeacherBooks = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [levels, setLevels] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [warning, setWarning] = useState(null);
  const [success, setSuccess] = useState(null);

  // Upload sheet (mobile: neeche se, laptop: side panel)
  const [uploadOpen, setUploadOpen] = useState(false);

  // Search (title) + Active/Hidden tabs
  const [query, setQuery] = useState('');
  const [showHidden, setShowHidden] = useState(false);

  const [levelId, setLevelId] = useState('');
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);

  const loadBooks = useCallback(async () => {
    try {
      const response = await listMyBooks();
      setBooks(response?.data || []);
      setListError(null);
    } catch (err) {
      setListError(err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const [levelsResult] = await Promise.allSettled([listLevels()]);
        await loadBooks();
        if (!cancelled && levelsResult.status === 'fulfilled') {
          setLevels(levelsResult.value?.data || []);
        }
      } catch (err) {
        if (!cancelled) setListError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [loadBooks]);

  const resetForm = useCallback(() => {
    setLevelId('');
    setTitle('');
    setIsPublic(false);
    setFile(null);
    setProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  // Sheet controls – X / Esc / backdrop / band. Upload ke dauran band nahi
  // (warna pending PUT ka form reset ho jata).
  const openUpload = () => {
    setError(null);
    setWarning(null);
    setSuccess(null);
    setUploadOpen(true);
  };

  const closeUpload = useCallback(() => {
    if (uploading) return;
    setUploadOpen(false);
    resetForm();
  }, [uploading, resetForm]);

  useEffect(() => {
    if (!uploadOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeUpload();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [uploadOpen, closeUpload]);

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0];

    if (!selected) {
      setFile(null);
      return;
    }

    if (selected.type !== 'application/pdf') {
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setError(new Error(t('teacher.books.errPdfOnly')));
      return;
    }

    if (selected.size > MAX_BOOK_SIZE_BYTES) {
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setError(new Error(t('teacher.books.errTooLarge')));
      return;
    }

    setFile(selected);
    setError(null);
  };

  // Flow: presign (gate) -> browser se R2 PUT -> confirm.
  // Validation (level/title/PDF/100 MB) aur payload jaise pehle.
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!levelId || !title.trim()) {
      setError(new Error(t('teacher.books.errRequired')));
      return;
    }

    if (!file) {
      setError(new Error(t('teacher.books.errPdfRequired')));
      return;
    }

    if (file.size > MAX_BOOK_SIZE_BYTES) {
      setError(new Error(t('teacher.books.errTooLarge')));
      return;
    }

    setUploading(true);
    setProgress(0);
    setError(null);
    setWarning(null);
    setSuccess(null);

    try {
      // 1. Gate check + presigned PUT URL (300s)
      const presigned = await presignBook({
        levelId,
        title: title.trim(),
        isPublic,
        sizeBytes: file.size,
      });

      const usage = presigned?.data?.usage;
      if (usage?.storage?.level === 'warning' || usage?.classA?.level === 'warning') {
        setWarning(t('teacher.books.warningQuota'));
      }

      // 2. Browser se seedha R2 PUT
      await putFileToR2(presigned.data.url, file, setProgress);

      // 3. HEAD + magic-bytes confirm -> ready
      await confirmBook({
        uploadKey: presigned.data.uploadKey,
        levelId,
        title: title.trim(),
        isPublic,
      });

      setSuccess(t('teacher.books.uploadedSuccess'));
      resetForm();
      setUploadOpen(false);
      await loadBooks();
    } catch (err) {
      setError(err);
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (book) => {
    if (!window.confirm(t('teacher.books.deleteConfirm', { title: book.title }))) return;
    setError(null);
    setSuccess(null);
    try {
      await deleteBook(book.id || book._id);
      setSuccess(t('teacher.books.deleted'));
      await loadBooks();
    } catch (err) {
      setError(err);
    }
  };

  const handleToggleHidden = async (book) => {
    setError(null);
    setSuccess(null);
    try {
      await setBookHidden(book.id || book._id, !book.isHidden);
      setSuccess(book.isHidden ? t('teacher.books.shown') : t('teacher.books.hidden'));
      await loadBooks();
    } catch (err) {
      setError(err);
    }
  };

  // Active / Hidden split + title search
  const activeBooks = useMemo(() => books.filter((book) => !book.isHidden), [books]);
  const hiddenBooks = useMemo(() => books.filter((book) => book.isHidden), [books]);

  const search = query.trim();
  const filteredBooks = useMemo(() => {
    const base = showHidden ? hiddenBooks : activeBooks;
    // STEP CARDS-SEARCH – matchesQuery (normalizeText) se unified search
    return base.filter((book) => matchesQuery(book.title, query));
  }, [showHidden, hiddenBooks, activeBooks, query]);

  const banners = (
    <>
      {error ? <Banner type="error">{messageForError(error, t)}</Banner> : null}
      {warning ? <Banner type="warning">{warning}</Banner> : null}
      {success ? <Banner type="success">{success}</Banner> : null}
    </>
  );

  return (
    <section className="teacher-books">
      <div className={`teacher-books-container${uploadOpen ? ' is-panel-open' : ''}`}>
        {/* Header: title + "+ Upload" (sheet kholta hai) */}
        <div className="teacher-books-header">
          <h1 className="teacher-books-title">{t('teacher.books.title')}</h1>
          <Button
            type="button"
            variant="primary"
            className="teacher-books-upload-btn"
            onClick={openUpload}
            disabled={uploading}
          >
            {t('teacher.books.uploadCta')}
          </Button>
        </div>

        <div className={`teacher-books-grid${uploadOpen ? ' is-panel-open' : ''}`}>
          <div className="glass-card teacher-books-main">
            {/* Sheet khuli ho to banners sheet ke andar; band ho to yahan */}
            {!uploadOpen ? banners : null}

            {/* Search (title) + Active / Hidden tabs */}
            <div className="teacher-books-toolbar">
              <ListSearch
                id="teacher-books-search"
                value={query}
                onChange={setQuery}
                placeholder={t('teacher.books.searchPlaceholder')}
                ariaLabel={t('teacher.books.searchAria')}
              />
              <div className="teacher-books-tabs" role="group" aria-label={t('teacher.books.visibilityAria')}>
                <button
                  type="button"
                  className={`teacher-books-tab${!showHidden ? ' teacher-books-tab--active' : ''}`}
                  aria-pressed={!showHidden}
                  onClick={() => setShowHidden(false)}
                >
                  {t('teacher.books.activeTab', { count: new Intl.NumberFormat(lang || 'en').format(activeBooks.length) })}
                </button>
                <button
                  type="button"
                  className={`teacher-books-tab${showHidden ? ' teacher-books-tab--active' : ''}`}
                  aria-pressed={showHidden}
                  onClick={() => setShowHidden(true)}
                >
                  {t('teacher.books.hiddenTab', { count: new Intl.NumberFormat(lang || 'en').format(hiddenBooks.length) })}
                </button>
              </div>
            </div>

            <div className="teacher-books-list-section">
              <h2 className="teacher-books-list-title">
                {showHidden ? t('teacher.books.hiddenBooks') : t('teacher.books.uploadedBooks')}
              </h2>

              {loading ? <Loader /> : null}

              {!loading && listError ? (
                <Banner type="error">{listError?.message || t('teacher.books.listError')}</Banner>
              ) : null}

              {!loading && !listError && books.length === 0 ? (
                <p className="teacher-books-empty">{t('teacher.books.empty')}</p>
              ) : null}

              {!loading && !listError && books.length > 0 && filteredBooks.length === 0 ? (
                <p className="teacher-books-empty">
                  {search
                    ? t('teacher.books.noMatch', { query: query.trim() })
                    : t('teacher.books.noHidden')}
                </p>
              ) : null}

              {!loading && !listError && filteredBooks.length > 0 ? (
                <div className="teacher-books-list">
                  {filteredBooks.map((book) => {
                    const id = book.id || book._id;
                    return (
                      <PortalCard
                        key={id}
                        title={book.title}
                        status={t(BOOK_STATUS_TONE[book.status] ? `status.${book.status}` : 'status.unknown')}
                        tone={BOOK_STATUS_TONE[book.status] || 'muted'}
                        chips={[
                          book.levelNumber ? t('teacher.books.levelChip', { n: new Intl.NumberFormat(lang || 'en').format(book.levelNumber) }) : '',
                          formatSize(book.fileSize),
                          book.isPublic ? t('teacher.books.publicChip') : t('teacher.books.portalOnlyChip'),
                          book.isHidden ? t('teacher.books.hiddenChip') : '',
                        ]}
                        dimmed={book.isHidden}
                        actions={(
                          <>
                            {/* Hide (Active tab) / Show (Hidden tab) – confirm nahi, sirf Delete par */}
                            <Button
                              variant="ghost"
                              onClick={() => handleToggleHidden(book)}
                              disabled={uploading}
                            >
                              {book.isHidden ? t('common.show') : t('common.hide')}
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() => handleDelete(book)}
                              disabled={uploading}
                            >
                              {t('common.delete')}
                            </Button>
                          </>
                        )}
                      />
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>

          {/* STEP BOOKS-UI – Upload sheet (mobile: neeche se slide-up, laptop: right panel) */}
          {uploadOpen ? (
            <div
              className="teacher-books-sheet is-open"
              role="dialog"
              aria-modal="true"
              aria-label={t('teacher.books.uploadTitle')}
            >
              <button
                className="teacher-books-sheet-backdrop"
                type="button"
                aria-label={t('teacher.books.closeUploadAria')}
                onClick={closeUpload}
                disabled={uploading}
              />
              <div className="teacher-books-sheet-card glass-card">
                <div className="teacher-books-sheet-handle" aria-hidden="true" />

                <header className="teacher-books-sheet-head">
                  <p className="teacher-books-sheet-name">{t('teacher.books.uploadTitle')}</p>
                  <button
                    className="teacher-books-sheet-close"
                    type="button"
                    aria-label={t('common.close')}
                    onClick={closeUpload}
                    disabled={uploading}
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
                </header>

                <div className="teacher-books-sheet-body">
                  {/* Banners sheet ke andar (list ke peeche nahi chhupte) */}
                  {banners}

                  <form className="teacher-books-form" onSubmit={handleSubmit}>
                    <div className="teacher-books-field">
                      <label className="teacher-books-label" htmlFor="teacher-books-level">{t('teacher.books.levelLabel')}</label>
                      <select
                        id="teacher-books-level"
                        className="teacher-books-input"
                        value={levelId}
                        onChange={(event) => setLevelId(event.target.value)}
                        disabled={uploading}
                        required
                      >
                        <option value="">{t('teacher.books.selectLevel')}</option>
                        {levels.map((level) => (
                          <option key={level.id} value={level.id}>
                            {t('teacher.books.levelOption', { number: new Intl.NumberFormat(lang || 'en').format(level.number), name: level.name })}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="teacher-books-field">
                      <label className="teacher-books-label" htmlFor="teacher-books-title">{t('teacher.books.titleLabel')}</label>
                      <input
                        id="teacher-books-title"
                        className="teacher-books-input"
                        type="text"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        disabled={uploading}
                        required
                      />
                    </div>

                    <div className="teacher-books-field teacher-books-checkbox">
                      <label className="teacher-books-label">
                        <input
                          type="checkbox"
                          checked={isPublic}
                          onChange={(event) => setIsPublic(event.target.checked)}
                          disabled={uploading}
                        />
                        {t('teacher.books.publicLabel')}
                      </label>
                    </div>

                    <div className="teacher-books-field">
                      <label className="teacher-books-label" htmlFor="teacher-books-file">{t('teacher.books.pdfLabel')}</label>
                      <input
                        id="teacher-books-file"
                        ref={fileInputRef}
                        className="teacher-books-input"
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={handleFileChange}
                        disabled={uploading}
                      />
                      <p className="teacher-books-hint">{t('teacher.books.hint')}</p>
                    </div>

                    {uploading ? (
                      <div className="teacher-books-progress" aria-live="polite">
                        <div
                          className="teacher-books-progress-bar"
                          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                        />
                        <span className="teacher-books-progress-text">{t('teacher.books.uploadingProgress', { percent: new Intl.NumberFormat(lang || 'en').format(Math.min(100, progress)) })}</span>
                      </div>
                    ) : null}

                    <div className="teacher-books-actions">
                      <Button type="submit" variant="primary" disabled={uploading}>
                        {uploading ? (
                          <span className="teacher-books-uploading">
                            <Loader />
                            {t('teacher.books.uploading')}
                          </span>
                        ) : (
                          t('teacher.books.uploadAction')
                        )}
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherBooks };
export default TeacherBooks;
