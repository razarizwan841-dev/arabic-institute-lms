const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com','tempmail.com','10minutemail.com','guerrillamail.com','yopmail.com',
  'trashmail.com','fakeinbox.com','getnada.com','dispostable.com','maildrop.cc',
  'temp-mail.org','throwawaymail.com','sharklasers.com','grr.la','guerrillamailblock.com'
]);

function isDisposableEmail(email) {
  const domain = String(email || '').toLowerCase().trim().split('@')[1] || '';
  return DISPOSABLE_DOMAINS.has(domain);
}

export { isDisposableEmail };
