import { BlockList, isIP } from 'node:net';

import {
  PRIVATE_IPV4_SUBNETS,
  PRIVATE_IPV6_SUBNETS,
  PUBLIC_IPV6_SUBNET,
} from '../model';

const privateAddresses = new BlockList();
const publicIpv6Addresses = new BlockList();

for (const [network, prefix] of PRIVATE_IPV4_SUBNETS) {
  privateAddresses.addSubnet(network, prefix, 'ipv4');
}

for (const [network, prefix] of PRIVATE_IPV6_SUBNETS) {
  privateAddresses.addSubnet(network, prefix, 'ipv6');
}

publicIpv6Addresses.addSubnet(...PUBLIC_IPV6_SUBNET, 'ipv6');

/**
 * Публичный ли это IP-адрес. Адреса внутренней сети, самого сервера и
 * служебные диапазоны публичными не считаются.
 * @param address - IP-адрес
 */
export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !privateAddresses.check(address, 'ipv4');
    case 6:
      return (
        publicIpv6Addresses.check(address, 'ipv6')
        && !privateAddresses.check(address, 'ipv6')
      );
    default:
      return false;
  }
}

/**
 * Можно ли серверу идти по ссылке: только http(s) на обычном порту, без
 * логина, и не на внутренний IP-адрес. Адреса за именем хоста проверяются
 * отдельно, при соединении.
 * @param url - разобранная ссылка
 */
export function isAllowedRemoteUrl(url: URL): boolean {
  const isWeb = url.protocol === 'http:' || url.protocol === 'https:';

  if (!isWeb || url.port || url.username || url.password) {
    return false;
  }

  // IPv6 в ссылке стоит в квадратных скобках
  const host = url.hostname.replace(/^\[|\]$/g, '');

  return !isIP(host) || isPublicAddress(host);
}
