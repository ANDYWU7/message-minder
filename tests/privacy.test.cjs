const { test } = require('node:test');
const assert = require('node:assert/strict');
const { redact, containsVerificationCode } = require('../privacy.cjs');

test('removes common secrets and contact details before submission', () => {
  const result = redact('Email me at student@example.com, call 555-123-4567. password: private-demo OTP: 123456 sk-fakecredential123');
  for (const secret of ['student@example.com', '555-123-4567', 'private-demo', '123456', 'sk-fakecredential123']) {
    assert.ok(!result.includes(secret));
  }
});

test('keeps link domain clues without credentials, paths, or query values', () => {
  const result = redact('Visit https://user:private-demo@bank-alert.example/reset?token=private-demo');
  assert.equal(result, 'Visit [link domain: bank-alert[.]example]');
});

test('rechecking a reviewed preview preserves its warning clues', () => {
  const preview = redact('Act in 10 minutes at https://bank-alert.example/reset');
  assert.equal(redact(preview), preview);
  assert.ok(preview.includes('10 minutes'));
});

test('removes private values from a link pasted without https', () => {
  const link = 'bank-alert.example/verify?email=student@example.com&token=fictional-demo#private';
  assert.equal(redact(link), '[link domain: bank-alert[.]example]');
  assert.equal(redact('Go to ' + link), 'Go to [link domain: bank-alert[.]example]');
  assert.equal(redact('bank-alert.example'), '[link domain: bank-alert[.]example]');
  assert.equal(redact('//bank-alert.example/verify?password=private'), '[link domain: bank-alert[.]example]');
  assert.equal(redact('Password: private.example'), 'Password: [secret removed]');
});

test('reads the host before the path even when the rest has an at sign', () => {
  const link = 'HTTPS://bank-alert.example/reset?email=student@example.com';
  assert.equal(redact(link), '[link domain: bank-alert[.]example]');
  assert.equal(redact('Contact student@www.example.com'), 'Contact [email removed]');
});

test('recognizes verification codes in AI output including the reported typo', () => {
  assert.ok(containsVerificationCode('Your verifiaction code: 123456'));
  assert.ok(containsVerificationCode('Your verification code is 123-456'));
  assert.equal(containsVerificationCode('Someone asked for my verification code. Is that safe?'), false);
  assert.equal(containsVerificationCode('Your verification code: [removed]'), false);
});

test('replaces four or more digits and allows checking the cleaned text', () => {
  assert.equal(redact('Try 123 or 1234 or 987654321.'), 'Try 123 or [number removed] or [number removed].');
  assert.equal(redact('Your verifiaction code: 123456'), 'Your verifiaction code: [number removed]');
  const preview = redact('Your verification code: 1234');
  assert.equal(preview, 'Your verification code: [number removed]');
  assert.equal(redact(preview), preview);
});

test('hides labeled phrases and recognizable keys while keeping ordinary text', () => {
  const plain = 'The message is quite long, and I am asking if it looks suspicious.';
  const preview = redact(plain + '\nRecovery phrase: fictional example words\nAPI key: demo-abcdef');
  assert.equal(preview, plain + '\nRecovery phrase: [secret removed]\nAPI key: [secret removed]');
  assert.equal(redact(preview), preview);
  assert.equal(redact('Do not share ghp_fictional1234567890'), 'Do not share [secret removed]');
  assert.equal(redact('See https://example.invalid/?key=sk-fictional12345'), 'See [link domain: example[.]invalid]');
});

test('hides long key-like strings without a label', () => {
  const preview = redact('I received w3fdvfb3feF-3DF3fdEf3df by text.');
  assert.equal(preview, 'I received [secret removed] by text.');
  assert.equal(redact(preview), preview);
  assert.equal(redact('Extraordinary explanations and short Abc123 stay readable.'), 'Extraordinary explanations and short Abc123 stay readable.');
});
