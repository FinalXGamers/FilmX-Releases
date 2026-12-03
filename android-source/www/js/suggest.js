/* Feedback form posts to the FilmX server-side feedback inbox. */
window.FMX = window.FMX || {};
(function (FMX) {
  'use strict';

  var ENDPOINT = FMX.CONFIG.feedbackEndpoint;
  var COOLDOWN = 30 * 1000;
  var LS_LAST = 'fmx:lastSuggest';
  var timer = null;

  function cooldownLeft() {
    try {
      var last = +(localStorage.getItem(LS_LAST) || 0);
      var left = COOLDOWN - (Date.now() - last);
      return left > 0 ? Math.ceil(left / 1000) : 0;
    } catch (e) { return 0; }
  }

  function takeDraft() {
    var query = location.hash.split('?')[1] || '';
    var match = query.match(/(?:^|&)draft=([^&]*)/);
    if (!match) return null;
    try {
      var draft = JSON.parse(decodeURIComponent(match[1]));
      if (!draft || ['Suggestion', 'Review', 'Bug report'].indexOf(draft.type) === -1) return null;
      history.replaceState(null, document.title, location.pathname + location.search + '#/suggest');
      return {
        type: draft.type,
        name: String(draft.name || '').slice(0, 40),
        email: String(draft.email || '').slice(0, 254),
        title: String(draft.title || '').slice(0, 90),
        rating: String(draft.rating || ''),
        message: String(draft.message || '').slice(0, 1000)
      };
    } catch (e) { return null; }
  }

  function render() {
    var main = document.getElementById('main');
    if (!main) return;
    if (timer) { clearInterval(timer); timer = null; }

    main.innerHTML =
      '<div class="wrap"><div class="sg">' +
        '<header class="sg__hero"><div class="sg__hero-icon">' + FMX.icon('message', 24) + '</div>' +
          '<div><span class="sg__eyebrow">FILMX SUPPORT</span>' +
            '<h1>We’re listening.</h1>' +
            '<p>Tell us what’s working, what’s not, or what you’d love to see next.</p></div></header>' +
        '<div class="sg__layout"><form class="sg__card" id="sgForm" novalidate>' +
          '<div class="sg__card-head"><h2>Send us a message</h2>' +
            '<p>Fields marked <span aria-hidden="true">*</span> are required.</p></div>' +
          '<div class="sg__row">' +
            '<label class="sg__field"><span class="sg__lbl">What is this about? <i>*</i></span>' +
              '<select class="sg__in" id="sgType">' +
              '<option value="Suggestion">Suggestion</option>' +
              '<option value="Review">Review</option>' +
              '<option value="Bug report">Bug report</option>' +
              '</select></label>' +
            '<label class="sg__field"><span class="sg__lbl">Your name <small>Optional</small></span>' +
              '<input class="sg__in" id="sgName" maxlength="40" autocomplete="name" placeholder="Name or handle"></label>' +
          '</div>' +
          '<label class="sg__field sg__email-field"><span class="sg__lbl">Reply email <i>*</i></span>' +
            '<span class="sg__email-wrap">' + FMX.icon('mail', 17) +
              '<input class="sg__in" id="sgEmail" type="email" maxlength="254" autocomplete="email" ' +
                'placeholder="you@example.com" required></span>' +
            '<span class="sg__hint">Your email will be shared with the FilmX support team for any necessary follow-up.</span>' +
          '</label>' +
          '<div class="sg__review" id="sgRatingWrap" hidden>' +
            '<label class="sg__field"><span class="sg__lbl">Your rating</span>' +
              '<select class="sg__in" id="sgRating">' +
                '<option value="5">5 — Excellent</option><option value="4">4 — Good</option>' +
                '<option value="3">3 — Okay</option><option value="2">2 — Weak</option><option value="1">1 — Bad</option>' +
              '</select></label>' +
            '<label class="sg__field"><span class="sg__lbl">Film or show</span>' +
              '<input class="sg__in" id="sgTitle" maxlength="90" placeholder="What did you watch?"></label>' +
          '</div>' +
          '<label class="sg__field"><span class="sg__lbl">Message <i>*</i></span>' +
            '<textarea class="sg__in sg__textarea" id="sgBody" maxlength="1000" required ' +
              'placeholder="Share the details. For a bug, tell us what happened and how to reproduce it."></textarea></label>' +
          '<div class="sg__form-foot"><p class="sg__note"><span id="sgCount">0</span>/1000</p>' +
            '<button class="btn btn--pri sg__send" id="sgSend" type="submit">' +
              FMX.icon('send', 16) + '<span>Send feedback</span></button></div>' +
          '<div class="sg__msg" id="sgMsg" role="status" aria-live="polite"></div>' +
        '</form>' +
        '<aside class="sg__aside"><section class="sg__support-card">' +
          '<div class="sg__support-icon">' + FMX.icon('shield', 21) + '</div>' +
          '<h2>Your message reaches the support team.</h2>' +
          '<p>Your feedback and reply email are saved securely for the FilmX support team to review. A team member may contact you if further details are needed.</p>' +
        '</section><section class="sg__support-card sg__support-card--quiet">' +
          '<h3>What happens next?</h3><ol><li>We receive your feedback.</li>' +
            '<li>We review the details and investigate where appropriate.</li><li>If additional information is required, a team member may follow up by email.</li></ol>' +
        '</section></aside></div></div>';

    var type = document.getElementById('sgType');
    var ratingWrap = document.getElementById('sgRatingWrap');
    var body = document.getElementById('sgBody');
    var name = document.getElementById('sgName');
    var email = document.getElementById('sgEmail');
    var count = document.getElementById('sgCount');
    var send = document.getElementById('sgSend');
    var msg = document.getElementById('sgMsg');
    var draft = takeDraft();

    type.onchange = function () {
      ratingWrap.hidden = type.value !== 'Review';
    };
    body.oninput = function () { count.textContent = body.value.length; };
    name.oninput = function () { name.classList.remove('bad'); };
    email.oninput = function () { email.classList.remove('bad'); };

    if (draft) {
      type.value = draft.type;
      name.value = draft.name;
      email.value = draft.email;
      document.getElementById('sgTitle').value = draft.title;
      document.getElementById('sgRating').value = draft.rating || '5';
      body.value = draft.message;
      count.textContent = body.value.length;
      ratingWrap.hidden = draft.type !== 'Review';
      say(msg, 'ok', 'Your draft is ready. Review it and press Send to submit.');
    }

    var left = cooldownLeft();
    if (left) {
      send.disabled = true;
      send.textContent = 'Wait ' + left + 's';
      timer = setInterval(function () {
        var l = cooldownLeft();
        if (!l) {
          clearInterval(timer); timer = null;
          send.disabled = false; send.textContent = 'Send';
        } else {
          send.textContent = 'Wait ' + l + 's';
        }
      }, 1000);
    }

    document.getElementById('sgForm').onsubmit = function (e) {
      e.preventDefault();
      submit(send, msg, email);
    };
  }

  function say(msg, kind, text) {
    msg.className = 'sg__msg ' + kind;
    msg.textContent = text;
  }

  function payload(name, email) {
    var type = document.getElementById('sgType').value;
    var title = document.getElementById('sgTitle').value.trim();
    var body = document.getElementById('sgBody').value.trim();
    var rating = type === 'Review' ? document.getElementById('sgRating').value : '';

    return {
      type: type,
      name: name.slice(0, 40),
      email: email.slice(0, 254),
      title: title.slice(0, 90),
      rating: rating,
      message: body.slice(0, 1000)
    };
  }

  async function post(data) {
    if (!ENDPOINT) throw new Error('The feedback service is not configured. Please try again later.');
    var res;
    try {
      res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(data)
      });
    } catch (error) {
      throw new Error('Could not reach FilmX support. Your message is still here.');
    }
    var responseText;
    try {
      responseText = await res.text();
    } catch (error) {
      throw new Error('Could not confirm delivery to FilmX support. Your message is still here.');
    }
    var result;
    try {
      result = JSON.parse(responseText);
    } catch (error) {
      throw new Error('FilmX support returned an unreadable response. Delivery could not be confirmed; your message is still here.');
    }
    if (res.ok && result && result.ok === true) return true;
    if (res.status === 429) throw new Error('A recent message was already sent. Please wait before trying again.');
    if (result && typeof result.error === 'string') throw new Error(result.error);
    if (res.status === 503) throw new Error('Feedback storage is temporarily unavailable. Please try again later.');
    throw new Error('FilmX could not submit your message (' + res.status + '). Please try again later.');
  }

  async function submit(send, msg, emailEl) {
    var nameEl = document.getElementById('sgName');
    var name = nameEl.value.trim();
    var email = emailEl.value.trim();
    var body = document.getElementById('sgBody').value.trim();

    if (!email || !emailEl.checkValidity()) {
      emailEl.classList.add('bad');
      emailEl.focus();
      return say(msg, 'err', 'Enter a valid email address so we can reply to you.');
    }
    if (body.length < 5) {
      return say(msg, 'err', 'Please write at least 5 characters.');
    }

    send.disabled = true;
    var label = send.textContent;
    send.textContent = 'Sending…';
    say(msg, '', '');
    var data = payload(name, email);

    try {
      await post(data);
      try { localStorage.setItem(LS_LAST, String(Date.now())); } catch (e) {}
      say(msg, 'ok', acknowledgement());
      document.getElementById('sgBody').value = '';
      document.getElementById('sgTitle').value = '';
      document.getElementById('sgCount').textContent = '0';
      function acknowledgement() {
        var type = document.getElementById('sgType').value;
        if (type === 'Review') return 'Thank you for sharing your review. Your feedback has been received by the FilmX team.';
        if (type === 'Bug report') return 'Thank you for reporting this issue. The FilmX team has received your report and will review it.';
        return 'Thank you for your suggestion. Your feedback has been received and will be considered by the FilmX team.';
      }
      send.innerHTML = FMX.icon('check', 16) + '<span>Sent</span>';
      setTimeout(render, 1400);
    } catch (e) {
      var hasBrowserFallback = FMX.isNativeApp || FMX.isAndroidTvApp || FMX.isDesktopApp;
      say(msg, 'err', e.message + (hasBrowserFallback
        ? ' Your draft is still here. Use the browser link below to send it.'
        : ' Press Send to retry.'));
      if (hasBrowserFallback) {
        var fallback = document.createElement('a');
        fallback.className = 'sg__fallback';
        fallback.href = 'https://filmx.is-best.net/#/suggest?draft=' + encodeURIComponent(JSON.stringify(data));
        fallback.target = '_blank';
        fallback.rel = 'noopener noreferrer';
        fallback.textContent = 'Open FilmX in your browser and send this draft.';
        fallback.addEventListener('click', function (event) {
          var plugins = window.Capacitor && window.Capacitor.Plugins;
          var browser = plugins && plugins.FilmXBrowser;
          if (!browser || typeof browser.openFeedback !== 'function') {
            if (FMX.isNativeApp || FMX.isAndroidTvApp) {
              event.preventDefault();
              say(msg, 'err', 'Please update FilmX to open the feedback form in your browser. Your draft is still here.');
            }
            return;
          }
          event.preventDefault();
          browser.openFeedback({ url: fallback.href }).catch(function (error) {
            console.error('FilmX could not open the feedback form in a browser:', error);
            say(msg, 'err', 'Could not open a browser. Your draft is still here; please try again.');
          });
        });
        msg.appendChild(fallback);
      }
      send.disabled = false;
      send.textContent = label;
    }
  }

  function route() {
    var h = location.hash.replace(/^#/, '');
    if (h === '/suggest') setTimeout(render, 40);
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('load', function () {
    route();
  });
})(window.FMX);