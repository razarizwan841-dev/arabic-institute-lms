import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import { listMyBooks, downloadBook } from '../../services/studentService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentBooks.css';

const formatSize = (bytes, lang) => {
  const value = Number(bytes) || 0;
  const locale = lang || 'en';
  if (value >= 1024 * 1024) {
    const mb = (value / (1024 * 1024)).toFixed(1);
    return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Number(mb))} MB`;
  }
  if (value >= 1024) {
    return `${new Intl.NumberFormat(locale).format(Math.round(value / 1024))} KB`;
  }
  return `${new Intl.NumberFormat(locale).format(value)} B`;
};

const StudentBooks = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [openingId, setOpeningId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await listMyBooks();
        if (!cancelled) setBooks(response?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpen = async (book) => {
    const id = book.id || book._id;
    setOpeningId(id);
    setNotice(null);

    try {
      const response = await downloadBook(id);
      const url = response?.data?.url;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        setNotice({ type: 'error', text: t('student.books.downloadLinkMissing') });
      }
    } catch (err) {
      if (err?.status === 429 || err?.code === 'SIGNED_URL_PAUSED') {
        setNotice({
          type: 'info',
          text: t('student.books.unavailableTryLater'),
        });
      } else if (err?.code === 'FORBIDDEN') {
        setNotice({ type: 'error', text: t('student.books.notForLevel') });
      } else if (err?.code === 'NOT_FOUND') {
        setNotice({ type: 'error', text: t('student.books.notAvailable') });
      } else {
        setNotice({ type: 'error', text: err?.message || t('student.books.downloadFailed') });
      }
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <section className="student-books">
      <div className="student-books-container">
        <div className="glass-card student-books-card">
          <h1 className="student-books-title">{t('student.books.title')}</h1>

          {notice ? <Banner type={notice.type}>{notice.text}</Banner> : null}

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('student.books.loadError')}</Banner>
          ) : null}

          {!loading && !error && books.length === 0 ? (
            <p className="student-books-empty">{t('student.books.empty')}</p>
          ) : null}

          {!loading && !error && books.length > 0 ? (
            <div className="student-books-list">
              {books.map((book) => {
                const id = book.id || book._id;
                return (
                  <div key={id} className="student-books-item">
                    <div className="student-books-item-info">
                      <p className="student-books-item-title">{book.title}</p>
                      <p className="student-books-item-text">
                        {formatSize(book.fileSize, lang)}
                        {book.isPublic ? ` · ${t('student.books.public')}` : ''}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      onClick={() => handleOpen(book)}
                      disabled={openingId === id}
                    >
                      {openingId === id ? t('student.books.opening') : t('student.books.open')}
                    </Button>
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

export { StudentBooks };
export default StudentBooks;
