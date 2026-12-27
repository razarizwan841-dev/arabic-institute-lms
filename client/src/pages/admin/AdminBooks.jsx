import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
import {
  listLevels,
  listBooks,
  presignBook,
  confirmBook,
  deleteBook,
  setBookHidden,
} from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminBooks.css';

// R2-S1 – BOOK_MAX_MB = 100 (server, API_CONTRACT, STORAGE_SPEC ke saath)
const MAX_BOOK_SIZE_BYTES = 100 * 1024 * 1024;

// STEP CARDS-SEARCH – book status -> PortalCard status tone
const BOOK_STATUS_TONE = {
  ready: 'ok',
  uploading: 'info',
  rejected: 'danger',
};

// STEP BOOKS-UI – storage card client-side calculate hoti hai (books list se),
// kyunki /api/founder/storage sirf FOUNDER role ke liye hai (Admin par 403).
// Formula STORAGE_SPEC.md wala: sum(fileSize) jahan status=ready && !isHidden,
// limit = R2_FREE_STORAGE_GB ka default (10 GB), warn 80% / block 90%.
const STORAGE_LIMIT_BYTES = 10 * 1024 * 1024 * 1024;
const USAGE_WARN_PERCENT = 80;
const USAGE_BLOCK_PERCENT = 90;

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
      return t('admin.books.errStorageFull');
    case 'UPLOAD_LIMIT_REACHED':
      return t('admin.books.errOpsLimit');
    case 'FILE_TOO_LARGE':
      return t('admin.books.errFileTooLarge');
    case 'FILE_REJECTED':
      return t('admin.books.errFileRejected');
    case 'FILE_TYPE_NOT_ALLOWED':
      return t('admin.books.errPdfOnly');
    default:
      return err?.message || t('admin.books.errUploadFailed');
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

const AdminBooks = () => {
  const t = useTranslate();
  const [levels, setLevels] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [warning, setWarning] = useState(null);
  const [success, setSuccess] = useState(null);

  // STEP BOOKS-UI – upload sheet (mobile: neeche se, laptop: side panel)
  const [uploadOpen, setUploadOpen] = useState(false);

  // STEP BOOKS-UI – search (title) + Active/Hidden tabs
  const [query, setQuery] = useState('');
  const [showHidden, setShowHidden] = useState(false);

  const [levelId, setLevelId] = useState('');
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);

  const loadBooks = useCallback(async () => {
    try {
      const response = await listBooks();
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
        const [levelsResponse] = await Promise.all([listLevels(), loadBooks()]);
        if (!cancelled && levelsResponse) {
          setLevels(levelsResponse?.data || []);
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
      setError(new Error(t('admin.books.errPdfOnly')));
      return;
    }

    if (selected.size > MAX_BOOK_SIZE_BYTES) {
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setError(new Error(t('admin.books.errFileTooLarge')));
      return;
    }

    setFile(selected);
    setError(null);
  };

  // STEP BOOKS-UI – flow bilkul wahi: presign (gate) -> browser se R2 PUT -> confirm.
  // Validation (level/title/PDF/100 MB) aur payload jaise pehle.
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!levelId || !title.trim()) {
      setError(new Error(t('admin.books.errRequiredFields')));
      return;
    }

    if (!file) {
      setError(new Error(t('admin.books.errPdfRequired')));
      return;
    }

    if (file.size > MAX_BOOK_SIZE_BYTES) {
      setError(new Error(t('admin.books.errFileTooLarge')));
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
        setWarning(t('admin.books.warnNearLimit'));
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

      setSuccess(t('admin.books.uploadSuccess'));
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
    if (!window.confirm(t('admin.books.deleteConfirm', { title: book.title || '' }))) return;
    setError(null);
    setSuccess(null);
    try {
      await deleteBook(book.id || book._id);
      setSuccess(t('admin.books.deleteSuccess'));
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
      setSuccess(book.isHidden ? t('admin.books.showSuccess') : t('admin.books.hideSuccess'));
      await loadBooks();
    } catch (err) {
      setError(err);
    }
  };

  // STEP BOOKS-UI – Active / Hidden split + title search
  const activeBooks = useMemo(() => books.filter((book) => !book.isHidden), [books]);
  const hiddenBooks = useMemo(() => books.filter((book) => book.isHidden), [books]);

  const search = query.trim();
  const filteredBooks = useMemo(() => {
    const base = showHidden ? hiddenBooks : activeBooks;
    // STEP CARDS-SEARCH – matchesQuery (normalizeText) se unified search
    return base.filter((book) => matchesQuery(book.title, query));
  }, [showHidden, hiddenBooks, activeBooks, query]);

  // STEP BOOKS-UI – storage usage card (client-side, books list se)
  const storage = useMemo(() => {
    const readyVisible = books.filter(
      (book) => book.status === 'ready' && !book.isHidden,
    );
    const usedBytes = readyVisible.reduce(
      (sum, book) => sum + (Number(book.fileSize) || 0),
      0,
    );
    const percent = Math.min(
      100,
      Math.round((usedBytes / STORAGE_LIMIT_BYTES) * 1000) / 10,
    );
    const level = percent >= USAGE_BLOCK_PERCENT
      ? 'block'
      : percent >= USAGE_WARN_PERCENT
        ? 'warning'
        : 'ok';
    return { usedBytes, count: readyVisible.length, percent, level };
  }, [books]);

  const banners = (
    <>
      {error ? <Banner type="error">{messageForError(error, t)}</Banner> : null}
      {warning ? <Banner type="warning">{warning}</Banner> : null}
      {success ? <Banner type="success">{success}</Banner> : null}
    </>
  );

  return (
    <section className="admin-books">
      <div className={`admin-books-container${uploadOpen ? ' is-panel-open' : ''}`}>
        {/* Header: title + "{t('admin.books.uploadCta')}" (sheet kholta hai) */}
        <div className="admin-books-header">
          <h1 className="admin-books-title">{t('admin.books.title')}</h1>
          <Button
            type="button"
            variant="primary"
            className="admin-books-upload-btn"
            onClick={openUpload}
            disabled={uploading}
          >
            {t('admin.books.uploadCta')}
          </Button>
        </div>

        {/* STEP BOOKS-UI – Storage usage card (upar, existing books data se) */}
        <div className="glass-card admin-books-storage">
          <div className="admin-books-storage-head">
            <h2 className="admin-books-storage-title">{t('admin.books.storageUsage')}</h2>
            <span className={`admin-books-usage-percent admin-books-usage-percent--${storage.level}`}>
              {storage.percent}%
            </span>
          </div>
          <div className="admin-books-usage-track" aria-hidden="true">
            <div
              className={`admin-books-usage-fill admin-books-usage-fill--${storage.level}`}
              style={{ width: `${storage.percent}%` }}
            />
          </div>
          <p className="admin-books-storage-detail">
            {formatSize(storage.usedBytes)} / {formatSize(STORAGE_LIMIT_BYTES)} · {storage.count} ready · {hiddenBooks.length} hidden
          </p>
          {storage.level === 'block' ? (
            <p className="admin-books-storage-note admin-books-storage-note--block">
              {t('admin.books.warnFull')}
            </p>
          ) : null}
          {storage.level === 'warning' ? (
            <p className="admin-books-storage-note admin-books-storage-note--warning">
              {t('admin.books.warnNearLimit')}
            </p>
          ) : null}
          <p className="admin-books-storage-hint">
            {t('admin.books.storageHint')}
          </p>
        </div>

        <div className={`admin-books-grid${uploadOpen ? ' is-panel-open' : ''}`}>
          <div className="glass-card admin-books-main">
            {/* Sheet khuli ho to banners sheet ke andar; band ho to yahan */}
            {!uploadOpen ? banners : null}

            {/* Search (title) + Active / Hidden tabs */}
            <div className="admin-books-toolbar">
              <ListSearch
                id="admin-books-search"
                value={query}
                onChange={setQuery}
                placeholder={t('admin.books.searchPlaceholder')}
                ariaLabel={t('admin.books.searchAria')}
              />
              <div className="admin-books-tabs" role="group" aria-label={t('admin.books.visibilityAria')}>
                <button
                  type="button"
                  className={`admin-books-tab${!showHidden ? ' admin-books-tab--active' : ''}`}
                  aria-pressed={!showHidden}
                  onClick={() => setShowHidden(false)}
                >
                  {t('admin.books.activeTab', { count: activeBooks.length })}
                </button>
                <button
                  type="button"
                  className={`admin-books-tab${showHidden ? ' admin-books-tab--active' : ''}`}
                  aria-pressed={showHidden}
                  onClick={() => setShowHidden(true)}
                >
                  {t('admin.books.hiddenTab', { count: hiddenBooks.length })}
                </button>
              </div>
            </div>

            <div className="admin-books-list-section">
              <h2 className="admin-books-list-title">
                {showHidden ? t('admin.books.hiddenBooks') : t('admin.books.uploadedBooks')}
              </h2>

              {loading ? <Loader /> : null}

              {!loading && listError ? (
                <Banner type="error">{listError?.message || 'We could not load the books.'}</Banner>
              ) : null}

              {!loading && !listError && books.length === 0 ? (
                <p className="admin-books-empty">{t('admin.books.empty')}</p>
              ) : null}

              {!loading && !listError && books.length > 0 && filteredBooks.length === 0 ? (
                <p className="admin-books-empty">
                  {search
                    ? `No books match "${query.trim()}"`
                    : 'No hidden books'}
                </p>
              ) : null}

              {!loading && !listError && filteredBooks.length > 0 ? (
                <div className="admin-books-list">
                  {filteredBooks.map((book) => {
                    const id = book.id || book._id;
                    return (
                      <PortalCard
                        key={id}
                        title={book.title}
                        status={book.status ? (t(`status.${book.status}`) === `status.${book.status}` ? book.status : t(`status.${book.status}`)) : t('status.unknown')}
                        tone={BOOK_STATUS_TONE[book.status] || 'muted'}
                        chips={[
                          book.levelNumber ? t('admin.books.levelChip', { n: book.levelNumber }) : '',
                          formatSize(book.fileSize),
                          book.isPublic ? t('admin.books.public') : t('admin.books.portalOnly'),
                          book.isHidden ? t('status.hidden') : '',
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
              className="admin-books-sheet is-open"
              role="dialog"
              aria-modal="true"
              aria-label={t('admin.books.uploadAria')}
            >
              <button
                className="admin-books-sheet-backdrop"
                type="button"
                aria-label={t('admin.books.closeUploadAria')}
                onClick={closeUpload}
                disabled={uploading}
              />
              <div className="admin-books-sheet-card glass-card">
                <div className="admin-books-sheet-handle" aria-hidden="true" />

                <header className="admin-books-sheet-head">
                  <p className="admin-books-sheet-name">{t('admin.books.uploadTitle')}</p>
                  <button
                    className="admin-books-sheet-close"
                    type="button"
                    aria-label={t('portal.common.close')}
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

                <div className="admin-books-sheet-body">
                  {/* Banners sheet ke andar (list ke peeche nahi chhupte) */}
                  {banners}

                  <form className="admin-books-form" onSubmit={handleSubmit}>
                    <div className="admin-books-field">
                      <label className="admin-books-label" htmlFor="admin-books-level">{t('admin.books.level')}</label>
                      <select
                        id="admin-books-level"
                        className="admin-books-input"
                        value={levelId}
                        onChange={(event) => setLevelId(event.target.value)}
                        disabled={uploading}
                        required
                      >
                        <option value="">{t('admin.books.selectLevel')}</option>
                        {levels.map((level) => (
                          <option key={level.id} value={level.id}>
                            {t('admin.books.levelOption', { number: level.number, name: level.name })}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="admin-books-field">
                      <label className="admin-books-label" htmlFor="admin-books-title">{t('admin.books.bookTitle')}</label>
                      <input
                        id="admin-books-title"
                        className="admin-books-input"
                        type="text"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        disabled={uploading}
                        required
                      />
                    </div>

                    <div className="admin-books-field admin-books-checkbox">
                      <label className="admin-books-label">
                        <input
                          type="checkbox"
                          checked={isPublic}
                          onChange={(event) => setIsPublic(event.target.checked)}
                          disabled={uploading}
                        />
                        {t('admin.books.publicLabel')}
                      </label>
                    </div>

                    <div className="admin-books-field">
                      <label className="admin-books-label" htmlFor="admin-books-file">{t('admin.books.bookPdf')}</label>
                      <input
                        id="admin-books-file"
                        ref={fileInputRef}
                        className="admin-books-input"
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={handleFileChange}
                        disabled={uploading}
                      />
                      <p className="admin-books-hint">{t('admin.books.uploadHint')}</p>
                    </div>

                    {uploading ? (
                      <div className="admin-books-progress" aria-live="polite">
                        <div
                          className="admin-books-progress-bar"
                          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                        />
                        <span className="admin-books-progress-text">{t('admin.books.uploadingProgress', { percent: Math.min(100, progress) })}</span>
                      </div>
                    ) : null}

                    <div className="admin-books-actions">
                      <Button type="submit" variant="primary" disabled={uploading}>
                        {uploading ? (
                          <span className="admin-books-uploading">
                            <Loader />
                            {t('admin.books.uploading')}
                          </span>
                        ) : (
                          t('common.upload')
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

export { AdminBooks };
export default AdminBooks;
