// Read only JSON-RPC proxy for the app. Keeps the provider key on the server and works on networks that
// block the public Robinhood Chain endpoint. Writes never pass through here: wallets send them directly.
const UPSTREAM = process.env.ROBINHOOD_RPC_URL || 'https://rpc.mainnet.chain.robinhood.com';

const ALLOWED = new Set([
  'eth_chainId',
  'eth_blockNumber',
  'eth_call',
  'eth_getBalance',
  'eth_getCode',
  'eth_getTransactionReceipt',
  'eth_getTransactionByHash',
  'eth_getBlockByNumber',
  'eth_estimateGas',
  'eth_gasPrice',
  'eth_maxPriorityFeePerGas',
  'eth_feeHistory',
  'eth_getTransactionCount',
]);

const MAX_BATCH = 50;

function bad(id, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code: -32601, message } };
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json(bad(null, 'Invalid request'), { status: 400 });
  }
  const calls = Array.isArray(body) ? body : [body];
  if (calls.length === 0 || calls.length > MAX_BATCH) return Response.json(bad(null, 'Batch too large'), { status: 400 });

  const blocked = calls.filter((c) => !ALLOWED.has(c?.method));
  if (blocked.length) {
    const errs = calls.map((c) => (ALLOWED.has(c?.method) ? null : bad(c?.id, 'Method not allowed')));
    if (!Array.isArray(body)) return Response.json(errs[0], { status: 403 });
    return Response.json(errs.filter(Boolean), { status: 403 });
  }

  try {
    const res = await fetch(UPSTREAM, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const text = await res.text();
    return new Response(text, { status: res.status, headers: { 'content-type': 'application/json' } });
  } catch {
    return Response.json(bad(calls[0]?.id, 'Network unavailable'), { status: 502 });
  }
}
