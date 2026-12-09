const dailymotionPlayerId = "xc394";
const providerNames = {
  all: "All sources",
  dailymotion: "Dailymotion",
  youtube: "YouTube",
  vimeo: "Vimeo",
  tinyzone: "TinyZone",
  direct: "Direct video",
};
const dailymotionHosts = new Set(["dailymotion.com", "www.dailymotion.com", "m.dailymotion.com"]);
const youtubeHosts = new Set([
  "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be",
  "youtube-nocookie.com", "www.youtube-nocookie.com",
]);
const vimeoHosts = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
const tinyZoneMovies = new Map([
  ["companion-1630858468", "tt26584495"],
]);
const tinyZoneSeasons = new Map([
  ["game-of-thrones-season-1-1620", { tmdbId: 1399, seasonNumber: 1, episodeCount: 10 }],
]);

const navigationLinks = [...document.querySelectorAll(".source-nav a")];
const form = document.querySelector("#source-form");
const urlLabel = document.querySelector("#video-url-label");
const urlInput = document.querySelector("#video-url");
const urlError = document.querySelector("#url-error");
const rejectedLink = document.querySelector("#rejected-link");
const playButton = document.querySelector("#play-button");
const playLabel = document.querySelector("#play-label");
const episodeField = document.querySelector("#episode-field");
const episodeSelect = document.querySelector("#episode-select");
const movieField = document.querySelector("#movie-field");
const movieIdInput = document.querySelector("#movie-id");
const movieIdError = document.querySelector("#movie-id-error");
const tinyZoneLink = document.querySelector("#tinyzone-link");
const seasonHelp = document.querySelector("#season-help");
const sourceLink = document.querySelector("#source-link");
const stage = document.querySelector("#stage");
const playbackStatus = document.querySelector("#playback-status");

let activeProvider = "all";
let episodeSeason;
let loadedSeason;
let unmatchedMovieSlug;

function parseVideoUrl(input) {
  if (!input) {
    throw new Error("Paste a video URL to get started.");
  }

  const invalidUrl = new Error("Enter a full video URL starting with https:// or http://.");
  let url;
  try {
    url = new URL(input);
  } catch {
    throw invalidUrl;
  }

  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw invalidUrl;
  }
  return url;
}

function parseDailymotion(url) {
  const videoPath = url.hostname === "dai.ly"
    ? /^\/(x[a-z0-9]+)\/?$/i
    : /^\/video\/(x[a-z0-9]+)(?:_[^/]+)?\/?$/i;
  const match = url.pathname.match(videoPath);
  if (!match) {
    throw new Error("Use the link to a specific Dailymotion video.");
  }

  const id = match[1].toLowerCase();
  return {
    provider: "dailymotion",
    source: `https://www.dailymotion.com/video/${id}`,
    playback: `https://geo.dailymotion.com/player/${dailymotionPlayerId}.html?video=${id}`,
  };
}

function parseYouTube(url) {
  let id;
  if (url.hostname === "youtu.be") {
    id = url.pathname.match(/^\/([^/]+)\/?$/)?.[1];
  } else if (url.pathname === "/watch") {
    id = url.searchParams.get("v");
  } else {
    id = url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)\/?$/)?.[1];
  }

  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) {
    throw new Error("Use the link to a specific YouTube video.");
  }

  return {
    provider: "youtube",
    source: url.href,
    playback: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1`,
  };
}

function parseVimeo(url) {
  const videoPath = url.hostname === "player.vimeo.com"
    ? /^\/video\/(\d+)\/?$/
    : /^\/(\d+)(?:\/([A-Za-z0-9_-]+))?\/?$/;
  const match = url.pathname.match(videoPath);
  if (!match) {
    throw new Error("Use the link to a specific Vimeo video.");
  }

  const playback = new URL(`https://player.vimeo.com/video/${match[1]}`);
  const privacyHash = url.searchParams.get("h") || match[2];
  if (privacyHash) {
    playback.searchParams.set("h", privacyHash);
  }
  playback.searchParams.set("autoplay", "1");

  return { provider: "vimeo", source: url.href, playback: playback.href };
}

function parseTinyZoneSource(url) {
  const match = url.pathname.match(/^\/(movie|season)\/([^/]+)\/?$/i);
  if (!match || !/^(?:(?:www|ww\d+)\.)?tinyzone\.org$/.test(url.hostname)) {
    return null;
  }

  const kind = match[1].toLowerCase();
  const slug = match[2].toLowerCase();
  const link = { provider: "tinyzone", source: url.href, kind };
  if (kind === "movie") return { ...link, slug, movieId: tinyZoneMovies.get(slug) };
  return { ...link, season: tinyZoneSeasons.get(slug) };
}

function parseMovieId(input) {
  if (/^(tt[0-9]{7,}|[1-9][0-9]*)$/i.test(input)) return input.toLowerCase();

  let url;
  try {
    url = parseVideoUrl(input);
  } catch {
    return null;
  }

  if (/^(?:(?:www|m)\.)?imdb\.com$/.test(url.hostname)) {
    return url.pathname.match(/^\/title\/(tt[0-9]{7,})\/?$/i)?.[1].toLowerCase();
  }

  if (url.hostname === "themoviedb.org" || url.hostname === "www.themoviedb.org") {
    return url.pathname.match(/^\/movie\/([1-9][0-9]*)(?:-[^/]+)?\/?$/i)?.[1];
  }

  return null;
}

function parseSource(url, tryDirect) {
  const tinyZoneSource = parseTinyZoneSource(url);
  if (tinyZoneSource) return tinyZoneSource;

  const directSource = { provider: "direct", source: url.href, playback: url.href };
  if (/\.(mp4|webm|ogv|ogg)$/i.test(url.pathname)) {
    return directSource;
  }

  if (url.hostname === "dai.ly" || dailymotionHosts.has(url.hostname)) {
    return parseDailymotion(url);
  }
  if (youtubeHosts.has(url.hostname)) {
    return parseYouTube(url);
  }
  if (vimeoHosts.has(url.hostname)) {
    return parseVimeo(url);
  }
  return tryDirect ? directSource : null;
}

function clearFormFeedback() {
  urlError.textContent = "";
  urlInput.removeAttribute("aria-invalid");
  movieIdError.textContent = "";
  movieIdInput.removeAttribute("aria-invalid");
  rejectedLink.hidden = true;
  rejectedLink.removeAttribute("href");
}

function updateTinyZoneAction(url) {
  const isTinyZoneTab = activeProvider === "tinyzone";
  const acceptsTinyZone = activeProvider === "all" || isTinyZoneTab;
  const tinyZoneSource = url && acceptsTinyZone ? parseTinyZoneSource(url) : null;
  const isMovie = tinyZoneSource?.kind === "movie";
  const season = tinyZoneSource?.season;
  const hasEpisodePicker = Boolean(season);
  const externalOnly = tinyZoneSource?.kind === "season" && !hasEpisodePicker;
  const defaultPlayLabel = isTinyZoneTab ? "Open on TinyZone" : "Play video";
  const sourceName = activeProvider === "all" ? "Video" : providerNames[activeProvider];
  const urlType = isTinyZoneTab && tinyZoneSource ? `${tinyZoneSource.kind} URL` : "URL";

  urlLabel.textContent = `${sourceName} ${urlType}`;
  playButton.hidden = externalOnly;
  if (isMovie) playLabel.textContent = "Play movie";
  else playLabel.textContent = hasEpisodePicker ? "Play episode" : defaultPlayLabel;
  playButton.toggleAttribute("data-open-only", isTinyZoneTab && !isMovie && !hasEpisodePicker);

  episodeField.hidden = !hasEpisodePicker;
  if (episodeSeason !== season) {
    episodeSeason = season;
    const options = Array.from({ length: season?.episodeCount ?? 0 }, (_, index) => {
      const number = index + 1;
      return new Option(`Episode ${number}`, String(number));
    });
    episodeSelect.replaceChildren(...options);
  }

  const movieToMatch = isMovie && !tinyZoneSource.movieId ? tinyZoneSource.slug : undefined;
  movieField.hidden = !movieToMatch;
  if (unmatchedMovieSlug !== movieToMatch) {
    unmatchedMovieSlug = movieToMatch;
    movieIdInput.value = "";
  }

  tinyZoneLink.hidden = !tinyZoneSource;
  tinyZoneLink.textContent = isMovie ? "Open movie" : "Open season";
  tinyZoneLink.classList.toggle("primary-button", externalOnly);
  tinyZoneLink.classList.toggle("source-link", !externalOnly);
  seasonHelp.hidden = !externalOnly;
  if (tinyZoneSource) tinyZoneLink.href = tinyZoneSource.source;
  else tinyZoneLink.removeAttribute("href");
}

function refreshForm() {
  clearFormFeedback();
  let url;
  try {
    url = parseVideoUrl(urlInput.value.trim());
  } catch {
    // Validation messages appear on submission.
  }
  updateTinyZoneAction(url);
}

function updateNavigation() {
  const currentLink = navigationLinks.find((link) => link.hash === location.hash) ?? navigationLinks[0];
  activeProvider = currentLink.hash.slice(1);
  for (const link of navigationLinks) {
    if (link === currentLink) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  refreshForm();
}

function setPlaybackStatus(message, isError = false) {
  playbackStatus.toggleAttribute("data-error", isError);
  playbackStatus.textContent = message;
}

function loadVideo(source) {
  const previous = stage.firstElementChild;
  const isEmbed = source.provider !== "direct";
  const player = document.createElement(isEmbed ? "iframe" : "video");

  if (isEmbed) {
    player.title = `${providerNames[source.provider]} video player`;
    player.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    player.allowFullscreen = true;
    player.referrerPolicy = "strict-origin-when-cross-origin";
  } else {
    player.controls = true;
    player.playsInline = true;
    player.setAttribute("aria-label", "Direct video player");
    player.addEventListener("playing", () => {
      if (player.parentElement === stage) setPlaybackStatus("");
    });
    player.addEventListener("error", () => {
      if (player.parentElement === stage) {
        setPlaybackStatus("This video couldn’t be played. The link may be unavailable or the format may be unsupported.", true);
      }
    });
  }

  sourceLink.href = source.source;
  sourceLink.hidden = source.provider === "tinyzone";
  setPlaybackStatus(isEmbed ? "" : "Loading video…");
  player.src = source.playback;
  stage.replaceChildren(player);
  loadedSeason = source.season;

  if (previous instanceof HTMLVideoElement) {
    previous.pause();
    previous.removeAttribute("src");
    previous.load();
  }

  if (!isEmbed) {
    player.play().catch((error) => {
      if (error.name === "NotAllowedError" && player.parentElement === stage) {
        setPlaybackStatus("Press Play in the video player to start playback.");
      }
    });
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearFormFeedback();

  let url;
  let source;
  try {
    url = parseVideoUrl(urlInput.value.trim());
    source = parseSource(url, activeProvider === "direct");
    if (!source) {
      if (activeProvider === "tinyzone") {
        throw new Error("Paste a TinyZone movie or season link.");
      }
      throw new Error("Try Direct video for a file link, or open the original page.");
    }
    if (activeProvider !== "all" && activeProvider !== source.provider) {
      throw new Error(`Select ${providerNames[source.provider]} or All sources for this link.`);
    }
  } catch (error) {
    urlError.textContent = error.message;
    urlInput.setAttribute("aria-invalid", "true");
    if (url) {
      rejectedLink.href = url.href;
      rejectedLink.hidden = false;
    }
    urlInput.focus();
    return;
  }

  if (source.provider === "tinyzone") {
    updateTinyZoneAction(url);
    if (source.kind === "movie") {
      const movieId = source.movieId || parseMovieId(movieIdInput.value.trim());
      if (!movieId) {
        movieIdError.textContent = "Enter the movie’s IMDb or TMDb link or ID.";
        movieIdInput.setAttribute("aria-invalid", "true");
        movieIdInput.focus();
        return;
      }
      source.playback = `https://vidsrc.sh/embed/movie/${movieId}?autoplay=1`;
    } else if (source.season) {
      const { tmdbId, seasonNumber } = source.season;
      const episode = episodeSelect.value;
      source.playback = `https://vidsrc.sh/embed/tv/${tmdbId}/${seasonNumber}/${episode}?autoplay=1`;
    } else {
      tinyZoneLink.click();
      return;
    }
  }
  loadVideo(source);
});

urlInput.addEventListener("input", refreshForm);
movieIdInput.addEventListener("input", clearFormFeedback);
episodeSelect.addEventListener("change", () => {
  if (episodeSeason && loadedSeason === episodeSeason) form.requestSubmit();
});
window.addEventListener("hashchange", updateNavigation);
updateNavigation();
