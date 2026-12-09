function normalizeTitle(title) {
  return title.normalize("NFKD").replace(/\p{Mark}/gu, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
}

export async function findSeries(title, signal) {
  const expected = normalizeTitle(title);
  const datedTitle = expected.match(/^(.+) ((?:19|20)[0-9]{2})$/);
  const query = datedTitle ? datedTitle[1] : expected;
  const response = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error("Series search is unavailable. Enter its IMDb or TMDb link or ID.");

  const results = await response.json();
  const matches = new Map();
  for (const { show } of results) {
    const id = show?.externals?.imdb;
    if (!/^tt[0-9]{7,}$/.test(id ?? "") || typeof show.name !== "string") continue;

    const name = normalizeTitle(show.name);
    const year = show.premiered?.slice(0, 4);
    if (name === expected || (datedTitle && name === datedTitle[1] && year === datedTitle[2])) {
      matches.set(id, { id, label: year ? `${show.name} (${year})` : show.name });
    }
  }
  return [...matches.values()];
}

export async function getSeriesSeason(id, requestedSeason, signal) {
  const response = await fetch(`https://vidsrc.sh/info/tv/${encodeURIComponent(id)}.json`, { signal });
  if (response.status === 404) throw new Error("This series isn’t listed by the player provider.");
  if (!response.ok) throw new Error("The player provider couldn’t load the episode list. Try again shortly.");

  const series = await response.json();
  const seasons = (Array.isArray(series.seasons) ? series.seasons : []).filter((season) => (
    Number.isSafeInteger(season.season) && season.season >= 0
    && Number.isSafeInteger(season.first_episode) && season.first_episode >= 0
    && Number.isSafeInteger(season.last_episode) && season.last_episode >= season.first_episode
  ));
  const regularSeasons = seasons.map(({ season }) => season).filter((number) => number > 0);
  const firstSeason = regularSeasons.length ? Math.min(...regularSeasons) : seasons[0]?.season;
  const seasonNumber = requestedSeason ?? firstSeason;
  const selected = seasons.find(({ season }) => season === seasonNumber);
  if (!selected) {
    if (requestedSeason === null) throw new Error("The provider didn’t return an episode list for this series.");
    throw new Error(`Season ${requestedSeason} isn’t listed by the player provider.`);
  }

  return {
    catalogId: id,
    title: typeof series.title === "string" ? series.title : "",
    seasonNumber,
    firstEpisode: selected.first_episode,
    lastEpisode: selected.last_episode,
  };
}
