/**
 * Makes a local certificate so the dev server can run over https on this computer and the Wi-Fi
 * (browsers only allow the camera, used for the check-in QR scanner, on https pages).
 *
 *   node scripts/dev-https-cert.mjs 192.168.1.6      (add any other hosts or IPs after it)
 *
 * Writes to certificates/ (git-ignored): a small local certificate authority (taxbros-dev-ca.crt,
 * which a phone can install to stop the browser warning) and the server certificate signed by it.
 * Needs openssl (it comes with Git for Windows). Keeps an existing CA so phones stay trusted.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'certificates');
mkdirSync(dir, { recursive: true });
const f = (name) => join(dir, name);
const openssl = (...args) => execFileSync('openssl', args, { stdio: 'inherit' });

const hosts = ['localhost', '127.0.0.1', ...process.argv.slice(2)];
const san = hosts.map((h) => (/^[\d.]+$/.test(h) ? `IP:${h}` : `DNS:${h}`)).join(',');

if (!existsSync(f('taxbros-dev-ca.crt'))) {
  openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '825', '-subj', '/CN=TAXBROS Dev CA',
    '-keyout', f('taxbros-dev-ca-key.pem'), '-out', f('taxbros-dev-ca.crt'),
    '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign,cRLSign');
}

writeFileSync(f('server.ext'), [
  'basicConstraints=CA:FALSE',
  'keyUsage=critical,digitalSignature,keyEncipherment',
  'extendedKeyUsage=serverAuth',
  `subjectAltName=${san}`,
].join('\n'));
openssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=TAXBROS dev server',
  '-keyout', f('dev-key.pem'), '-out', f('dev.csr'));
openssl('x509', '-req', '-in', f('dev.csr'), '-CA', f('taxbros-dev-ca.crt'), '-CAkey', f('taxbros-dev-ca-key.pem'),
  '-CAcreateserial', '-days', '825', '-sha256', '-extfile', f('server.ext'), '-out', f('dev-cert.pem'));

console.log(`\nCertificate for ${hosts.join(', ')} written to ${dir}`);
