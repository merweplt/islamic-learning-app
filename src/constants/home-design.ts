// Ana Sayfa Stitch references, without runtime ZIP extraction.
export const storyImage = 'https://lh3.googleusercontent.com/aida-public/AB6AXuAeJAtJEonjD0jJQfFLj_28tpw2ATpbtb4JZQVPAOuIoxF5BzXpz-lWN9yDf4FJW01jsrDnBqiWQm4uFk7aXgK5j0P7NLelReqDBSivoto5H6v1WCVySnqhe2s_RkZtE1PPgIkyOPxmn63b5lLNWfIsf9mqoK5ZDEis1Hj_p4aGbK2nWN8DX3rlNCVsl8Id6HZpmng3ThJ93p9Em-pYNPsrArz1LyqzCIllXIV5dfCtkGdCH7225313';

// Stitch inline garden SVG, with DOM handlers and CSS animation removed.
const gardenSvg = `<svg width="340" height="170" fill="none" viewBox="0 0 340 170" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="trunkGrad" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#745a2e"/><stop offset="1" stop-color="#5a4319"/></linearGradient>
<linearGradient id="leafGrad" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#687966"/><stop offset="1" stop-color="#50604f"/></linearGradient>
<linearGradient id="waterGrad" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#d4e3fe"/><stop offset="1" stop-color="#66768c"/></linearGradient>
</defs>
<ellipse cx="170" cy="148" fill="#ece8de" rx="42" ry="12"/><ellipse cx="170" cy="146" fill="url(#waterGrad)" opacity=".8" rx="36" ry="9"/>
<path d="M170 146 Q167 118 162 110 Q167 122 170 146" fill="#fdfcff" opacity=".85"/><path d="M170 146 Q173 118 178 110 Q173 122 170 146" fill="#fdfcff" opacity=".85"/><circle cx="170" cy="110" fill="#fdfcff" r="2.5"/>
<path d="M72 152 L72 130" stroke="url(#trunkGrad)" stroke-linecap="round" stroke-width="4"/><path d="M72 70 C52 100 56 138 72 140 C88 138 92 100 72 70 Z" fill="url(#leafGrad)"/><circle cx="68" cy="100" fill="#fedba3" opacity=".9" r="3"/><circle cx="76" cy="118" fill="#fedba3" opacity=".8" r="2.5"/>
<path d="M268 154 Q265 135 262 120" stroke="url(#trunkGrad)" stroke-linecap="round" stroke-width="4"/><circle cx="260" cy="102" fill="url(#leafGrad)" r="26"/><circle cx="274" cy="95" fill="#687966" opacity=".9" r="18"/><circle cx="254" cy="106" fill="#ba1a1a" opacity=".85" r="3.5"/><circle cx="268" cy="90" fill="#ba1a1a" opacity=".85" r="3"/><circle cx="272" cy="112" fill="#fedba3" r="3"/>
<path d="M125 158 Q130 144 135 156" stroke="#50604f" stroke-linecap="round" stroke-width="2"/><circle cx="135" cy="144" fill="#ffdeab" r="2.5"/><path d="M205 157 Q210 142 215 155" stroke="#50604f" stroke-linecap="round" stroke-width="2"/><circle cx="210" cy="142" fill="#e3c28c" r="2.5"/><path d="M102 161 Q105 151 108 160" stroke="#50604f" stroke-linecap="round" stroke-width="1.8"/><path d="M232 160 Q235 150 238 159" stroke="#50604f" stroke-linecap="round" stroke-width="1.8"/>
</svg>`;
export const gardenImage = { uri: `data:image/svg+xml;utf8,${encodeURIComponent(gardenSvg)}` };

// Image overlay keeps the original fade without adding a gradient dependency.
const storyFadeSvg = '<svg width="340" height="176" viewBox="0 0 340 176" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e7e2d8" stop-opacity="0"/><stop offset=".5" stop-color="#e7e2d8" stop-opacity=".6"/><stop offset="1" stop-color="#e7e2d8"/></linearGradient></defs><rect width="340" height="176" fill="url(#fade)"/></svg>';
export const storyFadeImage = { uri: `data:image/svg+xml;utf8,${encodeURIComponent(storyFadeSvg)}` };
