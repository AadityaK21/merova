// How an access code is read, shared by the function that checks codes and the script that makes them.
import { createHash } from 'node:crypto';
export const tidy = s => s.normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, ''); // spaces, dashes and lower case don't matter
export const fingerprint = code => createHash('sha256').update(tidy(code)).digest(); // what the server keeps in place of the code itself
