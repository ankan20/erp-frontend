import {
  Baby, Cake, CupSoda, Droplets, Lightbulb, Moon, Smile, Trophy, Flag, FlaskConical, GraduationCap, Hammer, HardHat, Heart, Languages, Leaf,
  PartyPopper, Plane, Ruler, Rocket, Scale, Sparkles, Sprout, Star, Stethoscope, Coffee, Flower, Flower2, Glasses,
} from "lucide-react";

const Pumpkin = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 7V3.5l2.5-1M12 7C6 4.5 2.5 8 2.5 13.5S6 22 12 21c6 1 9.5-2 9.5-7.5S18 4.5 12 7z" />
    <path d="M7 12l1.5-2 1.5 2zM14 12l1.5-2 1.5 2zM7 16l2.5 1.5L12 16l2.5 1.5L17 16" strokeWidth="1.7" />
  </svg>
);

/** Navbar icon of each day. */
const EVENT_ICONS = {
  halloween: Pumpkin, "new-year": PartyPopper, "new-years-eve": Sparkles, "youth-day": Rocket, "girl-child": Star,
  "republic-day": Plane, "independence-day": Flag, "valentines-day": Heart, "mother-language-day": Languages,
  "science-day": FlaskConical, "safety-day": HardHat, "womens-day": Flower2, "earth-day": Leaf, "labour-day": Hammer,
  "environment-day": Sprout, "yoga-day": Flower, "ca-doctors-day": Stethoscope, "teachers-day": GraduationCap,
  "engineers-day": Ruler, "gandhi-jayanti": Glasses, "childrens-day": Baby, "mens-day": Coffee, "constitution-day": Scale,
  "happiness-day": Smile, "water-day": Droplets, "tea-day": CupSoda, "space-day": Moon, "sports-day": Trophy, "energy-day": Lightbulb,
};
export const iconOf = (event) => (event.birthday ? Cake : EVENT_ICONS[event.id] || PartyPopper);
