function linkClue(address) {
  // Read only the authority, before any path, query, or fragment.
  const authority = address.replace(/^(?:[a-z][a-z\d+.-]*:)?\/\//i, '').split(/[/?#\\]/, 1)[0];
  const host = authority.slice(authority.lastIndexOf('@') + 1)
    .replace(/:\d+$/, '').replace(/\.+$/, '').toLowerCase();
  if (!/^(?:[\p{L}\p{N}.-]+|\[[a-f\d:.]+\])$/u.test(host)) return '[link removed]';
  return '[link domain: ' + host.replaceAll('.', '[.]').replaceAll(':', '[:]') + ']';
}

// One pass keeps an email or a labeled secret inside a URL from splitting it.
const privateText = new RegExp([
  /(\b(?:password|passcode|pin|verification code|security code|OTP|account number))\s*[:=]\s*(\[(?:number|secret) removed\]|\S+)/.source,
  /(\b[a-z][a-z\d+.-]*:\/\/[^\s<>"']+)/.source,
  /(\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b)/.source,
  /(^|[\s([{<="'\u2018\u201c,;])((?:\/\/)?(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(?:xn--[a-z\d-]+|\p{L}{2,})(?![\p{L}\p{N}-])(?::\d+)?(?:[/?#\\][^\s<>"']*)?)/u.source,
].join('|'), 'giu');

function redact(value) {
  return value
    .replace(labeledSecret, redactLabeledSecret)
    .replace(privateText, (_, secretLabel, secretValue, url, email, prefix, bareLink) => {
      if (secretLabel) {
        if (secretValue.toLowerCase() === '[secret removed]') return secretLabel + ': [secret removed]';
        const numeric = /^\p{Nd}{4,}$/u.test(secretValue) || secretValue.toLowerCase() === '[number removed]';
        return secretLabel + (numeric ? ': [number removed]' : ': [removed]');
      }
      if (url) return linkClue(url);
      if (email) return '[email removed]';
      return prefix + linkClue(bareLink);
    })
    .replace(knownKey, '[secret removed]')
    .replace(tokenLikeText, redactPossibleToken)
    .replace(/\b(?:sk-|lkt_)[a-z\d_-]+/gi, '[secret removed]')
    .replace(/\+?\d(?:[(). -]*\d){6,}/g, '[number removed]')
    .replace(/\p{Nd}{4,}/gu, '[number removed]');
}

// A label helps distinguish a secret phrase from ordinary text. Stop at line breaks.
const labeledSecret = /((?:^|[\s(])(?:password|passphrase|recovery phrase|seed phrase|api[_ -]?key|access[_ -]?token|secret[_ -]?key)[ \t]*[:=][ \t]*)(?!\[(?:number |secret )?removed\])(\S[^\r\n]*)/gi;
const knownKey = /\b(?:sk-[a-z\d_-]{8,}|lkt_[a-z\d_-]{8,}|gh[pousr]_[a-z\d_]{16,}|github_pat_[a-z\d_]{16,})\b|\bbearer[ \t]+[a-z\d._~+/-]{16,}|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z]+ )*PRIVATE KEY-----|$)/gi;
const tokenLikeText = /\b[a-z\d_-]{20,}\b/gi;

function redactPossibleToken(value) {
  const digitCount = (value.match(/\d/g) || []).length;
  const hasMixedCase = /[a-z]/.test(value) && /[A-Z]/.test(value);
  const hasManyDigits = value.length >= 24 && digitCount >= 5 && /[a-z]/i.test(value);
  return (hasMixedCase && digitCount >= 2) || hasManyDigits ? '[secret removed]' : value;
}

function redactLabeledSecret(_, label, secret) {
  return label + (/^\p{Nd}{4,}$/u.test(secret.trim()) ? '[number removed]' : '[secret removed]');
}

function containsSecret(text) {
  return text.replace(labeledSecret, redactLabeledSecret)
    .replace(knownKey, '[secret removed]').replace(tokenLikeText, redactPossibleToken) !== text;
}

const verificationCode = /\b(?:(?:verification|verifiaction|security|sign[- ]in|one[- ]time)\s+code|otp|passcode|pin)\s*(?:(?:is\b|[:=])\s*)?["'\x60]?\d(?:[ -]?\d){3,9}\b/i;

function containsVerificationCode(text) {
  return verificationCode.test(text);
}

module.exports = { redact, containsVerificationCode, containsSecret };
