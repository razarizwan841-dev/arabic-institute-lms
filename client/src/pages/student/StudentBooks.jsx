import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listMyBooks, downloadBook } from '../../services/studentService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentBooks.css';

const formatSize = (bytes) => {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${value} B`;
};

const StudentBooks = () => {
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
        setNotice({ type: 'error', text: 'Download link nahi mil saka. Dobara try karein.' });
      }
    } catch (err) {
      if (err?.status === 429 || err?.code === 'SIGNED_URL_PAUSED') {
        setNotice({
          type: 'info',
          text: 'Ye book abhi available nahi hai. Thodi der baad dobara try karein.',
        });
      } else if (err?.code === 'FORBIDDEN') {
        setNotice({ type: 'error', text: 'Ye book aapki level ke liye nahi hai.' });
      } else if (err?.code === 'NOT_FOUND') {
        setNotice({ type: 'error', text: 'Ye book abhi available nahi hai.' });
      } else {
        setNotice({ type: 'error', text: err?.message || 'Download shuru nahi ho saka.' });
      }
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <section className="student-books">
      <div className="student-books-container">
        <div className="glass-card student-books-card">
          <h1 className="student-books-title">Books</h1>

          {notice ? <Banner type={notice.type}>{notice.text}</Banner> : null}

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your books. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && books.length === 0 ? (
            <p className="student-books-empty">Abhi koi book available nahi hai</p>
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
                        {formatSize(book.fileSize)}
                        {book.isPublic ? ' · Public' : ''}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      onClick={() => handleOpen(book)}
                      disabled={openingId === id}
                    >
                      {openingId === id ? 'Opening...' : 'Open'}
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
