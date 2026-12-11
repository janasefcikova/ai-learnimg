(function () {
  'use strict';

  const WEBHOOK_URL = window.DOCUMENT_ASSISTANT_WEBHOOK_URL?.trim();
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

  let currentFile = null;
  let currentPdfUrl = null;
  let fileSelection = 0;
  let activeRequest = null;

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

    if (currentFile) {
      activeRequest?.abort();
      activeRequest = null;
      messagesEl.replaceChildren();
    }
    uploadError.hidden = true;
    currentFile = pdf;
    if (currentPdfUrl) URL.revokeObjectURL(currentPdfUrl);
    currentPdfUrl = pdfUrl;

    // The browser's built-in PDF viewer renders the document and scrolls inside the left panel.
    pdfViewer.src = currentPdfUrl;
    pdfViewer.hidden = false;
    dropZone.hidden = true;

    fileNameEl.textContent = file.name;
    fileNameEl.title = file.name;
    fileSizeEl.textContent = '· ' + formatSize(file.size);
    fileChip.hidden = false;
    replaceBtn.hidden = false;

    toolbarStatus.textContent = file.name;
    openTabLink.href = currentPdfUrl;
    openTabLink.hidden = false;

    addMessage('Loaded “' + file.name + '”. Ask me anything about it.', 'assistant');
    updateSendState();
  }

  function openPicker() {
    fileInput.value = '';
    fileInput.click();
  }

  dropZone.addEventListener('click', openPicker);
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPicker();
    }
  });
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

  function addMessage(text, role) {
    const node = el('div', 'message ' + role, text);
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
  function addAnswer(answer) {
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

    messagesEl.appendChild(node);
    scrollToBottom();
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

  async function askWebhook(file, message, controller) {
    const body = new FormData();
    body.append('file', file, file.name);
    body.append('message', message);

    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(WEBHOOK_URL, { method: 'POST', body, signal: controller.signal });
      const text = await res.text();
      if (!res.ok) {
        // n8n puts the reason in a JSON "message" field; show it when there is one.
        let detail = '';
        try {
          const body = JSON.parse(text);
          if (body && typeof body.message === 'string') detail = ' ' + body.message;
        } catch (_) { /* not JSON: no detail */ }
        const err = new Error('The document service returned an error (HTTP ' + res.status + ').' + detail);
        err.status = res.status;
        throw err;
      }
      if (text.trim() === '') {
        throw new Error('The document service sent back an empty reply. In n8n, check that the workflow ends with a “Respond to Webhook” step that returns the JSON answer.');
      }
      try {
        return normalizeAnswer(text);
      } catch (parseErr) {
        console.error('Unexpected webhook reply:', text);
        const preview = text.length > 300 ? text.slice(0, 300) + '…' : text;
        throw new Error('The document service’s reply wasn’t in the expected format (' + parseErr.message + '). It sent:\n' + preview);
      }
    } finally {
      clearTimeout(timer);
    }
  }

  function describeError(err) {
    if (err.name === 'AbortError') return 'The document service took too long to answer. Please try again.';
    if (err.status === 404) {
      return 'The document service isn’t listening right now (HTTP 404). If you’re using the n8n test URL, click “Listen for test event” in n8n and try again.';
    }
    if (err instanceof TypeError) {
      // fetch() throws TypeError for network failures and CORS blocks.
      return 'Couldn’t reach the document service. Check your connection, or that the webhook allows requests from this page (CORS).';
    }
    return err.message || 'Something went wrong. Please try again.';
  }

  // ---- Chat input ----
  function updateSendState() {
    sendBtn.disabled = activeRequest !== null || chatInput.value.trim() === '';
  }

  function autoResize() {
    chatInput.style.height = 'auto';
    chatInput.style.height = chatInput.scrollHeight + 'px';
  }

  async function ask(text) {
    const question = text.trim();
    if (!question || activeRequest) return;

    if (!WEBHOOK_URL) {
      addError('Set your n8n webhook URL in app/config.js and reload this page. See the README for setup.');
      return;
    }

    if (!currentFile) {
      addError('Please upload a document PDF first, then ask your question.');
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
      const answer = await askWebhook(currentFile, question, request);
      if (activeRequest === request) addAnswer(answer);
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
