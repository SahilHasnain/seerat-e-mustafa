# Audio series

Audio is controlled by the selected brand's `audio` block in
`brands/<brand-id>/brand.json`.

```json
{
  "audio": {
    "enabled": true,
    "downloadTool": "yt-dlp",
    "sourceRepository": null,
    "playlists": [
      {
        "id": "shifa-shareef-series",
        "title": "Shifa Shareef Series",
        "youtubePlaylistUrl": null
      }
    ]
  }
}
```

The Seerat e Mustafa brand currently has these planned series:

- Shifa Shareef Series
- Shamail e Tirmizi Series

Audio source repository:

`https://github.com/SahilHasnain/seerate-mustafa-assets`

Published content base URL:

`https://raw.githubusercontent.com/SahilHasnain/seerate-mustafa-assets/main`

Configured playlist links:

- Shifa Shareef Series:
  `https://youtube.com/playlist?list=PLdn9K-wluuapyKZv0fvsgjxooY0t39neI&si=WTftHGnRmRrQJJM3`
- Shamail e Tirmizi Series:
  `https://youtube.com/playlist?list=PLdn9K-wluuaqAVMgNNYYt2tN3a9eNHGas&si=c9g1mM2yhpm1yO3v`

Trust in Allah has audio disabled until its audio series are defined.

## Source repository contract

Audio source files will live in a separate GitHub repository. That repository
will use `yt-dlp` to download approved YouTube playlist entries and publish a
manifest plus audio files for the app. The app brand config will point to it
through `audio.sourceRepository`; it will not download from YouTube at runtime.

Recommended preparation command after a playlist URL is approved:

```bash
yt-dlp \
  --yes-playlist \
  --extract-audio \
  --audio-format m4a \
  --audio-quality 0 \
  --write-info-json \
  --write-thumbnail \
  --output "%(playlist_index)03d-%(id)s.%(ext)s" \
  "<youtube-playlist-url>"
```

The eventual manifest should preserve the playlist order and expose stable
episode IDs, titles, durations, artwork, and local/remote audio URLs. No
playlist links or downloaded audio are added until the source links are
approved.

## App playback contract

The mobile app uses `expo-audio` for remote `.m4a` playback and background
controls. Once the separate audio repository is published, set the selected
brand's `audio.sourceRepository` to its HTTPS base URL. By default, the app
loads:

```text
<sourceRepository>/manifests/<playlist-id>.json
```

Each manifest entry must include `audioUrl` pointing to the published audio
file. The app keeps the YouTube playlist link only as a fallback/reference; it
does not download from YouTube at runtime.
