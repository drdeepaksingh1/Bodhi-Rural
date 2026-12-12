const pinPattern = /^[1-9][0-9]{5}$/;

export function deliveryCoverage(pin: string | undefined) {
  if (!pin || !pinPattern.test(pin.trim())) return 'invalid';
  const pins = (process.env.BODHIMART_DELIVERY_PIN_CODES ?? '').split(',').map((code) => code.trim())
    .filter((code) => pinPattern.test(code));
  if (!pins.length) return 'unavailable';
  return pins.includes(pin.trim()) ? 'covered' : 'unlisted';
}
