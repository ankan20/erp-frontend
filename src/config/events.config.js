// Yearly event days with a fixed date. One entry = one theme; its drawings are in
// components/season/art/<id>.jsx and are only downloaded on that day.
// Only days that fall on the same date every year, so there is no list to update. Festivals that move
// (Diwali, Holi, Eid, Durga Puja…) are left out on purpose. Christmas is separate: lib/season.js.
//
//   on      "month-day" (or a list)
//   wish    big line on the loading screen; flag = the paper flags under the navbar (short)
//   line    one sentence under it; {year} is replaced
//   sky     loading screen background, top to bottom; ground = the skyline; ink = text; accent = the wish
//   colors  flags and garland
//   tint    what the app's blue becomes: h / c = hue and strength of headers and buttons,
//           p / pc = the same for pale panels (oklch; c and pc multiply the original strength)
//   motion  fall | rise | fly | burst | twinkle (or a list to mix)
//   garland flag | bulb | heart | leaf | star | dot | kite | stripe | bat
//   scene   loading screen: crane | meadow | river | stage | monument | space | stadium | board | city | sky | haunt
//   dress   what buttons, page backgrounds and page corners wear: one of DRESSES in components/season/dress.js
//   buddy   the character that keeps you company (components/season/buddies); none on days of remembrance
//   heroes  people named on a monument scene (config/heroes.config.js)
//   card    this gender gets a greeting card: { gender, title, text }

export const EVENTS = [
  { id: "new-year", dress: "lights", scene: "city", buddy: "bear", on: "1-1", name: "New Year's Day", wish: "Happy New Year {year}", flag: "Happy New Year",
    line: "A clean site, a fresh drawing, a whole year to build.",
    sky: ["#10294f", "#8a3f6b", "#f59a5b"], ground: "#0b1a35", ink: "#ffffff", accent: "#ffe39a",
    colors: ["#ffc94d", "#f2715a", "#5fc3e4", "#ffffff"], tint: { h: 285, c: 1.1, p: 285, pc: 0.9 }, motion: "burst", garland: "bulb" },
  { id: "youth-day", dress: "marigold", scene: "monument", heroes: ["vivekananda"], on: "1-12", name: "National Youth Day", wish: "Happy Youth Day", flag: "Youth Day",
    line: "Arise, awake, and stop not till the goal is reached.",
    sky: ["#ffc766", "#ff8f3f"], ground: "#a63d0a", ink: "#3b1403", accent: "#7a1f00",
    colors: ["#e8590c", "#ffd166", "#b3360b", "#fff3dc"], tint: { h: 45, c: 1, p: 70, pc: 1 }, motion: "fly", garland: "flag" },
  { id: "netaji-jayanti", dress: "tricolour", scene: "monument", heroes: ["netaji"], on: "1-23", name: "Netaji's Birthday", wish: "Netaji Jayanti", flag: "Jai Hind",
    line: "Kadam kadam badhaye ja. Jai Hind!",
    sky: ["#dfe7cf", "#a9b98a", "#5f7048"], ground: "#2a3520", ink: "#1f2a16", accent: "#7a2a08",
    colors: ["#ff8a1f", "#ffffff", "#138808", "#5f7048"], tint: { h: 125, c: 0.75, p: 110, pc: 0.9 }, motion: "fly", garland: "flag" },
  { id: "girl-child", dress: "blossom", scene: "meadow", buddy: "her", on: ["1-24", "10-11"], name: "Day of the Girl", wish: "Happy Girls' Day", flag: "Girls' Day",
    line: "Swing higher. The sky is not the limit, it is the site.",
    sky: ["#ffe0a3", "#ffb1b8", "#ff87a6"], ground: "#b8325f", ink: "#4a1030", accent: "#a30f4a",
    colors: ["#f0457e", "#ffc53d", "#35b6a5", "#ffffff"], tint: { h: 5, c: 1.15, p: 10, pc: 1 }, motion: "twinkle", garland: "star" },
  { id: "republic-day", dress: "tricolour", scene: "monument", buddy: "tiger", building: "gate", on: "1-26", name: "Republic Day", wish: "Happy Republic Day", flag: "Republic Day",
    line: "We, the people of India.",
    sky: ["#cfe4f7", "#f7fbff", "#ffe7c7"], ground: "#0b1f5c", ink: "#0b1f5c", accent: "#b84a00",
    colors: ["#ff8a1f", "#ffffff", "#138808", "#0b1f5c"], tint: { h: 268, c: 1.25, p: 75, pc: 0.9 }, motion: "fly", garland: "flag" },
  { id: "mother-language-day", dress: "school", scene: "board", buddy: "owl", on: "2-21", name: "Mother Language Day", wish: "Mother Language Day", flag: "Mother Tongue",
    line: "মাতৃভাষা · मातृभाषा · say good morning in yours.",
    sky: ["#17181c", "#43141a", "#a01d20"], ground: "#0a0a0c", ink: "#ffffff", accent: "#ff9d8a",
    colors: ["#c9252b", "#ffffff", "#1f1f24", "#f2b134"], tint: { h: 25, c: 1.15, p: 30, pc: 0.7 }, motion: "rise", garland: "dot" },
  { id: "science-day", dress: "lab", scene: "board", buddy: "robot", on: "2-28", name: "National Science Day", wish: "Happy Science Day", flag: "Science Day",
    line: "Every strong beam began as somebody's question.",
    sky: ["#052436", "#0b5566", "#17907f"], ground: "#031722", ink: "#ecffff", accent: "#8ff5cf",
    colors: ["#2fd0b0", "#7ad7ff", "#ffd166", "#e8fff8"], tint: { h: 200, c: 1, p: 185, pc: 1 }, motion: "rise", garland: "dot" },
  { id: "safety-day", dress: "safety", scene: "crane", buddy: "builder", on: "3-4", name: "National Safety Day", wish: "Safety comes first", flag: "Safety First",
    line: "Helmet on, harness clipped, everybody home by evening.",
    sky: ["#ffdf3d", "#ffbe0b"], ground: "#1c1c1c", ink: "#1c1c1c", accent: "#1c1c1c",
    colors: ["#ffc400", "#1c1c1c", "#ff7a00", "#ffffff"], tint: { h: 80, c: 0.12, p: 95, pc: 1.6 }, motion: "twinkle", garland: "stripe" },
  { id: "womens-day", dress: "blossom", scene: "meadow", buddy: "her", on: "3-8", name: "Women's Day", wish: "Happy Women's Day", flag: "Women's Day",
    line: "To the women who plan it, price it, build it and run it.",
    sky: ["#2f1052", "#5e2380", "#9a4f9f"], ground: "#1c0834", ink: "#ffffff", accent: "#ffdd55",
    colors: ["#ffd43b", "#8e44ad", "#2f9e64", "#ffffff"], tint: { h: 312, c: 1.15, p: 312, pc: 1 }, motion: "fall", garland: "dot",
    card: { gender: "Female", title: "Happy Women's Day", text: "This place stands taller because you are part of it. Thank you for the work people see, and for all the work they don't." } },
  { id: "happiness-day", dress: "smiles", scene: "sky", buddy: "bear", on: "3-20", name: "Day of Happiness", wish: "Keep smiling", flag: "Smile Please",
    line: "One smile, approved without remarks.",
    sky: ["#ffe45c", "#ffc13d", "#ff9447"], ground: "#8f3f00", ink: "#4a2000", accent: "#a33a00",
    colors: ["#ffcb2e", "#ff7a59", "#3fb8af", "#ffffff"], tint: { h: 50, c: 0.95, p: 88, pc: 1.2 }, motion: "rise", garland: "dot" },
  { id: "water-day", dress: "water", scene: "river", buddy: "sprout", on: "3-22", name: "World Water Day", wish: "Happy Water Day", flag: "Save Water",
    line: "Cure the concrete, not the road. Close the tap.",
    sky: ["#d5f3ff", "#7fd0f2", "#1f8fcf"], ground: "#08406b", ink: "#06304f", accent: "#07588f",
    colors: ["#2aa7e0", "#8fdcff", "#0a6ba8", "#ffffff"], tint: { h: 225, c: 1.2, p: 210, pc: 1.3 }, motion: "fall", garland: "dot" },
  { id: "ambedkar-jayanti", dress: "tricolour", scene: "monument", heroes: ["ambedkar"], on: "4-14", name: "Ambedkar Jayanti", wish: "Ambedkar Jayanti", flag: "Jai Bhim",
    line: "Educate, agitate, organise.",
    sky: ["#0a2a6e", "#1f5fc0", "#9ccaf5"], ground: "#061a48", ink: "#ffffff", accent: "#ffffff",
    colors: ["#1f5fc0", "#ffffff", "#ffd23f", "#0a2a6e"], tint: { h: 262, c: 1.3, p: 255, pc: 1.2 }, motion: "rise", garland: "flag" },
  { id: "earth-day", dress: "leaves", scene: "space", buddy: "sprout", on: "4-22", name: "Earth Day", wish: "Happy Earth Day", flag: "Earth Day",
    line: "The one site we can never hand over.",
    sky: ["#04121f", "#0b3a4a", "#1f7a6a"], ground: "#0f4a35", ink: "#ffffff", accent: "#a8f0b0",
    colors: ["#2f9e64", "#3aa6d0", "#a6d96a", "#ffffff"], tint: { h: 160, c: 0.9, p: 165, pc: 1 }, motion: "fall", garland: "leaf" },
  { id: "labour-day", dress: "bricks", scene: "crane", buddy: "builder", on: "5-1", name: "Labour Day", wish: "Happy Labour Day", flag: "Labour Day",
    line: "Every floor stands on somebody's hands.",
    sky: ["#6e1010", "#b32a1e", "#e0683a"], ground: "#3a0808", ink: "#ffffff", accent: "#ffe2a8",
    colors: ["#d7352a", "#ffc53d", "#4a4a4a", "#ffffff"], tint: { h: 28, c: 1.2, p: 40, pc: 0.9 }, motion: "twinkle", garland: "flag" },
  { id: "tea-day", dress: "leaves", scene: "meadow", buddy: "sprout", on: "5-21", name: "International Tea Day", wish: "Happy Tea Day", flag: "Chai Time",
    line: "Every big decision on site was made next to a kettle.",
    sky: ["#e3efc0", "#a9c46c", "#5d8a3c"], ground: "#263f18", ink: "#1f3312", accent: "#5a2a0c",
    colors: ["#6f9b3c", "#c9742e", "#e8d9a8", "#ffffff"], tint: { h: 128, c: 0.9, p: 115, pc: 1 }, motion: "fall", garland: "leaf" },
  { id: "environment-day", dress: "garden", scene: "meadow", buddy: "sprout", on: "6-5", name: "World Environment Day", wish: "Happy Environment Day", flag: "Plant A Tree",
    line: "For everything we raise, let something grow.",
    sky: ["#e9f8c9", "#a5dba0"], ground: "#2b6b35", ink: "#12351c", accent: "#1d6b2f",
    colors: ["#5aa83f", "#c5e86c", "#8a5a33", "#ffffff"], tint: { h: 142, c: 1, p: 130, pc: 1.1 }, motion: "fly", garland: "leaf" },
  { id: "yoga-day", dress: "lotus", scene: "river", buddy: "sprout", on: "6-21", name: "Yoga Day", wish: "Happy Yoga Day", flag: "Yoga Day",
    line: "Breathe in. Breathe out. The inbox can wait one minute.",
    sky: ["#ffd2ad", "#f7c3cf", "#b9d3f2"], ground: "#6a5a9a", ink: "#3a2b5c", accent: "#9c2f66",
    colors: ["#f28aa5", "#8d7bd0", "#ffc48a", "#ffffff"], tint: { h: 295, c: 0.85, p: 340, pc: 0.8 }, motion: "rise", garland: "dot" },
  { id: "ca-doctors-day", dress: "clinic", scene: "board", buddy: "owl", on: "7-1", name: "Doctors' Day and CA Day", wish: "Happy Doctors' and CA Day", flag: "Doctors & CAs",
    line: "To those who keep us healthy, and those who keep our books healthy.",
    sky: ["#0c3436", "#17665c", "#3b9a80"], ground: "#072022", ink: "#ffffff", accent: "#ffe0a0",
    colors: ["#ffcf70", "#2ba084", "#e2504f", "#ffffff"], tint: { h: 178, c: 0.95, p: 175, pc: 1 }, motion: "rise", garland: "dot" },
  { id: "independence-day", dress: "tricolour", scene: "monument", buddy: "tiger", building: "fort", heroes: ["lakshmibai", "tilak", "khudiram", "bhagat", "gandhi", "netaji", "sarojini", "patel", "nehru"], on: "8-15", name: "Independence Day", wish: "Happy Independence Day", flag: "Jai Hind",
    line: "For them, and for the countless others whose names we never learned. Jai Hind!",
    sky: ["#ffb066", "#ffffff", "#8fd096"], ground: "#0b5a1e", ink: "#0b1f5c", accent: "#0b1f5c",
    colors: ["#ff8a1f", "#ffffff", "#138808", "#0b1f5c"], tint: { h: 148, c: 1, p: 65, pc: 1 }, motion: "rise", garland: "kite" },
  { id: "space-day", dress: "space", scene: "space", buddy: "astronaut", on: "8-23", name: "National Space Day", wish: "Happy Space Day", flag: "India On The Moon",
    line: "The farthest site we have ever landed on.",
    sky: ["#05060f", "#141b45", "#3b3d7a"], ground: "#9aa0b5", ink: "#ffffff", accent: "#ffc46b",
    colors: ["#ffb347", "#8ea2ff", "#ffffff", "#3b3d7a"], tint: { h: 278, c: 0.85, p: 275, pc: 0.8 }, motion: "twinkle", garland: "star" },
  { id: "sports-day", dress: "turf", scene: "stadium", buddy: "tiger", on: "8-29", name: "National Sports Day", wish: "Happy Sports Day", flag: "Sports Day",
    line: "Pass the ball, share the goal. For Major Dhyan Chand.",
    sky: ["#0a4d8c", "#1573b8", "#5fb45a"], ground: "#134a1e", ink: "#ffffff", accent: "#ffe45c",
    colors: ["#ff6b35", "#ffd23f", "#1573b8", "#ffffff"], tint: { h: 245, c: 1.25, p: 130, pc: 0.8 }, motion: "fly", garland: "flag" },
  { id: "teachers-day", dress: "school", scene: "board", buddy: "owl", on: "9-5", name: "Teachers' Day", wish: "Happy Teachers' Day", flag: "Teachers' Day",
    line: "Thank the person who first showed you how.",
    sky: ["#26543f", "#183a2b"], ground: "#6e4524", ink: "#f6f4e8", accent: "#ffe680",
    colors: ["#ffe680", "#ff9a8b", "#9ad7f5", "#ffffff"], tint: { h: 158, c: 0.8, p: 110, pc: 0.9 }, motion: "fall", garland: "star" },
  { id: "engineers-day", dress: "drawing", scene: "crane", buddy: "robot", on: "9-15", name: "Engineers' Day", wish: "Happy Engineers' Day", flag: "Engineers' Day",
    line: "First a line on paper. Then a skyline.",
    sky: ["#0d47a1", "#0a2f6e"], ground: "#071f4a", ink: "#ffffff", accent: "#a8dcff",
    colors: ["#8fd0ff", "#ffffff", "#ffb13d", "#2f74d0"], tint: { h: 258, c: 1.35, p: 240, pc: 1.2 }, motion: "twinkle", garland: "stripe" },
  { id: "gandhi-jayanti", dress: "marigold", scene: "monument", heroes: ["gandhi"], ribbons: false, on: "10-2", name: "Gandhi Jayanti", wish: "Gandhi Jayanti", flag: "Bapu",
    line: "Be the change you wish to see.",
    sky: ["#f3ead6", "#d8c49c"], ground: "#6b4a26", ink: "#3d2f1c", accent: "#74430f",
    colors: ["#a8763e", "#f7efdd", "#6f8f5a", "#d9b06a"], tint: { h: 65, c: 0.6, p: 82, pc: 0.9 }, motion: "fly", garland: "dot" },
  { id: "halloween", dress: "haunted", scene: "haunt", buddy: "witch", on: "10-31", name: "Halloween", wish: "Happy Halloween", flag: "Boo! Halloween",
    line: "Beware of ghost entries in the ledger.",
    sky: ["#160a29", "#4a1a55", "#d9540f"], ground: "#0c0518", ink: "#ffffff", accent: "#ffbc5c",
    colors: ["#ff7a1a", "#6b2fa0", "#1c1029", "#9bd13c"], tint: { h: 308, c: 1.05, p: 60, pc: 1 }, motion: "fly", garland: "bat" },
  { id: "childrens-day", dress: "party", scene: "sky", buddy: "bear", on: "11-14", name: "Children's Day", wish: "Happy Children's Day", flag: "Children's Day",
    line: "Every engineer started with a pile of blocks.",
    sky: ["#5cc6f5", "#b8ecff", "#fff0a8"], ground: "#e2574c", ink: "#12314a", accent: "#b81b56",
    colors: ["#f2495c", "#ffc93c", "#3fb8af", "#5b6ee1"], tint: { h: 230, c: 1.15, p: 215, pc: 1.2 }, motion: "rise", garland: "flag" },
  { id: "mens-day", dress: "safety", scene: "city", buddy: "him", on: "11-19", name: "Men's Day", wish: "Happy Men's Day", flag: "Men's Day",
    line: "Ask him how he is. Then ask once more, over tea.",
    sky: ["#0c2434", "#1e5364", "#c98a4b"], ground: "#07161f", ink: "#ffffff", accent: "#ffcc8f",
    colors: ["#e39a4f", "#2c6e7f", "#f4e3c8", "#12303f"], tint: { h: 215, c: 0.75, p: 70, pc: 0.9 }, motion: "rise", garland: "stripe",
    card: { gender: "Male", title: "Happy Men's Day", text: "You carry a lot, mostly without a word. Today put it down for a minute, have your tea hot, and know that it is noticed." } },
  { id: "constitution-day", dress: "tricolour", scene: "monument", heroes: ["ambedkar"], ribbons: false, on: "11-26", name: "Constitution Day", wish: "Constitution Day", flag: "Samvidhan Divas",
    line: "Justice, liberty, equality, fraternity.",
    sky: ["#14224f", "#33427c", "#b98a3e"], ground: "#0b1430", ink: "#ffffff", accent: "#ffe0a0",
    colors: ["#e0b04f", "#14224f", "#ffffff", "#8a2c2c"], tint: { h: 272, c: 0.95, p: 85, pc: 0.9 }, motion: "fall", garland: "star" },
  { id: "energy-day", dress: "power", scene: "city", buddy: "robot", on: "12-14", name: "Energy Conservation Day", wish: "Save energy, shine on", flag: "Lights Off",
    line: "Last one out switches off the lights.",
    sky: ["#0d1f1b", "#1d4a3b", "#d9a52e"], ground: "#071210", ink: "#ffffff", accent: "#ffe27a",
    colors: ["#ffd23f", "#3ecf8e", "#ffffff", "#1d4a3b"], tint: { h: 165, c: 0.95, p: 95, pc: 1 }, motion: "twinkle", garland: "bulb" },
  { id: "new-years-eve", dress: "lights", scene: "city", buddy: "bear", on: "12-31", name: "New Year's Eve", wish: "Goodbye, {year}", flag: "Goodbye {year}",
    line: "Close the books, count the wins, see you next year.",
    sky: ["#070b24", "#23184f", "#5c2a6b"], ground: "#04061a", ink: "#ffffff", accent: "#ffd97a",
    colors: ["#ffd166", "#b388ff", "#5fc3e4", "#ffffff"], tint: { h: 290, c: 1.1, p: 290, pc: 0.9 }, motion: "burst", garland: "bulb" },
];

// The logged-in person's own birthday goes before any other event on the same day. There are three
// themes for each group, and which one a person gets depends on who they are and the year, so people
// see different ones, and a new one next year. `for`: Female, Male, or null = gender not given / other.
// cake = the tiers of the card's cake, bottom to top; text = the message on the card.
const birthday = (key, group, name, more) => ({
  id: `birthday-${key}`, key, for: group, birthday: true, name: "Birthday", theme: name,
  wish: "Happy Birthday", flag: "Happy Birthday", ...more,
});
export const BIRTHDAYS = [
  birthday("garden", "Female", "Rose garden", { dress: "blossom", scene: "meadow", buddy: "sprout",
    line: "In full bloom, one year brighter.", text: "May this year open slowly and beautifully, the way good things do. You make this place warmer just by walking in.",
    sky: ["#ffd9e2", "#ff9fb8", "#d6517f"], ground: "#6d1237", ink: "#5a0f35", accent: "#9c0f48",
    colors: ["#e8386d", "#ffb3c6", "#5fa866", "#ffffff"], cake: ["#e8386d", "#ff8fb0", "#fff0f4"], tint: { h: 0, c: 1.15, p: 0, pc: 1.1 }, motion: "fall", garland: "heart" }),
  birthday("starlight", "Female", "Moon and stars", { dress: "space", scene: "space", buddy: "astronaut",
    line: "The sky turned its lights on for you.", text: "Make a wish, and make it a big one. The stars have cleared their schedule and so have we.",
    sky: ["#1a1147", "#4b2a86", "#c26bb0"], ground: "#0f0a2e", ink: "#ffffff", accent: "#ffe08a",
    colors: ["#ffe08a", "#c9a6ff", "#ff9ecb", "#ffffff"], cake: ["#6a3fb5", "#a678de", "#f6d9ff"], tint: { h: 300, c: 1.1, p: 305, pc: 1 }, motion: "twinkle", garland: "star" }),
  birthday("butterfly", "Female", "Butterflies", { dress: "leaves", scene: "meadow", buddy: "bear",
    line: "New wings, same wonderful you.", text: "Here is to a year that carries you somewhere lovely. Go as far as you like, and come back for cake.",
    sky: ["#c9f5ee", "#8fdcd8", "#b79cf0"], ground: "#3c2a78", ink: "#2c1f5e", accent: "#7a1f8f",
    colors: ["#9b6be0", "#35c2b0", "#ff9a6b", "#ffffff"], cake: ["#35b6a5", "#9be3d6", "#f3e9ff"], tint: { h: 190, c: 1, p: 300, pc: 1 }, motion: "fly", garland: "kite" }),
  birthday("highrise", "Male", "City at night", { dress: "lights", scene: "city", buddy: "robot",
    line: "One more floor on a solid build.", text: "Another storey added, and the foundation is stronger than ever. Take the lift to the top today and enjoy the view.",
    sky: ["#0b1a3a", "#1f4a86", "#f39a3d"], ground: "#060e22", ink: "#ffffff", accent: "#ffd06b",
    colors: ["#ffb13d", "#3d7fd6", "#ffffff", "#0f2a55"], cake: ["#1f4a86", "#3d7fd6", "#ffd06b"], tint: { h: 255, c: 1.3, p: 75, pc: 1 }, motion: "burst", garland: "bulb" }),
  birthday("rocket", "Male", "Lift-off", { dress: "space", scene: "space", buddy: "astronaut",
    line: "All systems go. Another lap around the sun.", text: "You just finished 940 million kilometres around the sun without spilling your tea. Ready for the next lap?",
    sky: ["#0a0c22", "#2b2466", "#ff6b4a"], ground: "#05060f", ink: "#ffffff", accent: "#ffc46b",
    colors: ["#ff6b4a", "#ffc46b", "#7f8cff", "#ffffff"], cake: ["#2b2466", "#ff6b4a", "#ffc46b"], tint: { h: 275, c: 1.05, p: 45, pc: 0.9 }, motion: "twinkle", garland: "star" }),
  birthday("stadium", "Male", "Floodlights", { dress: "turf", scene: "stadium", buddy: "tiger",
    line: "The crowd is up. That one is out of the park!", text: "Another good innings, still not out. Raise the bat, soak up the applause, and keep playing your shots.",
    sky: ["#04252b", "#0d5b4a", "#6cc04a"], ground: "#03181c", ink: "#ffffff", accent: "#fff07a",
    colors: ["#ffd23f", "#e23b3b", "#2fa35a", "#ffffff"], cake: ["#0d5b4a", "#2fa35a", "#fff07a"], tint: { h: 155, c: 1.05, p: 125, pc: 1 }, motion: "burst", garland: "flag" }),
  birthday("marigold", null, "Marigold", { dress: "marigold", scene: "stage", buddy: "bear",
    line: "Another year, another floor.", text: "Another year, another floor added to a life well built. Everyone here is glad you are part of the team.",
    sky: ["#ffd04f", "#ffab52", "#ff7d95"], ground: "#c2255c", ink: "#5a0f35", accent: "#a3104e",
    colors: ["#e8386d", "#0b9ba5", "#ffc53d", "#ffffff"], cake: ["#e8386d", "#0b9ba5", "#ffe08a"], tint: { h: 2, c: 1.15, p: 60, pc: 1.1 }, motion: "fall", garland: "flag" }),
  birthday("balloon", null, "Hot-air balloon", { dress: "sky", scene: "sky", buddy: "bear",
    line: "Up you go. The view is better from here.", text: "Light winds, clear sky, nothing urgent on the horizon. We ordered this weather especially for you.",
    sky: ["#7fd3ff", "#cdefff", "#ffe6b0"], ground: "#2a6a8f", ink: "#0d3550", accent: "#b03a10",
    colors: ["#ff7043", "#ffca3a", "#1f9d94", "#5b8def"], cake: ["#ff7043", "#ffca3a", "#ffffff"], tint: { h: 228, c: 1.15, p: 60, pc: 1 }, motion: "rise", garland: "dot" }),
  birthday("carnival", null, "Funfair", { dress: "party", scene: "stage", buddy: "bear",
    line: "Free rides all day. You are the main act.", text: "Round and round the year goes, and you are still the best part of the fair. Have the first slice, and the second.",
    sky: ["#231052", "#7a1f7a", "#ff7a4f"], ground: "#16083a", ink: "#ffffff", accent: "#ffe27a",
    colors: ["#ffd23f", "#ff5d8f", "#3ed6c5", "#ffffff"], cake: ["#7a1f7a", "#ff5d8f", "#ffd23f"], tint: { h: 325, c: 1.1, p: 330, pc: 0.9 }, motion: "burst", garland: "bulb" }),
];

/** Same person and year → same theme; different people → different ones. */
export function birthdayFor(gender, userId, year) {
  const group = ["Female", "Male"].includes(gender) ? gender : null;
  const mine = BIRTHDAYS.filter((b) => b.for === group);
  let h = 2166136261;
  for (const ch of `${year}#${userId ?? ""}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return mine[((h ^ (h >>> 13)) >>> 0) % mine.length];
}

const byDay = {};
for (const e of EVENTS) for (const d of [e.on].flat()) byDay[d] = e;
/** "10-31" → its event */
export const eventOn = (day) => byDay[day] || null;
