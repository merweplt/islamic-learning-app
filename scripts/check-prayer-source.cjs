async function main() {
  for (const url of [
    'https://api.aladhan.com/v1/timingsByCity?city=Istanbul&country=Turkey&method=13&iso8601=true&timezonestring=Europe%2FIstanbul',
    'https://api.aladhan.com/v1/timings?latitude=41.0082&longitude=28.9784&method=13&iso8601=true&timezonestring=Europe%2FIstanbul',
  ]) {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) }); const json = await response.json();
    console.log(JSON.stringify({ url, code: json.code, meta: json.data?.meta, date: json.data?.date?.gregorian?.date, fajr: json.data?.timings?.Fajr }));
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
