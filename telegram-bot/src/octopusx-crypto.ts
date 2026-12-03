import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

export class OctopusxCrypto {
  private key() {
    if (!this.secret || this.secret.length < 16) throw Error('SESSION_SECRET_REQUIRED');
    return Buffer.from(hkdfSync('sha256', this.secret, `${this.scope}-pool`, 'credentials-v1', 32));
  }
  constructor(private readonly secret: string | undefined, private readonly scope = 'octopusx') {}
  encrypt(value: string) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', this.key(), iv);
    cipher.setAAD(Buffer.from(`${this.scope}-v1`));
    const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return ['v1', iv.toString('base64url'), body.toString('base64url'),
      cipher.getAuthTag().toString('base64url')].join('.');
  }
  decrypt(value: string) {
    try {
      const [version, iv, body, tag, ...extra] = value.split('.');
      if (version !== 'v1' || extra.length || !iv || !tag) throw Error();
      const cipher = createDecipheriv('aes-256-gcm', this.key(), Buffer.from(iv, 'base64url'));
      cipher.setAAD(Buffer.from(`${this.scope}-v1`));
      cipher.setAuthTag(Buffer.from(tag, 'base64url'));
      return Buffer.concat([cipher.update(Buffer.from(body, 'base64url')), cipher.final()]).toString('utf8');
    } catch { throw Error('OCTOPUSX_DECRYPT_FAILED'); }
  }
  fingerprint(value: string) { return createHmac('sha256', this.key()).update(value).digest('hex'); }
}
