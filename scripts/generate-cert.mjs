// Creates a self-signed dev certificate for https://localhost:4200 in ./certs,
// so the browser exception you accept survives dev-server restarts.
// Runs automatically before `npm start`; does nothing if the files exist.
import fs from 'node:fs';
import path from 'node:path';
import selfsigned from 'selfsigned';

const dir = path.resolve('certs');
const key = path.join(dir, 'key.pem');
const cert = path.join(dir, 'cert.pem');

if (fs.existsSync(key) && fs.existsSync(cert)) process.exit(0);

const pems = selfsigned.generate([{ name: 'commonName', value: 'localhost' }], {
  days: 365,
  keySize: 2048,
  algorithm: 'sha256',
  extensions: [
    { name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }] },
  ],
});
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(key, pems.private);
fs.writeFileSync(cert, pems.cert);
console.log(`Generated dev certificate in ${dir}`);
