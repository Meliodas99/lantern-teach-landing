/* ============================================================================
   LANTERN — sign-in
   The teacher app no longer has a marketing page of its own: signing in
   happens HERE, on the landing site. vercel.json proxies both halves of the
   product under this domain — /home, /planner … to the Next.js app and
   /login, /me … straight to the backend — so every request in this file is
   same-origin and the session rides an httpOnly first-party cookie. No token
   ever touches this page's JavaScript.

   Wiring:
     · <a data-login href="/home"> opens the dialog. The href is the no-JS
       fallback: the app bounces signed-out visitors straight back here.
     · ?login=1 or #login opens the dialog on load — the app's AuthGate
       sends signed-out teachers to exactly that URL.
     · On load, GET /me/access asks whether the cookie is already live; if
       it is, the "Log in / Sign up" links become "Open Lantern →" and click
       through to /home without the dialog.
   ========================================================================= */
(function () {
  "use strict";

  var root = document.querySelector("[data-lgn]");
  if (!root) return;

  /* Set once a sign-in has succeeded in this browser. It gates the session
     probe below so an anonymous marketing visit costs the backend nothing —
     the probe only tells us something useful for someone who has signed in
     here before. Not a credential: it says "has used Lantern", nothing more. */
  var SEEN = "lantern.seen";

  function seen() {
    try {
      return window.localStorage.getItem(SEEN) === "1";
    } catch (e) {
      return false; // private mode / storage disabled
    }
  }

  function markSeen() {
    try {
      window.localStorage.setItem(SEEN, "1");
    } catch (e) {
      /* nothing to do — the probe just stays off for this browser */
    }
  }

  var form = root.querySelector("[data-lgn-form]");
  var err = root.querySelector("[data-lgn-err]");
  var email = form.querySelector('input[name="email"]');
  var password = form.querySelector('input[name="password"]');
  var submit = form.querySelector('button[type="submit"]');
  var openers = document.querySelectorAll("[data-login]");
  var lastFocus = null;
  var signedIn = false;

  /* -------------------------------------------------- open / close */
  function open() {
    lastFocus = document.activeElement;
    root.hidden = false;
    // Two frames, not one: unhide first, then add the class, so the opening
    // transition actually runs instead of being coalesced into display:none.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        root.classList.add("on");
      });
    });
    document.body.classList.add("lgn-lock");
    email.focus();
  }

  function close() {
    root.classList.remove("on");
    root.hidden = true;
    document.body.classList.remove("lgn-lock");
    showError(null);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function showError(msg) {
    if (msg) {
      err.textContent = msg;
      err.hidden = false;
    } else {
      err.hidden = true;
    }
  }

  openers.forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (signedIn) return; // cookie is live — let the link go to /home
      e.preventDefault();
      open();
    });
  });

  root.querySelectorAll("[data-lgn-close]").forEach(function (el) {
    el.addEventListener("click", function () {
      close();
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !root.hidden) close();
  });

  /* -------------------------------------------------- submit → POST /login
     The backend answers 401 with a JSON {detail} worth showing verbatim
     ("Invalid email or password"); anything else gets a generic line. On
     success the response has already set the session cookie, so /home just
     works — the app's AuthGate confirms it server-side. */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submit.disabled) return;
    showError(null);
    submit.disabled = true;
    submit.classList.add("busy");

    fetch("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.value.trim(),
        password: password.value,
      }),
    })
      .then(function (res) {
        if (res.ok) {
          markSeen();
          window.location.assign("/home");
          return; // keep the button busy while the browser navigates
        }
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (body) {
            showError(
              typeof body.detail === "string"
                ? body.detail
                : "Couldn't sign in (" + res.status + "). Please try again."
            );
            submit.disabled = false;
            submit.classList.remove("busy");
          });
      })
      .catch(function () {
        showError("Couldn't reach Lantern. Check your connection and try again.");
        submit.disabled = false;
        submit.classList.remove("busy");
      });
  });

  /* -------------------------------------------------- already signed in?
     Only worth asking for someone who has signed in on this browser before;
     for everyone else the answer is "no" and the request is pure waste on a
     page that is mostly read by strangers.

     Progressive either way: the links work as sign-in triggers from the first
     paint, and upgrade to a straight door only if the cookie proves live. */
  if (seen()) {
    fetch("/me/access")
      .then(function (res) {
        if (!res.ok) return;
        signedIn = true;
        openers.forEach(function (a) {
          a.textContent = "Open Lantern →";
        });
      })
      .catch(function () {
        /* offline or local preview — leave the sign-in links as they are */
      });
  }

  /* -------------------------------------------------- deep-linked open */
  if (
    /[?&]login=1\b/.test(window.location.search) ||
    window.location.hash === "#login"
  ) {
    open();
  }
})();
