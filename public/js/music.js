const tracksMount = document.querySelector("#tracks");

async function renderTracks() {
  showStatus(tracksMount, "Loading songs…");
  try {
    const tracks = await api("/music");
    if (!tracks.length) return showStatus(tracksMount, "No songs here yet. Check back soon.");

    tracksMount.replaceChildren(...tracks.map((track) => {
      let player;
      if (track.embedUrl) {
        const isYoutube = track.embedUrl.includes("youtube-nocookie.com");
        player = el("iframe", {
          class: "music-embed" + (isYoutube ? " youtube" : ""),
          src: track.embedUrl,
          title: `${track.title} by ${track.artist}`,
          loading: "lazy",
          allow: "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture",
          referrerpolicy: "strict-origin-when-cross-origin",
        });
        player.setAttribute("allowfullscreen", "");
      } else {
        player = el("audio", {
          controls: "",
          preload: "none",
          src: track.audioUrl,
        });
        player.setAttribute("aria-label", `Play ${track.title} by ${track.artist}`);
      }

      const details = [
        el("h2", { text: track.title }),
        el("p", { text: track.artist }),
      ];
      if (track.description) {
        details.push(el("p", { class: "music-description", text: track.description }));
      }

      return el("article", { class: "music-track" }, ...details, player);
    }));
  } catch (error) {
    showStatus(tracksMount, "Couldn't load music. " + error.message, true);
  }
}

renderTracks();
