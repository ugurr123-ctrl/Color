import categoryCozyLifeImg from '../assets/images/category_cozy_life_1796826411900.jpg';
import categoryCuteAnimalsImg from '../assets/images/category_cute_animals_1796826411295.jpg';
import categoryFantasyImg from '../assets/images/category_fantasy_1796826413512.jpg';
import categoryLandscapesImg from '../assets/images/category_landscapes_1796826412005.jpg';
import heroSleepingCatImg from '../assets/images/hero_sleeping_cat_1796826409548.jpg';
import myWorldCottageImg from '../assets/images/my_world_cottage_1796826412144.jpg';
import { CategoryMeta } from '../types';

export const IMAGE_ASSETS = {
  heroSleepingCat: heroSleepingCatImg,
  myWorldCottage: myWorldCottageImg,
  cozyLife: categoryCozyLifeImg,
  cuteAnimals: categoryCuteAnimalsImg,
  landscapes: categoryLandscapesImg,
  fantasy: categoryFantasyImg,
} as const;

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'cozy-life',
    nameKey: 'cat.cozy-life',
    descriptionKey: 'cat.cozy-life.desc',
    image: IMAGE_ASSETS.cozyLife,
    tintBg: '#FBE9E2',
    accentColor: '#D68C72',
  },
  {
    id: 'cute-animals',
    nameKey: 'cat.cute-animals',
    descriptionKey: 'cat.cute-animals.desc',
    image: IMAGE_ASSETS.cuteAnimals,
    tintBg: '#F6E8EC',
    accentColor: '#C97F8E',
  },
  {
    id: 'nature',
    nameKey: 'cat.nature',
    descriptionKey: 'cat.nature.desc',
    tintBg: '#E5EFE3',
    accentColor: '#6D9268',
  },
  {
    id: 'food-drinks',
    nameKey: 'cat.food-drinks',
    descriptionKey: 'cat.food-drinks.desc',
    tintBg: '#FBECE4',
    accentColor: '#C97B5C',
  },
  {
    id: 'landscapes',
    nameKey: 'cat.landscapes',
    descriptionKey: 'cat.landscapes.desc',
    image: IMAGE_ASSETS.landscapes,
    tintBg: '#E6EDF5',
    accentColor: '#6E89AD',
  },
  {
    id: 'anime',
    nameKey: 'cat.anime',
    descriptionKey: 'cat.anime.desc',
    tintBg: '#EFEAF7',
    accentColor: '#8C65B5',
  },
  {
    id: 'mandala',
    nameKey: 'cat.mandala',
    descriptionKey: 'cat.mandala.desc',
    tintBg: '#F2EBF8',
    accentColor: '#8C65B5',
  },
  {
    id: 'fantasy',
    nameKey: 'cat.fantasy',
    descriptionKey: 'cat.fantasy.desc',
    image: IMAGE_ASSETS.fantasy,
    tintBg: '#EAE6F5',
    accentColor: '#7B61B0',
  },
  {
    id: 'romance',
    nameKey: 'cat.romance',
    descriptionKey: 'cat.romance.desc',
    tintBg: '#FAE8E4',
    accentColor: '#D17E73',
  },
  {
    id: 'seasonal',
    nameKey: 'cat.seasonal',
    descriptionKey: 'cat.seasonal.desc',
    tintBg: '#E8EFF2',
    accentColor: '#698599',
  },
  {
    id: 'minimal',
    nameKey: 'cat.minimal',
    descriptionKey: 'cat.minimal.desc',
    tintBg: '#F3ECE1',
    accentColor: '#8B7D6B',
  },
  {
    id: 'flowers',
    nameKey: 'cat.flowers',
    descriptionKey: 'cat.flowers.desc',
    tintBg: '#F4EAF3',
    accentColor: '#A96FA5',
  },
  {
    id: 'architecture',
    nameKey: 'cat.architecture',
    descriptionKey: 'cat.architecture.desc',
    tintBg: '#EEF0E6',
    accentColor: '#7A8C6E',
  },
];
