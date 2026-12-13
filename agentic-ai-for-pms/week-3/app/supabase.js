// Minimal Supabase (PostgREST) client. Uses only the anon/publishable key from config.js.
// Row Level Security does the protecting: anon may INSERT feedback, and INSERT/SELECT chat_messages.
(function () {
  'use strict';

  const BASE = ((window.APP_CONFIG || {}).SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const KEY = ((window.APP_CONFIG || {}).SUPABASE_ANON_KEY || '').trim();
  const TIMEOUT_MS = 15000;
  const MAX_CONVERSATION_ROWS = 200;
  const MAX_LIST_ROWS = 1000;

  async function request(path, { method = 'GET', body, prefer } = {}) {
    if (!BASE || !KEY) throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in app/config.js.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(BASE + '/rest/v1/' + path, {
        method,
        headers: {
          apikey: KEY,
          'Content-Type': 'application/json',
          ...(prefer ? { Prefer: prefer } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) throw new Error('Supabase request failed (HTTP ' + res.status + '): ' + text.slice(0, 200));
      return text ? JSON.parse(text) : null;
    } finally {
      clearTimeout(timer);
    }
  }

  // return=minimal: the feedback table has no SELECT policy, so we must not ask for the row back.
  const insert = (table, row) => request(table, { method: 'POST', body: row, prefer: 'return=minimal' });

  window.Supabase = {
    insertFeedback: (row) => insert('feedback', row),

    saveChat: (row) => insert('chat_messages', row),

    // Newest rows first, only the two columns needed; grouped by contract in the browser.
    async listContracts() {
      const rows = await request(
        'chat_messages?select=contract_name,created_at&order=created_at.desc&limit=' + MAX_LIST_ROWS
      );
      const byName = new Map();
      for (const r of rows) {
        const g = byName.get(r.contract_name);
        if (g) g.count += 1;
        else byName.set(r.contract_name, { name: r.contract_name, count: 1, lastAt: r.created_at });
      }
      return Array.from(byName.values()).sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
    },

    // Latest 200 rows for a contract, returned oldest first.
    async getConversation(contractName) {
      const rows = await request(
        'chat_messages?select=id,question,response,citation,reasoning,created_at' +
        '&contract_name=eq.' + encodeURIComponent(contractName) +
        '&order=created_at.desc&limit=' + MAX_CONVERSATION_ROWS
      );
      return rows.reverse();
    },
  };
})();
