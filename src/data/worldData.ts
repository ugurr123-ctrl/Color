import { WorldItem } from '../types';

export const INITIAL_WORLD_ITEMS: WorldItem[] = [
  {
    id: 'cottage',
    nameKey: 'world.item.cottage',
    descriptionKey: 'world.item.cottage.desc',
    unlocked: true,
    placed: true,
    unlockRequirementKey: 'world.item.cottage.req',
    accentColor: '#8C65B5',
    position: { x: 50, y: 38 },
  },
  {
    id: 'bench',
    nameKey: 'world.item.bench',
    descriptionKey: 'world.item.bench.desc',
    unlocked: true,
    placed: true,
    unlockRequirementKey: 'world.item.bench.req',
    accentColor: '#D68C72',
    position: { x: 70, y: 55 },
  },
  {
    id: 'lantern',
    nameKey: 'world.item.lantern',
    descriptionKey: 'world.item.lantern.desc',
    unlocked: true,
    placed: true,
    unlockRequirementKey: 'world.item.lantern.req',
    accentColor: '#E5AE54',
    position: { x: 45, y: 51 },
  },
  {
    id: 'gazebo',
    nameKey: 'world.item.gazebo',
    descriptionKey: 'world.item.gazebo.desc',
    unlocked: false,
    placed: false,
    unlockRequirementKey: 'world.item.gazebo.req',
    accentColor: '#769F72',
    position: { x: 27, y: 54 },
  },
];
