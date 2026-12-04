import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

// Code-native scenery: ordinary objects only. No depiction of Allah or divine attributes.
export default function MercyGardenArt({ wateredBird, wateredFlower }: { wateredBird: boolean; wateredFlower: boolean }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700" viewBox="0 0 1000 700">
  <defs><linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d6d9b9" stop-opacity="0"/><stop offset="1" stop-color="#bcc5a6"/></linearGradient><linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b9d6d6"/><stop offset="1" stop-color="#6f999b"/></linearGradient></defs>
  <rect y="350" width="1000" height="350" fill="url(#floor)"/>
  <path d="M185 330 Q300 440 505 430 Q680 410 830 580" stroke="#e5dbc0" stroke-width="100" fill="none" opacity=".7"/>
  <ellipse cx="190" cy="340" rx="125" ry="20" fill="#314c35" opacity=".2"/>
  <path d="M95 332 V182 Q95 70 190 70 Q285 70 285 182 V332 H257 V181 Q257 102 190 102 Q123 102 123 181 V332 Z" fill="#e6d6b7" stroke="#a58e68" stroke-width="5"/>
  <path d="M132 325 V187 Q132 119 190 119 Q248 119 248 187 V325" fill="#435d44" opacity=".5"/>
  <path d="M138 318 V190 Q138 131 190 131 Q242 131 242 190 V318" fill="#677d55"/>
  <path d="M190 136 V318 M145 196 H235 M145 266 H235" stroke="#b4bc8b" stroke-width="3"/>
  <rect x="143" y="184" width="94" height="40" rx="5" fill="#efe2bf"/>
  <path d="M154 196 H226 M165 210 H215" stroke="#9b8054" stroke-width="2"/>
  <circle cx="201" cy="276" r="5" fill="#e3c48b"/>
  <path d="M82 316 Q65 260 93 224 M292 315 Q320 264 288 220" stroke="#526b44" stroke-width="7" fill="none"/>
  <g fill="#7c905a"><ellipse cx="76" cy="280" rx="18" ry="8" transform="rotate(-35 76 280)"/><ellipse cx="91" cy="247" rx="18" ry="8"/><ellipse cx="310" cy="270" rx="18" ry="8" transform="rotate(35 310 270)"/></g>
  <ellipse cx="510" cy="453" rx="115" ry="22" fill="#314c35" opacity=".2"/>
  <ellipse cx="510" cy="423" rx="103" ry="36" fill="#b4a285" stroke="#87795e" stroke-width="5"/>
  <ellipse cx="510" cy="414" rx="91" ry="27" fill="url(#water)"/>
  <path d="M490 406 L498 332 H522 L530 406 Z" fill="#cec1a0"/>
  <ellipse cx="510" cy="328" rx="62" ry="19" fill="#cabb99" stroke="#978866" stroke-width="4"/>
  <ellipse cx="510" cy="323" rx="54" ry="13" fill="url(#water)"/>
  <path d="M510 321 Q495 259 475 283 M510 321 Q528 259 547 282" stroke="#d6eded" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M458 332 Q445 366 453 400 M559 332 Q575 367 568 400" stroke="#c6e2e0" stroke-width="4" fill="none"/>
  <g fill="#e0eded"><circle cx="475" cy="278" r="4"/><circle cx="547" cy="277" r="3"/></g>
  <g transform="translate(765 488) rotate(-8)"><ellipse cx="20" cy="63" rx="85" ry="17" fill="#314c35" opacity=".17"/><rect x="-55" y="-16" width="158" height="84" rx="10" fill="#9a7656"/><path d="M22 1 Q-20 -13 -50 0 V56 Q-16 48 22 61 Q65 48 96 55 V0 Q65 -12 22 1" fill="#faf0d8" stroke="#c8b28d" stroke-width="3"/><path d="M22 1 V60" stroke="#b9a17c" stroke-width="2"/><path d="M-35 13 H8 M-35 25 H5 M-35 37 H8 M39 13 H80 M39 25 H83 M39 37 H76" stroke="#8f8b75" stroke-width="2"/></g>
  <g transform="translate(210 533)"><ellipse cy="50" rx="83" ry="15" fill="#314c35" opacity=".15"/><ellipse cx="-20" cy="20" rx="25" ry="19" fill="#bfa881"/><circle cx="-2" cy="1" r="14" fill="#bfa881"/><path d="M10 -1 L23 4 L10 9" fill="#9b7142"/><circle cx="3" cy="-2" r="2.5" fill="#293d2a"/><path d="M-40 15 L-60 0 L-51 25" fill="#8c7658"/><path d="M-28 35 V48 M-10 36 V48" stroke="#785b3b" stroke-width="3"/><ellipse cx="40" cy="39" rx="31" ry="13" fill="#c6b795" stroke="#8f8065" stroke-width="3"/><ellipse cx="40" cy="35" rx="25" ry="8" fill="${wateredBird ? '#86bcc2' : '#a39172'}"/>${wateredBird ? '<path d="M28 35 Q40 29 52 35" stroke="#d6eded" stroke-width="2" fill="none"/>' : ''}</g>
  <g transform="translate(804 245)"><ellipse cy="110" rx="53" ry="12" fill="#314c35" opacity=".18"/><path d="M-35 69 H35 L26 111 H-26 Z" fill="#bf9574"/><ellipse cy="69" rx="37" ry="10" fill="${wateredFlower ? '#574a33' : '#8f7957'}"/><path d="M0 67 Q-8 30 0 -8" stroke="#56774a" stroke-width="5" fill="none"/><path d="M-3 47 Q-45 39 -34 14 Q-9 18 -3 47 M-4 32 Q38 23 34 0 Q10 2 -4 32" fill="${wateredFlower ? '#7e9d62' : '#9ca376'}"/><g fill="${wateredFlower ? '#e7c694' : '#c7b39a'}"><ellipse cy="-21" rx="11" ry="17"/><ellipse cx="-17" cy="-6" rx="17" ry="11"/><ellipse cx="17" cy="-6" rx="17" ry="11"/><ellipse cy="9" rx="11" ry="17"/></g><circle cy="-6" r="9" fill="#987347"/></g>
  <g fill="#6c8055" opacity=".8"><ellipse cx="60" cy="565" rx="30" ry="80" transform="rotate(-30 60 565)"/><ellipse cx="925" cy="542" rx="40" ry="105" transform="rotate(28 925 542)"/></g></svg>`;
  return <Image source={{ uri: 'data:image/svg+xml;utf8,' + encodeURIComponent(svg) }} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />;
}
