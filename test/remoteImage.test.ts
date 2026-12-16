import { describe, expect, it } from 'vitest';

import { downloadRemoteImage } from '#server/domain/remote-image';
import {
  isAllowedRemoteUrl,
  isPublicAddress,
} from '#server/domain/remote-image/utils';

describe('remote image', () => {
  it('rejects internal addresses', () => {
    for (const address of [
      '127.0.0.1',
      '10.1.2.3',
      '172.20.0.1',
      '192.168.0.1',
      '169.254.169.254',
      '::1',
      'fd00::1',
      'fe80::1',
      '::ffff:127.0.0.1',
      '2002:7f00:1::',
      'localhost',
    ]) {
      expect(isPublicAddress(address), address).toBe(false);
    }

    expect(isPublicAddress('8.8.8.8')).toBe(true);
    expect(isPublicAddress('2606:4700:4700::1111')).toBe(true);
  });

  it('allows only plain web links', () => {
    for (const url of [
      'http://2130706433/a.png',
      'http://[::ffff:127.0.0.1]/a.png',
      'https://site.example:8443/a.png',
      'https://user:pass@site.example/a.png',
      'ftp://site.example/a.png',
    ]) {
      expect(isAllowedRemoteUrl(new URL(url)), url).toBe(false);
    }

    expect(isAllowedRemoteUrl(new URL('https://site.example/a.png'))).toBe(
      true,
    );
  });

  it('refuses a host name that resolves to the server itself', async () => {
    await expect(downloadRemoteImage('http://localhost/a.png')).rejects.toThrow(
      'Host address is not public',
    );
  });
});
