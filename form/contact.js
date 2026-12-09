(function () {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const statusEl = form.querySelector('.form-status');
  const button = form.querySelector('button[type="submit"]');
  const FIELDS = ['name', 'email', 'note'];
  const LIMITS = { name: 100, email: 254, note: 5000 };

  function showFieldError(field, message) {
    const input = form.elements[field];
    const box = document.getElementById('cf-' + field + '-error');
    if (!input || !box) return;
    input.setAttribute('aria-invalid', 'true');
    box.textContent = message;
    box.hidden = false;
  }

  function clearErrors() {
    FIELDS.forEach(function (field) {
      const input = form.elements[field];
      const box = document.getElementById('cf-' + field + '-error');
      if (input) input.removeAttribute('aria-invalid');
      if (box) {
        box.textContent = '';
        box.hidden = true;
      }
    });
    setStatus('', '');
  }

  function setStatus(message, kind) {
    statusEl.textContent = message;
    statusEl.classList.remove('is-success', 'is-error');
    if (kind) statusEl.classList.add('is-' + kind);
  }

  function validate() {
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const note = form.elements.note.value.trim();
    const errors = {};

    if (!name) {
      errors.name = 'Please enter your name.';
    } else if (name.length > LIMITS.name) {
      errors.name = 'Name is too long (maximum 100 characters).';
    }

    if (!email) {
      errors.email = 'Please enter your email.';
    } else if (email.length > LIMITS.email || !form.elements.email.checkValidity()) {
      errors.email = 'Please enter a valid email address.';
    }

    if (note.length > LIMITS.note) {
      errors.note = 'Message is too long (maximum 5000 characters).';
    }

    return errors;
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    clearErrors();

    const errors = validate();
    const bad = Object.keys(errors);
    if (bad.length) {
      bad.forEach(function (field) {
        showFieldError(field, errors[field]);
      });
      form.elements[bad[0]].focus();
      setStatus('Please fix the highlighted fields.', 'error');
      return;
    }

    button.disabled = true;
    setStatus('Sending…', '');

    // The host's bot check answers any request without this cookie with a
    // 409 and a reload script, which fetch() can't run. Setting the cookie
    // first lets the POST reach contact.php. If the host renames the cookie,
    // update the name here.
    document.cookie = 'humans_21909=1; path=/; SameSite=Lax';

    let response;
    try {
      response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' }
      });
    } catch (networkError) {
      console.error('[contact form] Request failed:', networkError);
      setStatus(
        'Could not reach the server. Check your connection and try again. ' +
        '(Site owner: if this keeps happening, see the browser console.)',
        'error'
      );
      button.disabled = false;
      return;
    }

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      // A non-JSON response is handled below.
    }

    if (response.ok && data && data.ok) {
      form.reset();
      setStatus('Thanks! Your message has been sent.', 'success');
    } else if (data && data.error) {
      if (data.field && FIELDS.includes(data.field)) {
        showFieldError(data.field, data.error);
        form.elements[data.field].focus();
        setStatus('Please fix the highlighted field.', 'error');
      } else {
        setStatus(data.error, 'error');
      }

      if (['unexpected_field', 'bad_value', 'bad_json', 'unsupported_type', 'method_not_allowed'].includes(data.code)) {
        console.error('[contact form] Developer error from server:', data.code, data.error);
      }
    } else {
      setStatus('Something went wrong (HTTP ' + response.status + '). Please try again later.', 'error');
    }

    button.disabled = false;
  });

  FIELDS.forEach(function (field) {
    const input = form.elements[field];
    if (!input) return;
    input.addEventListener('input', function () {
      if (input.getAttribute('aria-invalid') === 'true') {
        input.removeAttribute('aria-invalid');
        const box = document.getElementById('cf-' + field + '-error');
        if (box) {
          box.textContent = '';
          box.hidden = true;
        }
      }
    });
  });
})();
