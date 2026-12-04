# Amiri Quran Regular 1.003

Unmodified `AmiriQuran-Regular.ttf`, downloaded from the Google Fonts distribution:
https://github.com/google/fonts/tree/main/ofl/amiriquran

Upstream: https://github.com/aliftype/amiri
Upstream release: https://github.com/aliftype/amiri/releases/tag/1.003
License: SIL Open Font License 1.1; the complete copyright notice and license are in `OFL.txt` alongside this file. Font embedding and redistribution with the app are permitted under that license. No font modifications or subsetting were made.

SHA-256: `e2a47644762d16bdfb6d33e0d8db8c6ff30beae84150ef5a705316bbd829455c`

The font is a Quran-specific companion to Amiri, a traditional Naskh face. KFGQPC Hafs was considered; Amiri Quran was chosen for its explicit open redistribution license and Unicode Quran support with the existing Uthmani text source. The source text is rendered unchanged; no character substitutions, normalization or inserted verse markers are performed.

Measured from the shipped TTF using fontTools: units per em 1000; hhea and OS/2 typo ascender 1815, descender -634, line gap 0; Windows ascent 1864 and descent 910. The reader reserves 2.8 em per line and extra vertical padding, keeps Android font padding, and applies neither synthetic bold nor text shadow to Arabic.

`expo-font` runtime loading registers the same bundled asset as `AmiriQuran` on web, Android and iOS, including Expo Go. The reader waits for successful loading before rendering verses; an explicit error replaces silent system-font fallback if loading fails. Only the Arabic verse uses this face; translation and controls retain their existing fonts.
