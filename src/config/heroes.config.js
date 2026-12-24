// Portraits for the national days, kept in the app. Sources and licences: public/assets/heroes/CREDITS.md
const person = (file, name) => ({ src: `/assets/heroes/${file}.webp`, name });
export const HEROES = {
  lakshmibai: person("lakshmibai", "Rani Lakshmibai"),
  tilak: person("tilak", "Lokmanya Tilak"),
  khudiram: person("khudiram", "Khudiram Bose"),
  bhagat: person("bhagat", "Bhagat Singh"),
  gandhi: person("gandhi", "Mahatma Gandhi"),
  netaji: person("netaji", "Netaji"),
  sarojini: person("sarojini", "Sarojini Naidu"),
  patel: person("patel", "Sardar Patel"),
  nehru: person("nehru", "Jawaharlal Nehru"),
  ambedkar: person("ambedkar", "Dr. B. R. Ambedkar"),
  vivekananda: person("vivekananda", "Swami Vivekananda"),
};
