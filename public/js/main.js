document.addEventListener('DOMContentLoaded', () => {
  // Mobile nav toggle
  const navToggle = document.getElementById('navToggle');
  const mobileNav = document.getElementById('mobileNav');
  if (navToggle && mobileNav) {
    navToggle.addEventListener('click', () => {
      const isOpen = mobileNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });
    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Footer year
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Show "Business Name" field only for commercial inquiries
  const inquiryType = document.getElementById('inquiry_type');
  const businessNameField = document.getElementById('businessNameField');
  if (inquiryType && businessNameField) {
    inquiryType.addEventListener('change', () => {
      businessNameField.hidden = inquiryType.value !== 'commercial-account';
    });
  }

  // Quote/inquiry form submission
  const form = document.getElementById('quoteForm');
  const statusEl = document.getElementById('formStatus');
  const submitBtn = document.getElementById('quoteSubmit');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      statusEl.className = 'form-status';
      statusEl.textContent = '';

      const formData = new FormData(form);
      const payload = Object.fromEntries(formData.entries());

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';

      try {
        const res = await fetch('/api/inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (res.ok && data.ok) {
          statusEl.textContent = data.message || 'Thanks! We’ll be in touch shortly.';
          statusEl.classList.add('show', 'ok');
          form.reset();
          businessNameField.hidden = true;
        } else {
          statusEl.textContent = data.error || 'Something went wrong. Please call us instead.';
          statusEl.classList.add('show', 'err');
        }
      } catch (err) {
        statusEl.textContent = 'Network error. Please call or text (207) 616-3426.';
        statusEl.classList.add('show', 'err');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Request';
      }
    });
  }

  // Show "Business Name" field only for commercial bookings
  const bookServiceType = document.getElementById('book_service_type');
  const bookBusinessNameField = document.getElementById('bookBusinessNameField');
  if (bookServiceType && bookBusinessNameField) {
    bookServiceType.addEventListener('change', () => {
      bookBusinessNameField.hidden = bookServiceType.value !== 'commercial';
    });
  }

  // Book-a-drop-off form submission. If Clover is configured server-side,
  // the response includes a checkoutUrl to redirect the browser to for
  // payment; if not, the booking is saved as "reserve now, pay in person."
  const bookingForm = document.getElementById('bookingForm');
  const bookingStatusEl = document.getElementById('bookingStatus');
  const bookingSubmitBtn = document.getElementById('bookingSubmit');

  if (bookingForm) {
    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      bookingStatusEl.className = 'form-status';
      bookingStatusEl.textContent = '';

      const formData = new FormData(bookingForm);
      const payload = Object.fromEntries(formData.entries());

      bookingSubmitBtn.disabled = true;
      bookingSubmitBtn.textContent = 'Submitting...';

      try {
        const res = await fetch('/api/booking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (res.ok && data.ok) {
          if (data.paymentRequired && data.checkoutUrl) {
            window.location.href = data.checkoutUrl;
            return;
          }
          bookingStatusEl.textContent = data.message || "You're booked!";
          bookingStatusEl.classList.add('show', 'ok');
          bookingForm.reset();
          bookBusinessNameField.hidden = true;
        } else {
          bookingStatusEl.textContent = data.error || 'Something went wrong. Please call us instead.';
          bookingStatusEl.classList.add('show', 'err');
        }
      } catch (err) {
        bookingStatusEl.textContent = 'Network error. Please call or text (207) 616-3426.';
        bookingStatusEl.classList.add('show', 'err');
      } finally {
        bookingSubmitBtn.disabled = false;
        bookingSubmitBtn.textContent = 'Reserve Drop-Off';
      }
    });
  }

  // ---------- Chat widget: simple built-in FAQ, no external AI service ----------
  // Edit the text below any time — this is the whole "brain" of the widget.
  const FAQ = [
    {
      q: 'Hours & location',
      a: "We're open every day, 6:00 AM–9:00 PM, at 60 Bay Street, Winslow, ME 04901.",
    },
    {
      q: 'How much does it cost?',
      a: "Pricing depends on load size and service (self-service, wash-dry-fold, or dry cleaning). Call or text (207) 616-3426 and we'll give you a quick quote.",
    },
    {
      q: 'Pickup & delivery',
      a: 'We pick up and deliver for both homes and businesses, within 10 miles of Winslow. Call or text (207) 616-3426 to schedule, or use the "Schedule a Pickup" form on this page.',
    },
    {
      q: 'Commercial accounts',
      a: "We handle recurring linens, towels and uniforms for local salons, gyms, rental properties, restaurants and offices — a standing pickup schedule, one local point of contact. Use the \"Get Started\" form and pick \"Commercial / Business Account.\"",
    },
    {
      q: 'Dry cleaning',
      a: 'Yes — suits, dresses, shirts, blouses and coats, cleaned and pressed, often with same-day service available.',
    },
    {
      q: 'Self-service machines',
      a: 'Our self-service machines range from 20 to 80 lb capacity, OZONE-equipped, with a typical 23-minute wash cycle.',
    },
    {
      q: 'While I wait',
      a: "There's a TV, vending machine, fireplace seating, and an attendant on duty the whole time you're here.",
    },
  ];

  const chatToggle = document.getElementById('chatToggle');
  const chatPanel = document.getElementById('chatPanel');
  const chatClose = document.getElementById('chatClose');
  const chatBody = document.getElementById('chatBody');
  const chatQuestions = document.getElementById('chatQuestions');

  function renderQuestionList() {
    chatQuestions.innerHTML = '';
    FAQ.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chat-question-btn';
      btn.textContent = item.q;
      btn.addEventListener('click', () => showAnswer(item));
      chatQuestions.appendChild(btn);
    });
  }

  function showAnswer(item) {
    chatBody.innerHTML = '';

    const userBubble = document.createElement('div');
    userBubble.className = 'chat-bubble chat-user';
    userBubble.textContent = item.q;
    chatBody.appendChild(userBubble);

    const answerBubble = document.createElement('div');
    answerBubble.className = 'chat-bubble';
    answerBubble.textContent = item.a;
    chatBody.appendChild(answerBubble);

    const restart = document.createElement('button');
    restart.type = 'button';
    restart.className = 'chat-restart';
    restart.textContent = '← Ask something else';
    restart.addEventListener('click', resetChat);
    chatBody.appendChild(restart);
  }

  function resetChat() {
    chatBody.innerHTML = `
      <div class="chat-bubble">Hi! I can answer quick questions about hours, pricing, pickup &amp; delivery, and more. What do you need?</div>
      <div class="chat-questions" id="chatQuestions"></div>
    `;
    const freshQuestions = document.getElementById('chatQuestions');
    freshQuestions.innerHTML = '';
    FAQ.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chat-question-btn';
      btn.textContent = item.q;
      btn.addEventListener('click', () => showAnswer(item));
      freshQuestions.appendChild(btn);
    });
  }

  if (chatToggle && chatPanel && chatClose) {
    renderQuestionList();

    chatToggle.addEventListener('click', () => {
      const isHidden = chatPanel.hasAttribute('hidden');
      if (isHidden) {
        chatPanel.removeAttribute('hidden');
        chatToggle.setAttribute('aria-expanded', 'true');
      } else {
        chatPanel.setAttribute('hidden', '');
        chatToggle.setAttribute('aria-expanded', 'false');
      }
    });

    chatClose.addEventListener('click', () => {
      chatPanel.setAttribute('hidden', '');
      chatToggle.setAttribute('aria-expanded', 'false');
    });
  }
});
