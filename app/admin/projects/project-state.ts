import type { ContentState } from '../content/content-api';

export const isPublic = ({ state }: { state: ContentState }) => state === 'live' || state === 'changed';
