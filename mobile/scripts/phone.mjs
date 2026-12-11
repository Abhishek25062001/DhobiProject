// Starts the app for a physical phone running Expo Go on the same Wi-Fi.
//   npm run phone          -> the phone talks to the disposable test API on this computer (no real orders or charges)
//   npm run phone -- --live -> the phone talks to the live IndoDhobi API (real account, real orders)
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

const live = process.argv.includes('--live');
const address = Object.values(networkInterfaces()).flat().find(item => item && item.family === 'IPv4' && !item.internal)?.address;
if (!live && !address) {
  console.error('No Wi-Fi or network address found. Connect this computer to the same Wi-Fi as the phone and try again.');
  process.exit(1);
}
const env = { ...process.env };
if (live) {
  delete env.EXPO_PUBLIC_API_URL;
  delete env.EXPO_PUBLIC_MEDIA_URL;
  console.log('Using the LIVE IndoDhobi API: orders placed from the phone are real.');
} else {
  env.EXPO_PUBLIC_API_URL = `http://${address}:5101/api`;
  env.EXPO_PUBLIC_MEDIA_URL = `http://${address}:5174`;
  console.log(`Using the test API at http://${address}:5101 (start it first with "npm run mobile:test-backend" in the project folder).`);
}
console.log('Scan the QR code below with the iPhone Camera app; it opens in Expo Go.\n');
spawn('npx', ['expo', 'start', '--go', '--clear'], { stdio: 'inherit', env }).on('exit', code => process.exit(code ?? 0));
