(function () {
  var form = document.querySelector('[data-service-form]');
  if (!form) return;

  var statusEl = form.querySelector('#form-status');
  var fallbackEl = form.querySelector('#form-fallback');
  var submitBtn = form.querySelector('[type="submit"]');
  var defaultLabel = submitBtn ? submitBtn.textContent : 'Send enquiry';
  var sending = false;

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function setStatus(kind, text) {
    if (!statusEl) return;
    statusEl.className = 'form__status' + (kind ? ' is-' + kind : '');
    statusEl.textContent = text || '';
  }

  function hideFallback() {
    if (!fallbackEl) return;
    fallbackEl.hidden = true;
    fallbackEl.textContent = '';
  }

  function addLink(href, label, className, external) {
    var link = document.createElement('a');
    link.className = className;
    link.href = href;
    link.textContent = label;
    if (external) {
      link.target = '_blank';
      link.rel = 'noopener';
    }
    fallbackEl.appendChild(link);
    return link;
  }

  function showError(waUrl, mailUrl) {
    if (statusEl) {
      statusEl.className = 'form__status is-err';
      statusEl.textContent = '';
      statusEl.appendChild(document.createTextNode('We couldn\u2019t send your enquiry. Call Finn on '));
      var tel = document.createElement('a');
      tel.href = 'tel:+447495333990';
      tel.textContent = '07495 333990';
      statusEl.appendChild(tel);
      statusEl.appendChild(document.createTextNode(', '));
      var wa = document.createElement('a');
      wa.href = waUrl;
      wa.target = '_blank';
      wa.rel = 'noopener';
      wa.textContent = 'send it on WhatsApp';
      statusEl.appendChild(wa);
      statusEl.appendChild(document.createTextNode(', or '));
      var mail = document.createElement('a');
      mail.href = mailUrl;
      mail.textContent = 'email Finn';
      statusEl.appendChild(mail);
      statusEl.appendChild(document.createTextNode('.'));
    }
    if (!fallbackEl) return;
    fallbackEl.hidden = false;
    fallbackEl.textContent = '';
    addLink('tel:+447495333990', 'Call 07495 333990', 'btn btn--red btn--block', false);
    addLink(waUrl, 'Send on WhatsApp', 'btn btn--line-white btn--block', true);
    addLink(mailUrl, 'Email Finn', 'btn btn--line-white btn--block', false);
    if (typeof fallbackEl.scrollIntoView === 'function') {
      try { fallbackEl.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    }
  }

  function showSent(waUrl) {
    setStatus('ok', 'Enquiry sent — Finn will be in touch.');
    if (!fallbackEl) return;
    fallbackEl.hidden = false;
    fallbackEl.textContent = '';
    var note = document.createElement('p');
    note.className = 'service-form__note';
    note.textContent = 'Optional. Your enquiry is already with Finn. Send the same summary on WhatsApp if you would like to.';
    fallbackEl.appendChild(note);
    addLink(waUrl, 'Also send on WhatsApp', 'btn btn--line-white btn--block', true);
    if (statusEl && typeof statusEl.scrollIntoView === 'function') {
      try { statusEl.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    }
  }

  function setBusy(busy) {
    sending = busy;
    if (!submitBtn) return;
    submitBtn.disabled = busy;
    submitBtn.textContent = busy ? 'Sending enquiry…' : defaultLabel;
    if (busy) submitBtn.setAttribute('aria-busy', 'true');
    else submitBtn.removeAttribute('aria-busy');
    if (busy) form.setAttribute('aria-busy', 'true');
    else form.removeAttribute('aria-busy');
  }

  form.addEventListener('input', function () {
    if (sending) return;
    var confirmed = statusEl && (statusEl.classList.contains('is-ok') || statusEl.classList.contains('is-err'));
    if (!confirmed) return;
    setStatus('', '');
    hideFallback();
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (sending) return;

    var required = ['name', 'phone', 'postcode', 'message'];
    var missing = null;
    required.forEach(function (key) {
      var field = form.elements[key];
      if (!field) return;
      var ok = field.value.trim() !== '';
      var wrapper = field.closest('.field');
      if (wrapper) wrapper.classList.toggle('is-invalid', !ok);
      if (!ok && !missing) missing = field;
    });

    var emailField = form.elements.email;
    var email = emailField ? emailField.value.trim() : '';
    var emailOk = !email || isValidEmail(email);
    if (emailField) {
      var emailWrap = emailField.closest('.field');
      if (emailWrap) emailWrap.classList.toggle('is-invalid', !emailOk);
    }

    hideFallback();

    if (missing || !emailOk) {
      setStatus('err', !emailOk && !missing
        ? 'Please enter a valid email address, or leave it blank.'
        : 'Please complete your name, phone number, postcode and job details.');
      (missing || emailField).focus();
      return;
    }

    var serviceField = form.elements.service;
    var service = serviceField ? serviceField.value.trim() : 'General enquiry';
    var name = form.elements.name.value.trim();
    var phone = form.elements.phone.value.trim();
    var postcode = form.elements.postcode.value.trim();
    var message = form.elements.message.value.trim();
    var subject = 'FG Electrical enquiry: ' + service + ' — ' + postcode + ' (' + name + ')';
    var summary = [
      'Hi Finn, I would like to enquire about ' + service + '.',
      '',
      'Name: ' + name,
      'Phone: ' + phone,
      'Email: ' + (email || 'Not provided'),
      'Location: ' + postcode,
      '',
      'Job details:',
      message
    ].join('\n');
    var waUrl = 'https://wa.me/447495333990?text=' + encodeURIComponent(summary);
    var mailUrl = 'mailto:finngraham87@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(summary);

    var honey = form.querySelector('[name="_honey"]');
    if (honey && honey.value.trim()) {
      showError(waUrl, mailUrl);
      return;
    }

    var payload = {
      _subject: subject,
      _template: 'table',
      _captcha: 'false',
      _honey: '',
      name: name,
      phone: phone,
      email: email || 'Not provided',
      location: postcode,
      service: service,
      message: message,
      page: window.location.href,
      source: 'Service page form'
    };
    if (email) payload._replyto = email;

    setBusy(true);
    setStatus('', 'Sending your enquiry…');

    var send = window.fgSendEnquiry;
    var pending = send ? send(payload) : Promise.reject(new Error('Enquiry sender is unavailable'));
    pending.then(function () {
      setBusy(false);
      showSent(waUrl);
      if (statusEl && typeof statusEl.focus === 'function') {
        statusEl.setAttribute('tabindex', '-1');
        statusEl.focus();
      }
    }).catch(function () {
      setBusy(false);
      showError(waUrl, mailUrl);
    });
  });
})();

// Privacy Modal Controller
(function () {
  var modal = document.getElementById('privacy-modal');
  if (!modal) return;
  document.querySelectorAll('[data-privacy-open]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      if (typeof modal.showModal === 'function') {
        e.preventDefault();
        modal.showModal();
      }
    });
  });
  document.querySelectorAll('[data-privacy-close]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (typeof modal.close === 'function') {
        modal.close();
      }
    });
  });
  modal.addEventListener('click', function (e) {
    if (e.target === modal && typeof modal.close === 'function') {
      modal.close();
    }
  });
})();
