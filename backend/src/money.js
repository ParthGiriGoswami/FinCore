export function toMinorUnits(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\\d*)(\\.\\d{1,2})?$/.test(value)) {
    throw new Error('Amount must be a positive decimal string with at most 2 fractional digits');
  }
  const [whole, fraction = ''] = value.split('.');
  const minor = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  if (minor <= 0n || minor > 9000000000000000n) throw new Error('Amount is outside supported range');
  return minor.toString();
}

