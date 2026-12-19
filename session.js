const playerName = document.getElementById("player-name");
const logoutButton = document.getElementById("logout");

async function protectPage() {
  const { data } = await sb.auth.getSession();

  // Not logged in? Go to the login page.
  if (!data.session) {
    window.location.href = "auth.html";
    return;
  }

  // Logged in: show the name and reveal the page
  const user = data.session.user;
  playerName.textContent = user.user_metadata.display_name || user.email;
  document.body.classList.remove("hidden");
}

logoutButton.addEventListener("click", async function () {
  await sb.auth.signOut();
  window.location.href = "auth.html";
});

protectPage();