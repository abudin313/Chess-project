const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const message = document.getElementById("message");

// If the person is already logged in, go straight to the game
sb.auth.getSession().then(function (result) {
  if (result.data.session) {
    window.location.href = "index.html";
  }
});

function showMessage(text, isError) {
  message.textContent = text;
  message.className = isError ? "error" : "success";
}

function showTab(tab) {
  const showLogin = tab === "login";
  loginForm.classList.toggle("hidden", !showLogin);
  signupForm.classList.toggle("hidden", showLogin);
  tabLogin.classList.toggle("active", showLogin);
  tabSignup.classList.toggle("active", !showLogin);
  showMessage("", false);
}

tabLogin.addEventListener("click", function () { showTab("login"); });
tabSignup.addEventListener("click", function () { showTab("signup"); });

// ----- Log in -----
loginForm.addEventListener("submit", async function (event) {
  event.preventDefault(); // stop the page from reloading

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  showMessage("Logging in...", false);

  const { error } = await sb.auth.signInWithPassword({ email, password });

  if (error) {
    showMessage(error.message, true);
    return;
  }

  window.location.href = "index.html";
});

// ----- Sign up -----
signupForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const name = document.getElementById("signup-name").value.trim();
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value;
  const password2 = document.getElementById("signup-password2").value;

  if (password !== password2) {
    showMessage("The two passwords do not match.", true);
    return;
  }

  showMessage("Creating your account...", false);

  // The name is saved as extra information (metadata) on the account
  const { data, error } = await sb.auth.signUp({
    email: email,
    password: password,
    options: { data: { display_name: name } },
  });

  if (error) {
    showMessage(error.message, true);
    return;
  }

  if (data.session) {
    // Email confirmation is off: the user is logged in right away
    window.location.href = "index.html";
  } else {
    // Email confirmation is on: they must click the link we emailed
    showMessage("Account created! Check your email, click the link, then log in.", false);
    showTab("login");
  }
});