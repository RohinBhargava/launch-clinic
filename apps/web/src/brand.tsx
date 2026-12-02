import React from 'react';

/* ForkLaunch's mark (three launch bars) and the small line icons the app uses.
   Icons are drawn here so the app ships no icon font and no emoji. */

export function ForkLaunchMark({ size = 18, title }: { size?: number; title?: string }) {
  return (
    <svg
      className="fl-mark"
      width={size}
      height={Math.round(size * 0.62)}
      viewBox="76 105 1842 1148"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path fill="#FF5B32" d="M1542,416.1H527.9l68.9-127.5c61-112.8,178.9-183.2,307.2-183.2H1918l-68.9,127.5C1788.2,345.8,1670.2,416.1,1542,416.1z" />
      <path fill="#FF9E40" d="M938.8,830H304.2l68.9-127.5c61-112.8,178.9-183.2,307.2-183.2h634.6L1246,646.9C1185,759.7,1067.1,830,938.8,830z" />
      <path fill="#FFD852" d="M258,1252.4H76l68.9-127.5c61-112.8,178.9-183.2,307.2-183.2h182l-68.9,127.5C504.2,1182.1,386.3,1252.4,258,1252.4z" />
    </svg>
  );
}

/** "Built with ForkLaunch": the line that says whose demo this is. */
export function BuiltWith({ compact = false }: { compact?: boolean }) {
  return (
    <a className={compact ? 'built-with compact' : 'built-with'} href="https://forklaunch.com" target="_blank" rel="noreferrer noopener">
      <ForkLaunchMark size={compact ? 16 : 20} />
      <span>
        Built with <strong>ForkLaunch</strong>
      </span>
    </a>
  );
}

const paths: Record<string, React.ReactNode> = {
  patients: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
      <path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.4c1.6.6 2.7 2.1 3 4.6" />
    </>
  ),
  visits: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4M8 13.5h3" />
    </>
  ),
  shop: (
    <>
      <path d="M4 8h16l-1.3 10.2a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8z" />
      <path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" />
    </>
  ),
  coding: (
    <>
      <path d="M7 3.5h7l4.5 4.5v12.5H7z" />
      <path d="M14 3.5V8h4.5M9.8 13l1.7 1.7 3.2-3.4M10 18h5" />
    </>
  ),
  assistant: (
    <>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z" />
      <path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" strokeWidth="2.4" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="10" r="2.8" />
      <path d="M6.6 18.2c1.2-2 3-3 5.4-3s4.2 1 5.4 3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  moon: <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" />,
  auto: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5z" fill="currentColor" />
    </>
  ),
  arrow: <path d="M5 12h13M13 6.5 18.5 12 13 17.5" />,
  today: (
    <>
      <path d="M4 11.5 12 5l8 6.5" />
      <path d="M6.5 10v9.5h11V10" />
      <path d="M10 19.5v-5h4v5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m15.5 15.5 4 4" />
    </>
  ),
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  tour: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m14.8 9.2-1.7 4-4 1.7 1.7-4z" />
    </>
  ),
  chevron: <path d="M8 10l4 4 4-4" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
