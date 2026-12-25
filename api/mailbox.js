// /api/mailbox. GET gives the public push key. POST takes the phone's list of messages.

import { connected, giveKey, real, take } from './_mailbox.js';

const answer = (work) => async (request) => {
  if (!connected()) return Response.json({ why: 'No Blob store is connected yet.' }, { status: 503 });
  try { return await work(request); } catch (e) {
    console.error('The mailbox failed:', e.name);      // never the message: it could hold an address
    return Response.json({ why: 'The mailbox is not working right now.' }, { status: 503 });
  }
};

export const GET = answer(() => giveKey(real()));
export const POST = answer((request) => take(request, real()));
