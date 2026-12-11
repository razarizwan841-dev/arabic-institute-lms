import { useCallback, useState } from 'react';
import { api } from '../services/api';

const useApi = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const request = useCallback(async (endpoint, options) => {
    setLoading(true);
    setError(null);
    try {
      return await api(endpoint, options);
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, error, request };
};

export { useApi };
