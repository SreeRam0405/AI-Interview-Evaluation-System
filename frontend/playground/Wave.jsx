import { memo, useState } from "react";
import { Pause, Play } from "lucide-react";

// Layer offset curves into a ribbon that converges on two crossing points.
const lines = Array.from({ length: 48 }, (_, i) => {
  const k = i / 47;
  const d = [
    "M-12 123",
    `C90 ${140 - 105*k}, 121 ${-57 + 220*k}, 240 ${93 + k*2}`,
    `S370 ${251 - k*296}, 509 ${78 + k*12}`,
    `S657 ${-60 + k*225}, 725 ${20 + k*113}`,
  ].join(" ");
  return <path d={d} key={i} />;
});

export default memo(function Wave() {
  const [paused, setPaused] = useState(false);
  const label = paused ? "Play animation" : "Pause animation";
  return <>
    <svg className={paused ? "wave paused" : "wave"} viewBox="0 0 640 180"
         preserveAspectRatio="none" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="spectrum">
          <stop stopColor="#4bbd8a" stopOpacity="0" />
          <stop offset=".28" stopColor="#65d39f" stopOpacity=".5" />
          <stop offset=".54" stopColor="#bef75e" stopOpacity=".93" />
          <stop offset=".81" stopColor="#d0ff71" stopOpacity=".95" />
          <stop offset="1" stopColor="#79deae" />
        </linearGradient>
      </defs>
      <g stroke="url(#spectrum)" strokeWidth=".95">{lines}</g>
    </svg>
    <button className="motion icon" title={label} aria-label={label} onClick={() => setPaused(!paused)}>
      {paused ? <Play size={14} /> : <Pause size={14} />}
    </button>
  </>;
});
