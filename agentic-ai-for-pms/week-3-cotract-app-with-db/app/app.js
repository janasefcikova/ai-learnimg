(function () {
  'use strict';

  const CONFIG = window.APP_CONFIG || {};
  const INGESTION_WEBHOOK_URL = CONFIG.INGESTION_WEBHOOK_URL?.trim();
  const CHAT_WEBHOOK_URL = CONFIG.CHAT_WEBHOOK_URL?.trim();
  const REQUEST_TIMEOUT_MS = 120000;

  // ---- Elements ----
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const pdfViewer = document.getElementById('pdf-viewer');
  const fileChip = document.getElementById('file-chip');
  const fileNameEl = document.getElementById('file-name');
  const fileSizeEl = document.getElementById('file-size');
  const replaceBtn = document.getElementById('replace-btn');
  const toolbarStatus = document.getElementById('toolbar-status');
  const openTabLink = document.getElementById('open-tab');
  const uploadError = document.getElementById('upload-error');

  const messagesEl = document.getElementById('messages');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');

  let currentPdfUrl = null;
  let fileSelection = 0;
  let activeRequest = null;
  let currentContractName = null;

  // ---- Helpers ----
  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function showError(msg) {
    uploadError.textContent = msg;
    uploadError.hidden = false;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ---- PDF upload & preview ----
  async function loadPdf(file) {
    // The workflow clears a shared store on upload. Keep indexing requests sequential.
    if (replaceBtn.disabled) return;
    const selection = ++fileSelection;
    let header;
    try {
      header = await file.slice(0, 8).text();
    } catch {
      if (selection === fileSelection) {
        showError('Couldn’t read that file. Please choose it again.');
      }
      return;
    }

    if (selection !== fileSelection) return;
    if (!/^%PDF-[12]\.\d$/.test(header)) {
      showError('That file isn’t a PDF. Please choose a .pdf file.');
      return;
    }

    // Give the preview URL an explicit PDF type regardless of the file's reported MIME type.
    const pdf = new File([file], file.name, { type: 'application/pdf', lastModified: file.lastModified });
    const pdfUrl = URL.createObjectURL(pdf);

    if (currentPdfUrl) {
      activeRequest?.abort();
      activeRequest = null;
      messagesEl.replaceChildren();
      URL.revokeObjectURL(currentPdfUrl);
    }
    uploadError.hidden = true;
    currentPdfUrl = pdfUrl;
    currentContractName = contractNameFromFile(file.name);

    // The browser's built-in PDF viewer renders the contract and scrolls inside the left panel.
    pdfViewer.src = currentPdfUrl;
    pdfViewer.hidden = false;
    dropZone.hidden = true;

    fileNameEl.textContent = file.name;
    fileNameEl.title = file.name;
    fileSizeEl.textContent = '· ' + formatSize(file.size);
    fileChip.hidden = false;
    replaceBtn.hidden = false;

    openTabLink.href = currentPdfUrl;
    openTabLink.hidden = false;

    toolbarStatus.textContent = 'Indexing contract…';
    replaceBtn.disabled = true;
    chatInput.disabled = true;
    updateSendState();

    try {
      if (!INGESTION_WEBHOOK_URL) {
        throw new Error('Set INGESTION_WEBHOOK_URL in app/config.js and reload this page.');
      }
      const body = new FormData();
      body.append('data', pdf, pdf.name);
      await postWebhook(INGESTION_WEBHOOK_URL, body, new AbortController());
      toolbarStatus.textContent = file.name;
      chatInput.disabled = false;
      const loaded = addMessage('Loaded “' + file.name + '”. What would you like to review in this contract?', 'assistant');
      restoreHistory(currentContractName, selection, loaded);
    } catch (err) {
      toolbarStatus.textContent = 'Indexing failed';
      showError(describeError(err) + ' Use “Replace PDF” to upload again.');
    } finally {
      replaceBtn.disabled = false;
      updateSendState();
    }
  }

  function openPicker() {
    fileInput.value = '';
    fileInput.click();
  }

  dropZone.addEventListener('click', openPicker);
  replaceBtn.addEventListener('click', openPicker);

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) loadPdf(fileInput.files[0]);
  });

  ['dragenter', 'dragover'].forEach((type) => {
    dropZone.addEventListener(type, (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach((type) => {
    dropZone.addEventListener(type, (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    });
  });
  dropZone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file) loadPdf(file);
  });

  // Stop the browser from opening a file dropped anywhere else on the page.
  ['dragover', 'drop'].forEach((type) => {
    window.addEventListener(type, (e) => e.preventDefault());
  });

  // ---- Chat rendering ----
  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function buildMessage(text, role) {
    return el('div', 'message ' + role, text);
  }

  function addMessage(text, role) {
    const node = buildMessage(text, role);
    messagesEl.appendChild(node);
    scrollToBottom();
    return node;
  }

  function showTyping() {
    const node = el('div', 'message assistant typing');
    node.setAttribute('aria-label', 'Assistant is typing');
    node.append(el('span'), el('span'), el('span'));
    messagesEl.appendChild(node);
    scrollToBottom();
    return node;
  }

  // Renders { response, citation[], reasoning } as one assistant reply.
  // All text goes in through textContent, so nothing in the reply is run as HTML.
  function buildAnswer(answer) {
    const node = el('div', 'message assistant answer');
    node.appendChild(el('p', 'answer-text', answer.response));

    if (answer.citation.length) {
      const block = el('div', 'answer-section');
      block.appendChild(el('div', 'answer-label', answer.citation.length === 1 ? 'Citation' : 'Citations'));
      const list = el('ol', 'citation-list');
      answer.citation.forEach((c) => {
        const item = el('li');
        item.appendChild(el('blockquote', 'citation', c));
        list.appendChild(item);
      });
      block.appendChild(list);
      node.appendChild(block);
    }

    if (answer.reasoning) {
      const block = el('div', 'answer-section');
      block.appendChild(el('div', 'answer-label', 'Reasoning'));
      block.appendChild(el('p', 'reasoning', answer.reasoning));
      node.appendChild(block);
    }

    return node;
  }

  function addAnswer(answer) {
    const node = buildAnswer(answer);
    messagesEl.appendChild(node);
    scrollToBottom();
    return node;
  }

  // Lets the history panel render saved turns with the exact same components as a live chat.
  window.ChatUI = { buildMessage, buildAnswer };

  // ---- Saved chats (Supabase) ----
  function contractNameFromFile(fileName) {
    const name = String(fileName || '').replace(/\.[^./\\]+$/, '').trim();
    return name || 'Untitled contract';
  }

  // Fire-and-forget: never awaited by the chat, and failures are only logged.
  function saveChat(question, answer, answerNode) {
    try {
      window.Supabase.saveChat({
        contract_name: currentContractName || 'Untitled contract',
        question,
        response: answer.response,
        citation: answer.citation.length ? answer.citation : null,
        reasoning: answer.reasoning || null,
      }).catch((err) => { console.warn('Could not save chat message:', err); markUnsaved(answerNode); });
    } catch (err) {
      console.warn('Could not save chat message:', err);
      markUnsaved(answerNode);
    }
  }

  // Tells the user this turn will not appear in saved history, without interrupting the chat.
  function markUnsaved(answerNode) {
    if (!answerNode || !answerNode.isConnected) return;
    answerNode.appendChild(el('p', 'answer-unsaved', 'Not saved to chat history.'));
  }

  // Puts earlier saved turns for this contract above the "Loaded" message. Silent on failure.
  async function restoreHistory(name, selection, beforeNode) {
    try {
      const rows = await window.Supabase.getConversation(name);
      if (!rows.length || selection !== fileSelection || !beforeNode.isConnected) return;
      const frag = document.createDocumentFragment();
      frag.appendChild(el('div', 'history-divider', 'Previous conversation'));
      rows.forEach((r) => {
        frag.appendChild(buildMessage(r.question, 'user'));
        frag.appendChild(buildAnswer({ response: r.response, citation: r.citation || [], reasoning: r.reasoning || '' }));
      });
      frag.appendChild(el('div', 'history-divider', 'This session'));
      messagesEl.insertBefore(frag, beforeNode);
      scrollToBottom();
    } catch (err) {
      console.warn('Could not load chat history:', err);
    }
  }

  function addError(text) {
    addMessage(text, 'assistant error');
  }

  // ---- Webhook ----
  // Parses text that should be JSON. Also accepts JSON wrapped in ``` code fences or with
  // stray text around it, which LLM steps in n8n sometimes produce.
  function parseJsonLoose(text) {
    const trimmed = String(text).trim();
    try {
      return JSON.parse(trimmed);
    } catch (_) { /* try the fallbacks below */ }

    const unfenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    try {
      return JSON.parse(unfenced);
    } catch (_) { /* try the fallback below */ }

    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(unfenced.slice(start, end + 1));
    throw new SyntaxError('No JSON object found');
  }

  // Accepts the documented { response, citation, reasoning } object. Also unwraps the shapes
  // n8n commonly adds around it: a one-item array, a JSON string, or an AI Agent's "output" field.
  function normalizeAnswer(data) {
    for (let i = 0; i < 4; i++) {
      if (typeof data === 'string') data = parseJsonLoose(data);
      else if (Array.isArray(data)) data = data[0];
      else if (data && typeof data === 'object' && typeof data.response !== 'string' &&
               (data.output !== undefined || data.json !== undefined)) {
        data = data.output !== undefined ? data.output : data.json;
      } else break;
    }
    const response = typeof data?.response === 'string' ? data.response.trim() : '';
    if (!response) {
      throw new Error('The reply was missing a non-empty "response" field.');
    }
    const citation = Array.isArray(data.citation)
      ? data.citation.filter((c) => typeof c === 'string' && c.trim() !== '')
      : [];
    const reasoning = typeof data.reasoning === 'string' ? data.reasoning.trim() : '';
    return { response, citation, reasoning };
  }

  async function postWebhook(url, body, controller) {
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(url, { method: 'POST', body, signal: controller.signal });
      const text = await res.text();
      if (!res.ok) {
        // n8n puts the reason in a JSON "message" field; show it when there is one.
        let detail = '';
        try {
          const body = JSON.parse(text);
          if (body && typeof body.message === 'string') detail = ' ' + body.message;
        } catch (_) { /* not JSON: no detail */ }
        const err = new Error('The contract review service returned an error (HTTP ' + res.status + ').' + detail);
        err.status = res.status;
        throw err;
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async function askWebhook(message, controller) {
    const body = new FormData();
    body.append('message', message);
    const text = await postWebhook(CHAT_WEBHOOK_URL, body, controller);
    if (text.trim() === '') {
      throw new Error('The contract review service sent back an empty reply. In n8n, check that the workflow ends with a “Respond to Webhook” step that returns the JSON answer.');
    }
    try {
      return normalizeAnswer(text);
    } catch (parseErr) {
      console.error('Unexpected webhook reply:', text);
      const preview = text.length > 300 ? text.slice(0, 300) + '…' : text;
      throw new Error('The contract review service’s reply wasn’t in the expected format (' + parseErr.message + '). It sent:\n' + preview);
    }
  }

  function describeError(err) {
    if (err.name === 'AbortError') return 'The contract review service took too long to answer. Please try again.';
    if (err.status === 404) {
      return 'The contract review service isn’t listening right now (HTTP 404). If you’re using the n8n test URL, click “Listen for test event” in n8n and try again.';
    }
    if (err instanceof TypeError) {
      // fetch() throws TypeError for network failures and CORS blocks.
      return 'Couldn’t reach the contract review service. Check your connection, or that the webhook allows requests from this page (CORS).';
    }
    return err.message || 'Something went wrong. Please try again.';
  }

  // ---- Chat input ----
  function updateSendState() {
    sendBtn.disabled = chatInput.disabled || activeRequest !== null || chatInput.value.trim() === '';
  }

  function autoResize() {
    chatInput.style.height = 'auto';
    chatInput.style.height = chatInput.scrollHeight + 'px';
  }

  async function ask(text) {
    const question = text.trim();
    if (!question || activeRequest || chatInput.disabled) return;

    if (!CHAT_WEBHOOK_URL) {
      addError('Set CHAT_WEBHOOK_URL in app/config.js to your n8n webhook URL and reload this page.');
      return;
    }

    addMessage(question, 'user');
    chatInput.value = '';
    autoResize();

    const request = new AbortController();
    activeRequest = request;
    updateSendState();
    const typing = showTyping();

    try {
      const answer = await askWebhook(question, request);
      if (activeRequest === request) {
        const answerNode = addAnswer(answer);
        saveChat(question, answer, answerNode);
      }
    } catch (err) {
      if (activeRequest !== request) return;
      console.error('Webhook request failed:', err);
      addError(describeError(err));
    } finally {
      typing.remove();
      if (activeRequest === request) {
        activeRequest = null;
        updateSendState();
      }
    }
  }

  chatInput.addEventListener('input', () => {
    updateSendState();
    autoResize();
  });

  // Enter sends; Shift+Enter adds a new line.
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      ask(chatInput.value);
    }
  });

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    ask(chatInput.value);
  });
})();
