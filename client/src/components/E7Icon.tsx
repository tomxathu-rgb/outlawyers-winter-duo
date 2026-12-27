import type { E7IconId } from '../../../shared/types';

const ICON_PATHS: Record<E7IconId, string> = {
  arky: '/e7/icons/arky.png',
  arkasus: '/e7/icons/arkasus.png',
  skystone: '/e7/icons/skystone.png',
  bm: '/e7/icons/bm.png',
  mystic: '/e7/icons/mystic.png',
  galaxy: '/e7/icons/galaxy.png',
  fire: '/e7/icons/fire.png',
  ice: '/e7/icons/ice.png',
  earth: '/e7/icons/earth.png',
  light: '/e7/icons/light.png',
  dark: '/e7/icons/dark.png',
  knight: '/e7/icons/knight.png',
  warrior: '/e7/icons/warrior.png',
  thief: '/e7/icons/thief.png',
  ranger: '/e7/icons/ranger.png',
  mage: '/e7/icons/mage.png',
  soulweaver: '/e7/icons/soulweaver.png',
  legend: '/e7/ranks/legend.png',
  emperor: '/e7/ranks/emperor.png',
  champion: '/e7/ranks/champion.png',
  challenger: '/e7/ranks/challenger.png',
  master: '/e7/ranks/master.png',
  gold: '/e7/ranks/gold.png',
};

export function rankIndexToIcon(rankIdx: number): E7IconId {
  if (rankIdx === 0) return 'legend';
  if (rankIdx === 1) return 'emperor';
  if (rankIdx === 2) return 'champion';
  if (rankIdx < 6) return 'challenger';
  if (rankIdx < 10) return 'master';
  return 'gold';
}

export function E7Icon({
  id,
  size = 24,
  className = '',
}: {
  id: E7IconId;
  size?: number;
  className?: string;
}) {
  const src = ICON_PATHS[id] ?? ICON_PATHS.skystone;
  const isSkystone = id === 'skystone';
  const width = isSkystone ? Math.max(8, Math.round(size * 0.66)) : size;
  return (
    <img
      src={src}
      alt={id}
      width={width}
      height={size}
      style={{ width, height: size }}
      className={`inline-block shrink-0 ${isSkystone ? 'object-cover' : 'object-contain'} ${className}`}
      draggable={false}
    />
  );
}
