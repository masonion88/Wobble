// Runs every 15 minutes (vercel.json) and sends what is due. The trigger in vercel.json makes it private: it has no address.

import { handleSchedule } from '@vercel/schedules';
import { connected, real, ring } from './_mailbox.js';

export const POST = handleSchedule(async ({ scheduledAt }) => {
  if (!connected()) return console.log('No Blob store is connected yet.');
  try { console.log('Sent:', await ring(scheduledAt.getTime(), real())); } catch (e) { console.error('The ring failed:', e.name); }
});
