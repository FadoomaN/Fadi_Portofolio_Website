import type { PanelId } from '../admin-workspace';

const PATHS: Record<PanelId, string> = {
  overview: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  messages: 'M2 3.5h12v9H2zM2 4l6 5 6-5',
  comments: 'M2 3h12v8.5H8L4.8 14v-2.5H2zM5 6h6M5 8.5h4',
  notes: 'M3 2.5h10v7L9.5 13.5H3zM13 9.5H9.5v4M5.5 5.5h5M5.5 8h3',
  views: 'M2 13.5h12M4 13.5V9M8 13.5V3M12 13.5V6',
  status: 'M1.5 8.5h3l2-5 3 9 2-4h3',
  content: 'M3.5 2h6l3 3v9h-9zM9.5 2v3h3M5.5 8h5M5.5 11h5',
  threads: 'M4 2v12M4 4h8M4 8h6M4 12h8',
  media: 'M2 3h12v10H2zM2 11l3.5-3.5L8 10l2.5-2.5L14 11M10.5 5.8h.01',
  home: 'M2 3h12v10H2zM2 6h12M4.5 8.5h3v2.5h-3zM10 8.5h2M10 11h2',
  profile: 'M8 8a2.7 2.7 0 1 0 0-5.4A2.7 2.7 0 0 0 8 8zM2.8 14c.4-2.8 2.4-4.2 5.2-4.2s4.8 1.4 5.2 4.2',
  about: 'M2.5 3h4.5l1 1 1-1h4.5v9.5H9l-1 1-1-1H2.5zM8 4v9.5',
  career: 'M2 5h12v8.5H2zM5.5 5V2.7h5V5M2 9h12',
  contact: 'M6.7 9.3 9.3 6.7M7 4.5l1.7-1.7a3 3 0 0 1 4.3 4.3L11.5 9M9 11.5l-1.7 1.7A3 3 0 0 1 3 9L4.5 7',
  projects: 'M2.5 4.5h4l1.5 2h5.5v6h-11zM2.5 6.5V3.5',
  texts: 'M3 3.5h10M3 6.5h10M3 9.5h10M3 12.5h6',
  logo: 'M4.5 4.5h7v7h-7zM6.5 2v2.5M9.5 2v2.5M6.5 11.5V14M9.5 11.5V14M2 6.5h2.5M2 9.5h2.5M11.5 6.5H14M11.5 9.5H14',
  newsletter: 'M14 2 2 7l4.5 2.5L9 14zM14 2 6.5 9.5',
  notifications: 'M4 11V7a4 4 0 0 1 8 0v4l1.3 1.5H2.7zM6.7 14.2h2.6',
  website: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2zM2 8h12M8 2c3.4 3.5 3.4 8.5 0 12M8 2c-3.4 3.5-3.4 8.5 0 12',
  security: 'M8 1.8 13 3.7v4c0 3-2 5.2-5 6.5-3-1.3-5-3.5-5-6.5v-4z',
};

export function MenuIcon({ name }: { name: PanelId }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
