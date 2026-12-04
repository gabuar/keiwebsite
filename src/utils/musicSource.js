function getLinkedSource(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Enter a valid HTTPS music link.");
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Music links must use HTTPS and cannot include a username or password.");
  }

  const host = url.hostname.toLowerCase();
  if (host === "open.spotify.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const offset = parts[0] === "embed" ? 1 : 0;
    const type = parts[offset];
    const id = parts[offset + 1];
    if (["track", "album", "playlist"].includes(type) && /^[A-Za-z0-9]+$/.test(id || "")) {
      return {
        sourceType: "embed",
        embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
      };
    }
    throw new Error("Use a Spotify track, album, or playlist link.");
  }

  const youtubeHosts = new Set([
    "youtube.com",
    "www.youtube.com",
    "music.youtube.com",
    "m.youtube.com",
    "youtu.be",
    "youtube-nocookie.com",
    "www.youtube-nocookie.com",
  ]);
  if (youtubeHosts.has(host)) {
    const parts = url.pathname.split("/").filter(Boolean);
    let videoId;
    const playlistId = url.searchParams.get("list");

    if (host === "youtu.be") {
      videoId = parts[0];
    } else if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    } else if (parts[0] === "playlist" || (parts[0] === "embed" && parts[1] === "videoseries")) {
      videoId = null;
    } else if (parts[0] === "embed" || parts[0] === "shorts") {
      videoId = parts[1];
    }

    if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      const embedUrl = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
      if (playlistId && /^[A-Za-z0-9_-]+$/.test(playlistId)) {
        embedUrl.searchParams.set("list", playlistId);
      }
      return { sourceType: "embed", embedUrl: embedUrl.toString() };
    }

    if (playlistId && /^[A-Za-z0-9_-]+$/.test(playlistId)) {
      const embedUrl = new URL("https://www.youtube-nocookie.com/embed/videoseries");
      embedUrl.searchParams.set("list", playlistId);
      return { sourceType: "embed", embedUrl: embedUrl.toString() };
    }

    throw new Error("Use a YouTube video or playlist link.");
  }

  if (/\.(mp3|m4a|aac|ogg|wav|webm|flac)$/i.test(url.pathname)) {
    return { sourceType: "audio", audioUrl: url.toString() };
  }

  throw new Error("Use a direct audio file link, or a Spotify or YouTube music link.");
}

module.exports = getLinkedSource;
