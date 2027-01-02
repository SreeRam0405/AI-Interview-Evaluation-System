import { memo, useId, useState } from "react";
import { Pause, Play } from "lucide-react";
import "../styles/signal.css";

// A ribbon of cross sections, calculated once. Only the group transform animates.
const ribbon = Array.from({ length: 144 }, (_, i) => {
  const a = (Math.PI * i) / 72;
  const radius = 119 + 13 * Math.sin(a * 3) + 8 * Math.cos(a * 2);
  const twist = Math.sin(2 * a + 0.6);
  const angle = i * 2.5;
  return (
    <ellipse
      key={i}
      transform={`rotate(${angle}) translate(${radius} 0) rotate(${twist * 53})`}
      rx={42 + 18 * Math.cos(a * 3 + 0.4)}
      ry={80 + 19 * twist}
      opacity={0.55 + 0.38 * Math.sin(a * 3 + 1)}
    />
  );
});
const wave = Array.from({ length: 13 }, (_, i) => {
  const h = [3, 7, 12, 6, 20, 30, 13, 24, 17, 7, 11, 5, 2][i];
  return (
    <path
      key={i}
      d={`M${(i - 6) * 8} -${h}v${2 * h}`}
      style={{ animationDelay: -i * 0.16 + "s" }}
    />
  );
});

const motionKey = "interview-art-paused";

function MotionControl() {
  const [paused, setPaused] = useState(() => {
    try {
      return localStorage.getItem(motionKey) === "true";
    } catch {
      return false;
    }
  });
  function toggle() {
    setPaused(!paused);
    try {
      localStorage.setItem(motionKey, String(!paused));
    } catch {
      // Keep the current control usable when storage is blocked.
    }
  }
  const Icon = paused ? Play : Pause;
  const label = paused ? "Resume animation" : "Pause animation";
  return (
    <button
      className="motion-control"
      type="button"
      aria-label={label}
      title={label}
      data-paused={paused}
      onClick={toggle}
    >
      <Icon size={15} aria-hidden />
    </button>
  );
}

function SignalArt() {
  const id = useId();
  return (
    <>
      <MotionControl />
      <svg
        aria-hidden="true"
        className="signal"
        viewBox="-240 -240 480 480"
        fill="none"
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2=".8" y2="1">
            <stop stopColor="#e5ffa2" />
            <stop offset=".46" stopColor="#c0fa59" />
            <stop offset="1" stopColor="#63cea2" />
          </linearGradient>
        </defs>
        <g stroke="#bbeb94" opacity=".45">
          <circle r="213" strokeDasharray="1 6" />
          <circle r="232" opacity=".28" />
        </g>
        <g className="ribbon" stroke={`url(#${id})`} strokeWidth="1.4">
          {ribbon}
        </g>
        <g
          className="signal-wave"
          stroke="#d6ff87"
          strokeWidth="4.5"
          strokeLinecap="round"
        >
          {wave}
        </g>
        <circle cx="213" r="4" fill="#c6f85b" />
        <circle cx="-184.46" cy="-106.5" r="3" fill="#eeffdc" />
      </svg>
    </>
  );
}
export default memo(SignalArt);
