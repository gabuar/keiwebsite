function showStartupAnimation() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  try {
    if (sessionStorage.getItem("kei-startup-animation-v2-shown")) return;
    sessionStorage.setItem("kei-startup-animation-v2-shown", "true");
  } catch (error) {
    console.warn("Could not save the startup animation state.", error);
  }

  const overlay = document.createElement("section");
  overlay.id = "startup-animation";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Welcome animation");

  const frame = document.createElement("iframe");
  frame.src = "/flowers-for-someone/flower.html";
  frame.title = "Animated flower bouquet";
  frame.tabIndex = -1;

  const skip = document.createElement("button");
  skip.className = "startup-animation-skip";
  skip.type = "button";
  skip.textContent = "Skip animation";

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    overlay.classList.add("is-leaving");
    document.body.classList.remove("startup-animation-active");
    document.removeEventListener("keydown", handleKeydown);
    window.setTimeout(() => overlay.remove(), 550);
  };
  const handleKeydown = (event) => {
    if (event.key === "Escape") dismiss();
    if (event.key === "Tab") {
      event.preventDefault();
      skip.focus();
    }
  };

  skip.addEventListener("click", dismiss);
  overlay.append(frame, skip);
  document.body.append(overlay);
  document.body.classList.add("startup-animation-active");
  document.addEventListener("keydown", handleKeydown);
  skip.focus();
  window.setTimeout(dismiss, 8500);
}

showStartupAnimation();
