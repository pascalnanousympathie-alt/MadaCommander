// The entire opaque value (including deadline) is hashed at enrollment.
// Ordinary device tokens are base64url, never dotted.
export const trialToken = (secret, now=Date.now()) => 'trial.'+(now+120000)+'.'+secret;
export const isTrial = value => value.startsWith('trial.');
export const activeTrial = (value, now=Date.now()) =>
  /^trial\.\d{13}\.[\w-]{43}$/.test(value) && Number(value.split('.')[1]) > now;
