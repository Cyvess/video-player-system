# Video Player System

Play video links in your browser. The app uses HTML, CSS, and JavaScript and needs no build step, backend, or database.

## Run locally

From the project folder, start a static server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000` in your browser. Use **All sources** to detect the link type automatically or select a source and paste a link. TinyZone movie links show **Play movie**. For a season link, select **Load episodes** when prompted, then choose an episode and select **Play episode**. **Open movie** and **Open season** visit TinyZone in a new tab.

| Source | Supported link formats |
| --- | --- |
| Dailymotion | Individual video pages and `dai.ly` share links |
| YouTube | Watch pages, shortened links, Shorts, live video links, and video embeds |
| Vimeo | Public video pages, unlisted video links with their privacy hash, and video embeds |
| TinyZone movies | Companion is matched automatically. For another movie, enter its IMDb or TMDb link or ID when prompted, then select **Play movie**. Playback depends on the embed provider's catalog. |
| TinyZone seasons | Look up a series by title and load the season’s available episodes. Choose a match if several titles have the same name, or enter the series’ IMDb or TMDb link or ID. |
| Direct video | MP4, WebM, and Ogg video files. Select **Direct video** to try a file link without an extension or another format supported by your browser. |

If a page has no supported player, use **Open pasted link** to open it in a new tab. Video hosts control whether individual videos can play in external embeds.

Series title matching uses the [TVmaze API](https://www.tvmaze.com/api). Episode ranges come from the embed provider’s catalog. If a title or season is missing from that catalog, **Open season** provides the original page.

## Publish with GitHub Pages

Push the project to GitHub. In the repository's **Settings → Pages**, select **Deploy from a branch** and choose your default branch and `/(root)`.

The app defaults to Dailymotion's documented Player ID (`xc394`). Before publishing, set `dailymotionPlayerId` in `app.js` to the Player ID from your Dailymotion Studio. Direct links need a reachable media file and a browser-supported codec. Use HTTPS media URLs on the deployed site.

[Dailymotion embeds](https://developers.dailymotion.com/docs/iframe-web) · [YouTube embeds](https://developers.google.com/youtube/player_parameters) · [Vimeo embeds](https://help.vimeo.com/hc/en-us/articles/12426259908881-How-to-embed-my-video) · [VidSrc movie and episode embeds](https://vidsrc.sh/vidsrc/docs/) · [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
