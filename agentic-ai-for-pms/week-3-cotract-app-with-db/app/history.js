// Chat history panel: lists saved contracts, then shows one contract's Q&A.
// Reads only through window.Supabase (anon key, SELECT policy). Reuses ChatUI message components.
(function () {
  'use strict';

  const dialog = document.getElementById('history-dialog');
  const openBtn = document.getElementById('history-btn');
  const closeBtn = document.getElementById('hist-close');
  const backBtn = document.getElementById('hist-back');
  const body = document.getElementById('hist-body');
  const title = document.getElementById('hist-title');
  const sub = document.getElementById('hist-sub');
  let token = 0; // ignores responses from a view the user already left

  function node(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  const fmt = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

  function showSkeleton() {
    body.replaceChildren(...[0, 1, 2].map(() => node('div', 'skeleton')));
    body.firstChild.parentNode.setAttribute('aria-busy', 'true');
    body.style.display = 'flex';
    body.style.flexDirection = 'column';
    body.style.gap = '8px';
  }

  function setBody(...children) {
    body.removeAttribute('aria-busy');
    body.style.display = '';
    body.style.flexDirection = '';
    body.style.gap = '';
    body.replaceChildren(...children);
  }

  function showError(retry) {
    const box = node('div', 'hist-state');
    box.setAttribute('role', 'alert');
    box.append(node('strong', '', 'We couldn’t load your chat history'),
      node('p', '', 'Check your connection and try again.'));
    const btn = node('button', 'btn btn-secondary', 'Try again');
    btn.type = 'button';
    btn.addEventListener('click', retry);
    box.append(btn);
    setBody(box);
  }

  function header(view, name) {
    backBtn.hidden = view === 'list';
    title.textContent = view === 'list' ? 'Chat history' : name;
    sub.textContent = view === 'list' ? 'Saved conversations, grouped by contract.' : 'Saved conversation';
  }

  async function showList() {
    const my = ++token;
    header('list');
    showSkeleton();
    try {
      const contracts = await window.Supabase.listContracts();
      if (my !== token) return;
      if (!contracts.length) {
        const box = node('div', 'hist-state');
        box.append(node('strong', '', 'No chat history yet'),
          node('p', '', 'Questions you ask about a contract will show up here.'));
        setBody(box);
        return;
      }
      const list = node('ul', 'hist-list');
      contracts.forEach((c) => {
        const li = node('li');
        const btn = node('button', 'hist-item');
        btn.type = 'button';
        const name = node('span', 'hist-name', c.name);
        name.title = c.name;
        const meta = node('span', 'hist-meta');
        meta.append(node('div', '', c.count + (c.count === 1 ? ' question' : ' questions')),
          node('div', '', 'Last message ' + fmt(c.lastAt)));
        btn.append(name, meta);
        btn.addEventListener('click', () => showConversation(c.name));
        li.append(btn);
        list.append(li);
      });
      setBody(list);
    } catch (err) {
      if (my !== token) return;
      console.warn('Chat history list failed:', err);
      showError(showList);
    }
  }

  async function showConversation(name) {
    const my = ++token;
    header('conversation', name);
    showSkeleton();
    try {
      const rows = await window.Supabase.getConversation(name);
      if (my !== token) return;
      const thread = node('div', 'messages history-thread');
      if (!rows.length) thread.append(node('div', 'hist-state', 'No messages saved for this contract.'));
      rows.forEach((r) => {
        thread.append(window.ChatUI.buildMessage(r.question, 'user'),
          window.ChatUI.buildAnswer({ response: r.response, citation: r.citation || [], reasoning: r.reasoning || '' }));
      });
      setBody(thread);
    } catch (err) {
      if (my !== token) return;
      console.warn('Chat history conversation failed:', err);
      showError(() => showConversation(name));
    }
  }

  openBtn.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
    showList(); // refetch every open so newly saved messages appear
  });
  backBtn.addEventListener('click', showList);
  closeBtn.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { token += 1; openBtn.focus(); });
})();
