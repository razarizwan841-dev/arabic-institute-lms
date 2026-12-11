import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { getSettings, updateSettings } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminSettings.css';

const AdminSettings = () => {
  const [paymentMethodsText, setPaymentMethodsText] = useState('');
  const [graceDays, setGraceDays] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getSettings();
      const data = response?.data || {};
      const methods = Array.isArray(data.paymentMethods) ? data.paymentMethods : [];
      setPaymentMethodsText(methods.map((m) => (typeof m === 'string' ? m : (m?.bankName || JSON.stringify(m)))).join('\n'));
      setGraceDays(typeof data.graceDays === 'number' ? data.graceDays : 0);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const paymentMethods = paymentMethodsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => ({ bankName: line }));
      await updateSettings({ paymentMethods, graceDays: Number(graceDays) });
      setSuccess('Settings saved.');
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-settings">
      <div className="admin-settings-container">
        <div className="glass-card admin-settings-card">
          <h1 className="admin-settings-title">Settings</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load settings. Please try again.'}</Banner>
          ) : null}

          {!loading && success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          {!loading ? (
            <form className="admin-settings-form" onSubmit={handleSave}>
              <div className="admin-settings-field">
                <label className="admin-settings-label" htmlFor="payment-methods">Payment methods (one per line)</label>
                <textarea
                  id="payment-methods"
                  className="admin-settings-input"
                  rows={4}
                  value={paymentMethodsText}
                  onChange={(event) => setPaymentMethodsText(event.target.value)}
                />
              </div>
              <div className="admin-settings-field">
                <label className="admin-settings-label" htmlFor="grace-days">Grace days</label>
                <input
                  id="grace-days"
                  className="admin-settings-input"
                  type="number"
                  min="0"
                  step="1"
                  value={graceDays}
                  onChange={(event) => setGraceDays(event.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" className="admin-settings-submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminSettings };
export default AdminSettings;