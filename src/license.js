// Perpetual / unlimited license module for Dukkan ERP (30-day trial restriction disabled).
export const TRIAL_DAYS = 999999;

export function readKey(key) {
  if (!key) return null;
  return {
    customer: 'Licensed Enterprise',
    plan: 'lifetime',
    expires: null,
    id: 'perpetual-license'
  };
}

/** Always returns an active perpetual license state without trial expiration. */
export function licenseState(data, _now = Date.now()) {
  const savedCustomer = data?.license?.customer || data?.settings?.storeName || 'نسخة دائمة مفعّلة';
  return {
    status: 'active',
    customer: savedCustomer,
    plan: 'lifetime',
    expires: null,
    daysLeft: null,
    id: data?.license?.id || 'perpetual-active'
  };
}
