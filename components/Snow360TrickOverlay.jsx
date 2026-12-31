"use client";

import { memo, useEffect, useState } from "react";
import Snow360Picture from "./Snow360Picture";
import { readNotices, slopePictures } from "./snow360SlopePictures";

// The game owns the trick logic and writes its words into .snow360-air-notices.
// This layer shows them as pictures only (snow360Pictures.js). The words stay in
// the page, unseen: for screen readers, and for the music, which listens to them.
const Row = ({ names, className }) => names.length > 0 && <p className={className}>{names.map((name, i) => <Snow360Picture key={i} name={name} />)}</p>;

function Snow360TrickOverlay() {
  const [shown, setShown] = useState(null);

  useEffect(() => {
    let request = 0, lastCheck = -100, last = "null", track = {};
    document.documentElement.classList.add("snow360-trick-overlay-ready");
    const tick = (now) => {
      request = requestAnimationFrame(tick);
      if (now - lastCheck < 48) return;
      lastCheck = now;
      const notices = document.querySelector("main .snow360-air-notices");
      if (!notices) track = {};
      const next = notices?.childElementCount ? slopePictures(readNotices(Array.from(notices.children, (el) => ({ text: el.textContent ?? "", trick: el.classList.contains("snow64-trick") }))), track) : null;
      if (!next) { track.names = []; track.count = 0; }
      const same = JSON.stringify(next);
      if (same !== last) { last = same; setShown(next); }
    };
    request = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(request); document.documentElement.classList.remove("snow360-trick-overlay-ready"); };
  }, []);

  if (!shown) return null;
  const { bar, row, icon, waiting, lives, stars, more, clouds } = shown;
  return <div className="snow360-trick-overlay" aria-hidden="true">
    {bar && <p key={bar.name} className="snow360-pop-bar"><Snow360Picture name={bar.name} /><i><b style={{ width: `${bar.share * 100}%` }} /></i></p>}
    <Row className="snow360-pop-row" names={row} />
    {icon.length > 0 && <p key={`${row.join()}|${icon.join()}`} className="snow360-pop-icon">{icon.map((name, i) => <Snow360Picture key={i} name={name} />)}{waiting > 0 && <small>{Array.from({ length: waiting }, (_, i) => <Snow360Picture key={i} name="waits" />)}</small>}</p>}
    {lives && <Row className="snow360-pop-row" names={lives} />}
    {stars > 0 && <p key={`stars${stars}${more}`} className="snow360-pop-row snow360-pop-stars">{Array.from({ length: stars }, (_, i) => <Snow360Picture key={i} name="star" />)}{more && <Snow360Picture name="rainbow" />}</p>}
    <Row className="snow360-pop-row snow360-pop-clouds" names={Array(clouds).fill("cloud")} />
  </div>;
}

export default memo(Snow360TrickOverlay);
