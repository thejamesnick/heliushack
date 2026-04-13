const RPC = 'https://api.mainnet-beta.solana.com';

const wallets = [
  ['DYw8jCTfwHNRJhhmFcbXvVDTqWMEVFBX6ZKUmG5CNSKH', 'candidate-1'],
  ['GThUX1Atko4tqhN2NaiTazWSeFWMuiUvfFnyJyUghFMJ',  'candidate-2'],
  ['9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',  'candidate-3'],
  ['vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',   'candidate-4'],
  ['ArAQfbzsdwTAMkgLuzAFkVpPwsnzK3dZFtm6itzj3Lbh',  'candidate-5'],
];

async function check(addr, label) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1,
      method: 'getSignaturesForAddress',
      params: [addr, { limit: 100 }]
    })
  });
  const j = await res.json();
  if (j.error) { console.log(label, 'ERROR:', j.error.message); return; }
  const count = j.result?.length ?? 0;
  console.log(label, addr.slice(0, 8) + '...', '→', count, count === 100 ? '(has MORE — busy/periodic)' : `(${count} total — sparse)`);
}

await Promise.all(wallets.map(([a, l]) => check(a, l)));
