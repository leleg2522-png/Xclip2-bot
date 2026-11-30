import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

/** Separate purpose-derived keys; never fall back to an insecure default. */
export class NewtakeCrypto {
  private readonly key: Buffer;
  constructor(secret: string | undefined) {
    if (!secret || secret.length < 16) throw Error('NEWTAKE_ENCRYPTION_SECRET_REQUIRED');
    this.key = Buffer.from(hkdfSync('sha256', secret, 'newtake-account-pool', 'credentials-v1', 32));
  }
  encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from('newtake-pool-v1'));
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
  }
  decrypt(value: string): string {
    try {
      const parts = value.split('.');
      if (parts.length !== 4 || parts[0] !== 'v1') throw Error();
      const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(parts[1], 'base64url'));
      decipher.setAAD(Buffer.from('newtake-pool-v1'));
      decipher.setAuthTag(Buffer.from(parts[2], 'base64url'));
      return Buffer.concat([decipher.update(Buffer.from(parts[3], 'base64url')), decipher.final()]).toString('utf8');
    } catch { throw Error('NEWTAKE_CREDENTIAL_DECRYPT_FAILED'); }
  }
  fingerprint(refreshToken: string, webid: string): string {
    return createHmac('sha256', this.key).update(`${refreshToken}\0${webid}`).digest('hex');
  }
}
