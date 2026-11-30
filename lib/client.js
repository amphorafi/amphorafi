'use client';

import { createPublicClient, http } from 'viem';
import { robinhood } from './chain';

// Every read in the browser goes through the app's own RPC proxy.
let client;
export function publicClient() {
  if (!client) {
    client = createPublicClient({
      chain: robinhood,
      transport: http('/api/rpc', { batch: { batchSize: 40, wait: 16 } }),
    });
  }
  return client;
}
