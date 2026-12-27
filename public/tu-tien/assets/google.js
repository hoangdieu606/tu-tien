// Load Google Identity Services only when a sign-in screen is opened.
export function googleButton(client, container, login, fail) {
  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  script.onerror = () => fail(Error("Không tải được đăng nhập Google."));
  script.onload = () => {
    google.accounts.id.initialize({
      client_id: client,
      callback: ({ credential }) => login({ credential }).catch(fail),
    });
    google.accounts.id.renderButton(container, { theme: "outline", size: "large", locale: "vi" });
  };
  document.head.append(script);
}
