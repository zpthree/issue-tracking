import {createHash} from 'node:crypto';
import manifest from '../../../extension/public/manifest.json';
// A public manifest key keeps the downloadable preview's ID stable on every computer.
export const bundledExtensionOrigin='chrome-extension://'+createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex').slice(0,32).replace(/[0-9a-f]/g,char=>String.fromCharCode(97+parseInt(char,16)));
