// Admin Settings Controller (API_CONTRACT.md section 6)
const { Setting } = require('../../models');
const { DEFAULTS } = require('../../config/constants');

async function getSettings(req, res) {
  const [paymentMethodsDoc, graceDaysDoc] = await Promise.all([
    Setting.findOne({ key: 'paymentMethods' }).lean(),
    Setting.findOne({ key: 'graceDays' }).lean()
  ]);

  res.status(200).json({
    data: {
      paymentMethods: paymentMethodsDoc ? paymentMethodsDoc.value : [
        {
          bankName: 'Meezan Bank',
          accountTitle: 'Institute of Arabic Language',
          accountNumber: '01010101010101',
          iban: 'PK00MEZN0001010101010101'
        }
      ],
      graceDays: graceDaysDoc && typeof graceDaysDoc.value === 'number' ? graceDaysDoc.value : DEFAULTS.GRACE_DAYS
    }
  });
}

async function updateSettings(req, res) {
  const { paymentMethods, graceDays } = req.body;
  const updates = [];

  if (paymentMethods !== undefined) {
    updates.push(
      Setting.findOneAndUpdate(
        { key: 'paymentMethods' },
        { $set: { value: paymentMethods } },
        { upsert: true, new: true }
      )
    );
  }

  if (graceDays !== undefined) {
    updates.push(
      Setting.findOneAndUpdate(
        { key: 'graceDays' },
        { $set: { value: Number(graceDays) } },
        { upsert: true, new: true }
      )
    );
  }

  await Promise.all(updates);

  return getSettings(req, res);
}

module.exports = {
  getSettings,
  updateSettings
};
