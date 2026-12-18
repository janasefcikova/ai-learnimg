// Feedback form. Inserts into the Supabase `feedback` table (public INSERT-only via RLS).
(function () {
  const dialog = document.getElementById('feedback-dialog');
  const openBtn = document.getElementById('feedback-btn');
  const form = document.getElementById('feedback-form');
  const successEl = document.getElementById('fb-success');
  const errorBanner = document.getElementById('fb-error');
  const starsEl = document.getElementById('fb-stars');
  const ratingText = document.getElementById('fb-rating-text');
  const comment = document.getElementById('fb-comment');
  const nameInput = document.getElementById('fb-name');
  const email = document.getElementById('fb-email');
  const submitBtn = document.getElementById('fb-submit');
  const submitLabel = document.getElementById('fb-submit-label');
  const spinner = submitBtn.querySelector('.spinner');
  const cancelBtn = document.getElementById('fb-cancel');
  const closeBtn = document.getElementById('fb-close');
  const doneBtn = document.getElementById('fb-done');
  const radios = Array.from(starsEl.querySelectorAll('input[type="radio"]'));
  const labels = Array.from(starsEl.querySelectorAll('.star'));
  const WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  let submitting = false;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const rating = () => { const r = radios.find((x) => x.checked); return r ? Number(r.value) : 0; };

  function paintStars(upTo) {
    labels.forEach((l, i) => l.classList.toggle('is-on', i < upTo));
    ratingText.textContent = upTo ? `${upTo}/5 · ${WORDS[upTo - 1]}` : '';
  }

  function setError(input, errEl, msg) {
    errEl.textContent = msg || '';
    errEl.hidden = !msg;
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  const ratingErr = document.getElementById('fb-rating-err');
  const commentErr = document.getElementById('fb-comment-err');
  const emailErr = document.getElementById('fb-email-err');

  function validate() {
    const errs = [];
    const r = rating();
    const okRating = Number.isInteger(r) && r >= 1 && r <= 5;
    setError(null, ratingErr, okRating ? '' : 'Please choose a rating from 1 to 5.');
    starsEl.classList.toggle('is-invalid', !okRating);
    document.getElementById('fb-rating-field').setAttribute('aria-describedby', okRating ? 'fb-rating-help' : 'fb-rating-help fb-rating-err');
    if (!okRating) errs.push(radios[0]);
    const c = comment.value.trim();
    setError(comment, commentErr, !c ? 'Please enter your feedback.' : c.length > 1000 ? 'Feedback must be 1000 characters or fewer.' : '');
    if (!c || c.length > 1000) errs.push(comment);
    const e = email.value.trim();
    const bad = e && (e.length > 254 || !EMAIL_RE.test(e));
    setError(email, emailErr, bad ? 'Enter a valid email address or leave it blank.' : '');
    if (bad) errs.push(email);
    return errs;
  }

  function setSubmitting(on) {
    submitting = on;
    submitBtn.setAttribute('aria-busy', String(on));
    submitBtn.setAttribute('aria-disabled', String(on)); // keep focus; guard in handler
    spinner.hidden = !on;
    submitLabel.textContent = on ? 'Submitting…' : 'Submit feedback';
    [comment, nameInput, email, cancelBtn, closeBtn].forEach((x) => { x.disabled = on; });
    radios.forEach((x) => { x.disabled = on; });
    starsEl.classList.toggle('is-disabled', on);
  }

  function reset() {
    form.reset();
    paintStars(0);
    starsEl.classList.remove('is-invalid');
    [ratingErr, commentErr, emailErr, errorBanner].forEach((x) => { x.hidden = true; x.textContent = ''; });
    [comment, email].forEach((x) => x.removeAttribute('aria-invalid'));
    setSubmitting(false);
    form.hidden = false;
    successEl.hidden = true;
    dialog.querySelector('.modal-header').hidden = false;
  }

  function open() {
    if (!dialog.open) dialog.showModal();
  }

  function close() {
    if (submitting) return;
    dialog.close();
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  cancelBtn.addEventListener('click', close);
  doneBtn.addEventListener('click', close);
  // Esc and backdrop click must not dismiss mid-submit.
  dialog.addEventListener('cancel', (e) => { if (submitting) e.preventDefault(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  dialog.addEventListener('close', () => { if (!successEl.hidden || !submitting) reset(); openBtn.focus(); });

  labels.forEach((l, i) => l.addEventListener('mouseenter', () => paintStars(i + 1)));
  starsEl.addEventListener('mouseleave', () => paintStars(rating()));
  radios.forEach((r) => r.addEventListener('change', () => {
    paintStars(rating());
    starsEl.classList.remove('is-invalid');
    setError(null, ratingErr, '');
  }));
  comment.addEventListener('input', () => { if (comment.value.trim()) setError(comment, commentErr, ''); });
  email.addEventListener('input', () => { if (emailErr.textContent) validate(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting) return; // prevent duplicate submissions
    errorBanner.hidden = true;
    const errs = validate();
    if (errs.length) { errs[0].focus(); return; }
    const payload = {
      rating: rating(),
      feedback: comment.value.trim(),
      name: nameInput.value.trim() || null,
      email: email.value.trim() || null,
    };
    setSubmitting(true);
    try {
      await window.Supabase.insertFeedback(payload);
      setSubmitting(false);
      form.hidden = true;
      dialog.querySelector('.modal-header').hidden = true;
      successEl.hidden = false;
      doneBtn.focus();
    } catch (err) {
      setSubmitting(false);
      errorBanner.textContent = 'We could not send your feedback. Your answers are kept, so please try again.';
      errorBanner.hidden = false;
      submitBtn.focus();
    }
  });
})();
