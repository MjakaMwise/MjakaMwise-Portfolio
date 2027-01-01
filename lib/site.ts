import type { StaticImageData } from "next/image";
import chemLab from "@/app/assets/builds/chem-lab.jpg";
import president from "@/app/assets/builds/president.jpg";
import snake from "@/app/assets/builds/snake.jpg";
import study from "@/app/assets/builds/study.jpg";
import centvisorShot from "@/app/assets/tiles/centvisor.jpg";
import felixShot from "@/app/assets/tiles/felix.jpg";
import jsecurityShot from "@/app/assets/tiles/jsecurity.jpg";
import nilatextShot from "@/app/assets/tiles/nilatext.jpg";
import afya from "@/app/assets/work/afya.jpg";
import arm from "@/app/assets/work/arm.jpg";
import fahamu from "@/app/assets/work/fahamu.jpg";
import home from "@/app/assets/work/home/open-day-still.jpg";
import simlab from "@/app/assets/work/simlab.jpg";

/** Everything personal on the site lives in this file. */
export const site = {
  name: "Marshall Israel",
  handle: "MjakaMwise",
  role: "Full-stack developer",
  location: "Nairobi, Kenya",
  description:
    "Marshall Israel (MjakaMwise) is a full-stack developer in Nairobi who builds web apps, 3D scenes and robots.",
};

/** Leave a value empty and its link is hidden across the site. */
export const links = {
  github: "https://github.com/MjakaMwise",
  email: "",
  linkedin: "",
  instagram: "",
  whatsapp: "", // e.g. https://wa.me/2547XXXXXXXX
};

/**
 * The cover's line, "I build web apps, 3D scenes and the occasional robot", is also the contents
 * page of the work: it comes round three times, and each time one phrase of it is lit. The work
 * is told from the end of the line back to its start, in the order of `actOrder`.
 */
export const acts = {
  web: {
    phrase: "web apps",
    title: "Web apps",
    lead: "And the everyday work: websites built for clients, tools I made for myself, and apps about life in Kenya.",
  },
  space: {
    phrase: "3D scenes",
    title: "3D scenes",
    lead: "Next, a screen with depth: a room you can reach into from your phone.",
  },
  robot: {
    phrase: "the occasional robot",
    title: "The occasional robot",
    lead: "Start where the code leaves the screen.",
  },
};

export type Act = keyof typeof acts;
export const actOrder: Act[] = ["robot", "space", "web"];

/**
 * The headings of the full list at /projects, in the order they come on that page. Every project,
 * build and entry below names the one it belongs under.
 */
export const groups = {
  machines: { title: "Robots, vision and 3D", lead: "Code that moves something, or watches a hand move." },
  learning: { title: "Learning and civics", lead: "For classrooms, revision and knowing how the country is run." },
  health: { title: "Health", lead: "Clinics, wards and the queue outside them." },
  money: { title: "Money", lead: "Sending it, and reading the markets." },
  business: { title: "Running a business", lead: "Stock, staff, customers and the till." },
  sites: { title: "Websites", lead: "For a company, an organisation or one person." },
  small: { title: "Small tools and games", lead: "Made to scratch an itch, or for the fun of it." },
};

export type Group = keyof typeof groups;

export type Project = {
  id: string;
  act: Act;
  /** Its heading on the full list, and what sort of thing it is, in a word or two. */
  group: Group;
  kind: string;
  title: string;
  summary: string;
  tech: string[];
  image: StaticImageData;
  alt: string;
  /** Phone screenshots are shown whole instead of cropped to fill. */
  phone?: boolean;
  live?: string;
  code: string;
  /** The id of its figure under "Taken apart", if it has one. */
  teardown?: string;
};

export const projects: Project[] = [
  {
    id: "fahamu-kenya",
    act: "web",
    group: "learning",
    kind: "Web app",
    title: "Fahamu Kenya",
    summary:
      "Who governs you, and what are they paid? Fahamu maps Kenya’s government from the President to the village elder: all 47 counties, 349 MPs, official salary figures, the constitution, and a quiz to test what you learned.",
    tech: ["React", "TypeScript", "Tailwind CSS", "TanStack Query"],
    image: fahamu,
    alt: "Fahamu Kenya home page with the headline Know Who Governs You",
    live: "https://fahamu-kenya.vercel.app",
    code: "https://github.com/MjakaMwise/Fahamu-Kenya",
  },
  {
    id: "simlab-kenya",
    act: "web",
    group: "sites",
    kind: "Website",
    title: "SIM-Lab Kenya",
    summary:
      "The website for a Mombasa science lab that gets students out of the textbook and into hands-on STEM programmes.",
    tech: ["React", "TypeScript", "Express", "PostgreSQL"],
    image: simlab,
    alt: "SIM-Lab Kenya home page over a photo of students in a workshop",
    live: "https://simlab-kenya.vercel.app",
    code: "https://github.com/MjakaMwise/SimlabKenya",
  },
  {
    id: "afya-pochi",
    act: "web",
    group: "health",
    kind: "Prototype",
    title: "Afya Pochi",
    summary:
      "An interactive prototype where families earn points for vaccines and check-ups, then spend them on healthcare. Parents and clinic staff each get their own portal.",
    tech: ["React", "TypeScript", "Zustand"],
    image: afya,
    alt: "Afya Pochi parent app showing a wellness points balance and family health score",
    phone: true,
    live: "https://afya-pochi.vercel.app",
    code: "https://github.com/MjakaMwise/Afya-Pochi",
  },
  {
    id: "robotic-arm",
    act: "robot",
    group: "machines",
    kind: "Firmware and simulator",
    title: "Robotic arm",
    summary:
      "Give it a point in space and it works out the joint angles to get there. Arduino firmware for a two-joint arm, plus a simulator that runs in the browser.",
    tech: ["Arduino", "C++", "Inverse kinematics"],
    image: arm,
    alt: "Browser simulator showing a two-joint arm reaching a target with live angle readouts",
    code: "https://github.com/MjakaMwise/robotic-arm-ik-arduino",
    teardown: "teardown-two-joint-arm",
  },
  {
    id: "smart-home",
    act: "space",
    group: "machines",
    kind: "3D scene",
    title: "3D smart home",
    summary:
      "A living room you control from your phone. Draw the curtains, spin the fan or kill the lights, and the 3D scene on your computer follows in real time.",
    tech: ["Three.js", "Firebase", "JavaScript"],
    image: home,
    alt: "3D living room with marigold walls, a white sofa under a window with blue curtains, a blue rug, a ceiling fan and a lamp",
    code: "https://github.com/MjakaMwise/Smart-Home-Three-JS-Project",
  },
];

/** The two arms as models that take themselves apart, shown between the robot and the bench. */
export const teardown = {
  label: "Two arms, down to the servo gears",
  title: "Taken apart",
  lead: "Both arms again, as 3D models built from their own code. Each one walks round the machine, names its parts, draws the maths it solves, opens a servo and pulls the arm to pieces.",
  hint: "Drag a picture to look round it",
};

export type Teardown = {
  id: string;
  /** Its files in public/teardown/, without the ending. */
  file: string;
  kind: string;
  title: string;
  /** The title of the page the picture is. */
  frameTitle: string;
  summary: string;
  /** What is real and what is drawn. Nothing in the picture says it is a model, so this has to. */
  note: string;
  alt: string;
  code: string;
};

export const teardowns: Teardown[] = [
  {
    id: "teardown-two-joint-arm",
    file: "two-joint-arm",
    kind: "Robotic arm · Arduino",
    title: "Two-joint arm",
    frameTitle: "Two-joint arm on inverse kinematics, taken apart",
    summary: "The arm from the act above. It runs the sketch\u2019s own loop through its five waypoints, and marks where the sketch lands the tip.",
    note: "A model built from the arm\u2019s sketch, not a recording of the arm. The links are the sketch\u2019s 120 and 90 mm, the rest of the build is generic, and it moves in real time. Red tags mark where the sketch, as written, lands off its target.",
    alt: "3D model of a two-joint arm on a stand, with its parts named",
    code: "https://github.com/MjakaMwise/robotic-arm-ik-arduino",
  },
  {
    id: "teardown-bluetooth-arm",
    file: "bluetooth-arm",
    kind: "Robotic arm · ESP32",
    title: "Bluetooth arm",
    frameTitle: "Bluetooth robotic arm, taken apart",
    summary: "Three joints and a gripper on an ESP32. It is sent command lines in the firmware\u2019s own format, and one of them is out of reach.",
    note: "A model built from the arm\u2019s firmware, not a recording of the arm. The link lengths are the sketch\u2019s default 5 cm, the parts are generic, and the moves play at a fifth of real speed.",
    alt: "3D model of a three-joint arm with a gripper beside its ESP32 board, with its parts named",
    code: "https://github.com/MjakaMwise/PLATIC-WASTE-SORTING-ROBOTIC-ARM",
  },
];

/**
 * The projects shown as tiles on the home page, in this order: websites built for clients first,
 * then tools, then the rest. An id is that of a project, a build or an entry below. To feature
 * another, add its id here; a tile with no picture gets its name on a coloured face.
 */
export const tiles = {
  order: [
    "jsecurity",
    "centvisor",
    "felix-malombe",
    "simlab-kenya",
    "greenfusion",
    "bahari-studio",
    "nilatext",
    "hand-mouse",
    "ssh-setup",
    "sambaza",
    "fahamu-kenya",
    "afya-pochi",
  ],
  /** Where the client websites end and the tools end, for the labels on the tiles. */
  hint: "Point at a tile, or scroll: the dots draw what it was made with",
};

/** Screenshots for tiles whose entry has none of its own, and what each shows. */
export const shots: Record<string, { image: StaticImageData; alt: string }> = {
  jsecurity: { image: jsecurityShot, alt: "JSecurity home page on dark navy: the headline Protect what matters most above figures for clients, response time and years" },
  centvisor: { image: centvisorShot, alt: "Centvisor Consulting home page: the words Clarity, Structure, Foresight beside a photo of a meeting" },
  "felix-malombe": { image: felixShot, alt: "Felix Malombe\u2019s home page: his name and the line Education leadership for a changing Africa beside his portrait" },
  nilatext: { image: nilatextShot, alt: "Nilatext school portal home page: Your school day, in one place, beside a ring of icons for timetables and attendance" },
};

/** The smaller builds, with a picture or a drawing each. */
export type Build = {
  id: string;
  /** Its heading on the full list. */
  group: Group;
  /** What sort of thing it is, in a word or two. */
  kind: string;
  title: string;
  summary: string;
  tech: string[];
  /** A screenshot, or else the name of one of the drawings in BenchArt.tsx. */
  image?: StaticImageData;
  art?: "hand" | "arm" | "terminal";
  alt: string;
  /** The part of a screenshot to keep when its frame isn't the picture's shape. The top, if unsaid. */
  keep?: "center" | "left";
  /** Somewhere to try it, and what to call the link. */
  live?: string;
  liveLabel?: string;
  code: string;
  /** The id of its figure under "Taken apart", if it has one. */
  teardown?: string;
};

export const builds: Build[] = [
  {
    id: "chemistry-lab",
    group: "learning",
    kind: "Web app",
    title: "Virtual Chemistry Lab",
    summary:
      "A chemistry bench in the browser. Bring two reagents together and it shows what a real lab would: the equation, the pH, what you’d see and the safety warnings. It has guided experiments, timed challenges and a free sandbox.",
    tech: ["React", "TypeScript", "Zustand", "PWA"],
    image: chemLab,
    keep: "left",
    alt: "Virtual lab bench after mixing lead nitrate and potassium iodide: two beakers of products, with the equation and a pH gauge below them",
    code: "https://github.com/MjakaMwise/SImlabVirtualLab",
  },
  {
    id: "president-for-a-day",
    group: "learning",
    kind: "Game",
    title: "President for a Day",
    summary:
      "You run Kenya’s blue economy for a day. Twenty decisions about fishing, tourism, oil, plastic and coral reefs each move four meters: Economy, People, Health and Ecology. A card then explains what your choice does in the real world.",
    tech: ["React", "TypeScript", "Vite", "Vitest"],
    image: president,
    alt: "The game’s first decision, about overfishing along the Mombasa coast, with three options and four meters",
    code: "https://github.com/MjakaMwise/Blue-Economy-Presidential-Decision-Game",
  },
  {
    id: "hand-mouse",
    group: "machines",
    kind: "Computer vision",
    title: "Hand-gesture mouse",
    summary:
      "Work your computer with a hand in front of the webcam: point to move, pinch to click, thumbs-up to scroll. Python with MediaPipe, plus a Rust version that needs no Python. It started from Harishkumar’s open-source Virtual-Mouse.",
    tech: ["Python", "MediaPipe", "OpenCV", "Rust"],
    art: "hand",
    alt: "Drawing of a hand as the tracker sees it: 21 points joined by lines, with the index fingertip moving the pointer and a pinch making a click",
    code: "https://github.com/MjakaMwise/Hand-Gesture-Mouse-Controller",
  },
  {
    id: "bluetooth-arm",
    group: "machines",
    kind: "Robot firmware",
    title: "Bluetooth arm",
    summary:
      "The start of a plastic-sorting robot: ESP32 firmware for an arm with three joints and a gripper. Send it a point over Bluetooth and it works out the joint angles, then glides there.",
    tech: ["ESP32", "C++", "Bluetooth", "Inverse kinematics"],
    art: "arm",
    alt: "Side view of a three-joint arm reaching the point it was sent, with the command and the angles the firmware works out",
    code: "https://github.com/MjakaMwise/PLATIC-WASTE-SORTING-ROBOTIC-ARM",
    teardown: "teardown-bluetooth-arm",
  },
  {
    id: "study-companion",
    group: "learning",
    kind: "Study aid",
    title: "IAR 600 Study Companion",
    summary:
      "Revision for an industrial automation and robotics course: 91 flashcards on a spaced-repetition schedule, quizzes, and a converter between decimal, binary and hexadecimal. Progress is kept in the browser.",
    tech: ["React", "TypeScript", "Tailwind CSS"],
    image: study,
    alt: "Study dashboard showing flashcards mastered, quiz average, study time and the course modules",
    code: "https://github.com/MjakaMwise/IAR",
  },
  {
    id: "ssh-setup",
    group: "small",
    kind: "Command line",
    title: "ssh-setup",
    summary:
      "A menu that sets up SSH keys from end to end: make a key on your computer, paste it on the server, and never edit authorized_keys by hand. It keeps a dated copy of the file before every change.",
    tech: ["Bash", "OpenSSH"],
    art: "terminal",
    alt: "Terminal showing the tool’s client menu: generate a new SSH key, list existing keys, or go back",
    code: "https://github.com/MjakaMwise/ssh-setup",
  },
  {
    id: "snake",
    group: "small",
    kind: "Game",
    title: "Snake",
    summary:
      "The classic, in plain HTML, CSS and JavaScript with nothing to install. It speeds up as the snake grows, keeps your best score, and takes swipes on a phone.",
    tech: ["JavaScript", "Canvas", "CSS"],
    image: snake,
    keep: "center",
    alt: "Snake game in play: a green snake eight squares long heading for a red square, with the score above the board",
    live: "https://mjakamwise.github.io/VJSnake-Game/",
    liveLabel: "Play it",
    code: "https://github.com/MjakaMwise/VJSnake-Game",
  },
];

/**
 * The rest of the work, which is only on the full list at /projects: a line each, and no picture.
 * Leave `code` out where the repository is private, and the entry says that it is. The summary
 * says plainly how far a thing has got, so screens with no back end are called screens.
 */
export type Entry = {
  id: string;
  group: Group;
  /** What sort of thing it is, in a word or two. */
  kind: string;
  title: string;
  summary: string;
  tech: string[];
  /** Somewhere to try it, and what to call the link. */
  live?: string;
  liveLabel?: string;
  code?: string;
};

export const more: Entry[] = [
  {
    id: "sign-language",
    group: "machines",
    kind: "Computer vision",
    title: "Sign-language interpreter",
    summary:
      "Hold a hand up to the webcam and the page names its shape. MediaPipe finds the hand’s 21 points, and rules about which fingers are up tell eight shapes apart so far, among them the ASL letters A, L, V, W and Y.",
    tech: ["React", "TypeScript", "MediaPipe"],
  },
  {
    id: "nilatext",
    group: "learning",
    kind: "School system",
    title: "Nilatext school portal",
    summary:
      "A school’s records in one place: classes, attendance, marks, reports and fee records. Teachers, parents and students join by invitation and see only what is theirs, and it is the database that enforces that, not the page. It has tests.",
    tech: ["React", "Supabase", "PostgreSQL", "Tailwind CSS"],
    live: "https://nila-next.vercel.app",
    code: "https://github.com/MjakaMwise/NilaNext",
  },
  {
    id: "simlab-platform",
    group: "learning",
    kind: "School platform",
    title: "SIM-Lab STEM platform",
    summary:
      "SIM-Lab with a sign-in. Students register and wait to be approved; then admins, teachers, staff, students and parents each get a dashboard of their own, with lessons, badges and messages.",
    tech: ["Next.js", "TypeScript", "Supabase", "Tailwind CSS"],
    code: "https://github.com/MjakaMwise/Simlab2.1",
  },
  {
    id: "course-finder",
    group: "learning",
    kind: "Web app",
    title: "Course finder",
    summary:
      "Type in your KCSE grades and see which university courses you meet the requirements for, then save the ones you like. Supabase functions do the matching and load the course data. A third function takes payment through M-Pesa: it is written, but the pay button doesn’t call it yet.",
    tech: ["React", "TypeScript", "Supabase", "M-Pesa API"],
  },
  {
    id: "coursra",
    group: "learning",
    kind: "Course",
    title: "Coursra",
    summary:
      "Two courses to work through: JavaScript from zero, and Rust for people who already know JavaScript. Each has twenty chapters with objectives, an exercise with hints and a solution, and a three-question quiz. Your progress isn’t kept yet: the figures on the dashboard are fixed.",
    tech: ["TanStack Start", "React", "TypeScript", "Tailwind CSS"],
  },
  {
    id: "hospital",
    group: "health",
    kind: "Hospital system",
    title: "Hospital, ambulance and queue",
    summary:
      "Three systems behind one sign-in: a hospital with wards, a lab, a pharmacy, surgery and billing; ambulance dispatch and fleet; and a patient queue with a display board. The database is built, with triggers that keep stock, bills and queues in step, but the screens don’t read from it yet: they show sample data.",
    tech: ["React", "TypeScript", "Supabase", "PostgreSQL"],
    code: "https://github.com/MjakaMwise/Hospital-Managment-System",
  },
  {
    id: "pharmacy",
    group: "health",
    kind: "Front end",
    title: "Pharmacy management",
    summary:
      "Screens for running a pharmacy: the drug catalogue, stock and expiry dates, prescriptions and refill reminders, sales, insurance claims, purchase orders and controlled substances. In one of its two versions, sign-in and profiles are wired to Supabase. Everything else shows sample data.",
    tech: ["React", "TypeScript", "Supabase", "Recharts"],
  },
  {
    id: "pesa",
    group: "money",
    kind: "Web app",
    title: "Pesa",
    summary:
      "A mobile-money wallet. Set a PIN, then find someone by name, phone number or QR code and send them money, top up, withdraw and keep the receipt. Account tiers set daily limits, and notifications arrive live. The transfers are real database transactions, but no bank is connected, so the money isn’t real.",
    tech: ["TanStack Start", "TypeScript", "Supabase", "Zustand"],
  },
  {
    id: "signal-bot",
    group: "money",
    kind: "Telegram bot",
    title: "Forex signal bot",
    summary:
      "Ask it about a currency pair and it answers BUY, SELL or HOLD. Indicators such as RSI, MACD and Bollinger Bands each cast a vote on live prices, and the reply says how many of them agree. It can also send signals on a timer.",
    tech: ["Python", "Telegram", "pandas"],
  },
  {
    id: "trading-screens",
    group: "money",
    kind: "Front end",
    title: "Trading screens",
    summary:
      "The front end of a trading platform: markets, a trade ticket, a cashier and analytics. Prices tick live over Deriv’s WebSocket API; accounts and trades are sample data.",
    tech: ["React", "TypeScript", "WebSocket", "Recharts"],
  },
  {
    id: "forex-course",
    group: "money",
    kind: "Course",
    title: "Forex course",
    summary:
      "A beginner’s course in trading, in two parts: a guide set like a printed book, and a study app with ten sections, a quiz on each, notes, scores and badges to earn.",
    tech: ["React", "TypeScript", "Supabase"],
  },
  {
    id: "loyalty-points",
    group: "business",
    kind: "Shop system",
    title: "Loyalty points",
    summary:
      "Staff enter a purchase against a customer’s phone number, and the customer earns points to spend later. It handles several stores, staff roles from admin to viewer, and reports. There are two versions: the public one on Firebase, and a later one on Supabase.",
    tech: ["React", "TypeScript", "Firebase", "Supabase"],
    code: "https://github.com/MjakaMwise/SimpleStoreManagementSytem",
  },
  {
    id: "minimart-pos",
    group: "business",
    kind: "Phone app",
    title: "MiniMart POS",
    summary:
      "A till for a small shop, on a phone: ring up sales, record deliveries from suppliers and watch the stock, with a warning when something runs low. Everything is kept in a database on the phone, with no server. In English, Spanish and French.",
    tech: ["React Native", "Expo", "WatermelonDB", "TypeScript"],
    code: "https://github.com/MjakaMwise/MiniPOS",
  },
  {
    id: "customize",
    group: "business",
    kind: "Shop and server",
    title: "Customize",
    summary:
      "A showroom for flowers and house plants. Photograph your room, tap something you know the size of, and see a plant standing there at its true height before you buy. A Rust server keeps accounts, a shop admin and demo orders, and ranks the catalogue by what you have looked at. An Android wrapper puts it on a phone.",
    tech: ["Rust", "axum", "PostgreSQL", "JavaScript", "Android"],
    code: "https://github.com/MjakaMwise/project_alpha",
  },
  {
    id: "hr",
    group: "business",
    kind: "Front end",
    title: "HR management",
    summary:
      "Eighteen screens for a people team: employee records, recruitment, attendance, payroll, performance, training, benefits, discipline and exits, plus a self-service page for staff. A front end only, on sample data.",
    tech: ["React", "TypeScript", "Recharts"],
  },
  {
    id: "loans",
    group: "business",
    kind: "Front end",
    title: "Loan management",
    summary:
      "A loan from start to finish, in screens: products, applications, credit assessment, disbursement, repayments, collateral and bad loans. A front end only, on sample data.",
    tech: ["React", "TypeScript", "Recharts"],
  },
  {
    id: "stylehub",
    group: "business",
    kind: "Social shop",
    title: "StyleHub",
    summary:
      "An Instagram-style feed where every post is an outfit, and a post opens into a list of its pieces with their sellers and prices. Sign-in, profiles, follows, likes and comments are real: they live in Supabase behind row-level rules, and likes and comments show up live. The Create button leads nowhere yet, and the stories and suggestions are sample data.",
    tech: ["React", "TypeScript", "Supabase", "TanStack Query"],
  },
  {
    id: "retailhub",
    group: "business",
    kind: "Front end",
    title: "RetailHub",
    summary:
      "Screens for a chain of shops. The admin gets a dashboard, a list of stores and a page for each one; the cashier gets a till with a cart, a discount and a customer to ring the sale up to. A front end only, on sample data: the sign-in lets anyone through, and most of the menu names pages that aren’t built.",
    tech: ["React", "TypeScript", "Recharts", "Motion"],
  },
  {
    id: "shop-fronts",
    group: "business",
    kind: "Front end",
    title: "Two shop fronts",
    summary:
      "Two online shops, built as far as the checkout button. One sells sportswear, with collections and new arrivals. The other sells gadgets and accessories, with a gallery, colours and sizes on each product page. Both carts add up; neither takes payment, and each shop has eight sample products.",
    tech: ["React", "TypeScript", "Tailwind CSS", "Motion"],
  },
  {
    id: "sales-dashboard",
    group: "business",
    kind: "Front end",
    title: "Sales dashboard",
    summary:
      "One screen: tiles for income, orders, profit and expenses, a chart, the top product, a list of customers and a table of transactions, in light or dark. The numbers are fixed samples and nothing is connected.",
    tech: ["React", "TypeScript", "Recharts"],
  },
  {
    id: "jsecurity",
    group: "sites",
    kind: "Company site",
    title: "JSecurity",
    summary:
      "A security company’s site that opens like a control room starting up, with a CCTV animation, services, a blog and reviews. Behind it is an admin for all of that, with staff roles, two-step sign-in and an audit log. The repository is the front end: without its API it runs on sample data.",
    tech: ["React", "TypeScript", "TanStack Query", "anime.js"],
    live: "https://j-security.vercel.app",
    code: "https://github.com/MjakaMwise/JSecurity",
  },
  {
    id: "felix-malombe",
    group: "sites",
    kind: "Personal site",
    title: "Felix Malombe",
    summary:
      "Five pages for an education leader and speaker, in plain HTML and CSS with no framework. nginx serves it from a Docker container, and one script moves it to a new domain, then checks the DNS and the certificate.",
    tech: ["HTML", "CSS", "Docker", "nginx"],
    live: "https://felix-portfolio-bay.vercel.app/Felix-Portfolio/",
    code: "https://github.com/MjakaMwise/Felix-Malombe-Portfolios",
  },
  {
    id: "nurturing-stars",
    group: "sites",
    kind: "Organisation site",
    title: "Nurturing Stars",
    summary:
      "A site for a community organisation in Mombasa that mentors young people: its mission, its vision and its leaders, in cards that move. The same repository holds a slide show that introduces robotics.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "Motion"],
    code: "https://github.com/MjakaMwise/Nurturing-Stars-Organisation-Website-NSO-",
  },
  {
    id: "bahari-studio",
    group: "sites",
    kind: "Landing page",
    title: "Bahari Studio",
    summary:
      "A landing page for an art studio that blends Swahili coastal heritage with modern design. Its pictures drift past at different depths, and you can scroll with your hand: raise a finger to the webcam to go up, close your fist to go down.",
    tech: ["Next.js", "Tailwind CSS", "Motion", "MediaPipe"],
    code: "https://github.com/MjakaMwise/Bahari-studio",
  },
  {
    id: "greenfusion",
    group: "sites",
    kind: "Company site",
    title: "Greenfusion Technologies",
    summary:
      "A site for a Kenyan company that works in water, power and building: borehole drilling, water pumps, solar, generators, swimming pools and construction. Each of the six has a page of its own, beside pages for its projects, its story and how to reach it.",
    tech: ["React", "TypeScript", "Tailwind CSS", "Vite"],
  },
  {
    id: "rodge-auto",
    group: "sites",
    kind: "Company site",
    title: "Rodge Auto & Paints",
    summary:
      "A site for a transport and auto business in Kenya: moving goods within Nairobi and upcountry, door-to-door delivery and car painting. Five pages: home, what it does, what it charges, who it is and how to reach it.",
    tech: ["React", "TypeScript", "Tailwind CSS", "Motion"],
  },
  {
    id: "centvisor",
    group: "sites",
    kind: "Company site",
    title: "Centvisor Consulting",
    summary:
      "A site for a financial consultancy in Nairobi. Its six services, from bookkeeping and audit to tax and growth strategy, each get a page of their own, and all six pages are drawn from one data file.",
    tech: ["TanStack Start", "React", "TypeScript", "Tailwind CSS"],
    live: "https://centvisor.vercel.app",
  },
  {
    id: "little-lillies",
    group: "sites",
    kind: "School site",
    title: "Mahogany Little Lillies Academy",
    summary:
      "A site for a daycare and school in Mombasa that takes children from playgroup to Grade 3. Four pages: home, the school’s story, its programmes and how to reach it, with a map and a WhatsApp button that stays in the corner of every page.",
    tech: ["React", "TypeScript", "Tailwind CSS", "Vite"],
  },
  {
    id: "this-site",
    group: "sites",
    kind: "Portfolio",
    title: "This site",
    summary:
      "The site you are on. Its home page is a story told by scrolling: scenes pin to the window and play as you go, and the portrait on the cover is drawn in dots that fly apart. Ask your device for less motion and it becomes a plain page with the same words. Two earlier versions are kept as well, and one of them opens on a grid of pixels fed by your webcam.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "Motion", "Three.js"],
    code: "https://github.com/MjakaMwise/MjakaMwise-Portfolio",
  },
  {
    id: "nale",
    group: "small",
    kind: "Chat",
    title: "Nale",
    summary:
      "One chat room for everybody. Open the page, pick a name and write, and every message appears on all screens at once. A plain web page on Firebase with no accounts, and tests for the chat and for its database rules.",
    tech: ["JavaScript", "Firebase", "Playwright"],
    live: "https://mjakamwise.github.io/Nale/",
    liveLabel: "Open it",
    code: "https://github.com/MjakaMwise/Nale",
  },
  {
    id: "sambaza",
    group: "small",
    kind: "Desktop tool",
    title: "Sambaza",
    summary:
      "Shows your screen on another device. A small Python program streams it over your network behind a password it makes up each time, and gives a code for opening the stream from a TV.",
    tech: ["Python", "PyAutoGUI", "CustomTkinter"],
    code: "https://github.com/MjakaMwise/Sambaza",
  },
  {
    id: "top-51",
    group: "small",
    kind: "Joke page",
    title: "Top 51 Guinness World Records",
    summary:
      "Fifty world records told very seriously, and a fifty-first that is in no book. One HTML file, with a loading show you can skip. It has nothing to do with Guinness World Records.",
    tech: ["HTML", "CSS", "JavaScript"],
    live: "https://mjakamwise.github.io/thekenyanguinnesworldrecord/",
    liveLabel: "Read it",
    code: "https://github.com/MjakaMwise/thekenyanguinnesworldrecord",
  },
  {
    id: "amal-huai",
    group: "small",
    kind: "AI assistant",
    title: "Amal Huai",
    summary:
      "A chat assistant with a name and a manner of its own. A Supabase function passes the conversation to a Gemini model and streams the answer back. Conversations are saved in your browser, and the page installs like an app.",
    tech: ["React", "TypeScript", "Supabase", "Gemini"],
  },
  {
    id: "page-editor",
    group: "small",
    kind: "Front end",
    title: "Page editor",
    summary:
      "Build a web page out of blocks: headings, text, pictures, video, buttons, columns and galleries. Drag them into order, then see the page at desktop, tablet and phone widths. Pages last until you reload, and the panel for committing to GitHub is a mock-up.",
    tech: ["React", "TypeScript", "dnd kit"],
  },
  {
    id: "jipange",
    group: "small",
    kind: "Task manager",
    title: "Jipange",
    summary:
      "A to-do app in black and white that greets you by name and by the time of day. A task carries why it matters, a priority, a due date, the energy it takes and where it can be done. The public repository holds only part of the app: the task list, the task form and the sign-in are missing, so it can’t be run from what is there.",
    tech: ["React", "TypeScript", "Supabase", "Zustand"],
    code: "https://github.com/MjakaMwise/Minimalist-Task-Manager-Jipange",
  },
];

/** What the page says once the portrait has come apart. */
export const origin = {
  // One entry to a line.
  statement: ["I like", "knowing how", "things work"],
  story:
    "I’m a self-taught developer. Curiosity took me from web pages to robotics, 3D printing and interfaces you control with your hands, and I still move between the screen and the workbench.",
};

/** The stack, from the top layer down. */
/**
 * The toolkit is worked out from the projects: every name in a project's `tech` is a tool, and
 * lib/skills.ts counts them. Here are only the three layers and which layer a tool belongs to.
 * `extra` is for what no repository can show.
 */
export const layers = {
  web: { area: "On the web", lead: "What a visitor sees and touches.", extra: [] as string[] },
  behind: { area: "Behind it", lead: "Where the data lives, and what serves and tests it.", extra: [] as string[] },
  bench: { area: "On the bench", lead: "Code that runs on a board, moves a motor or watches a camera.", extra: ["3D printing"] },
};

export type Layer = keyof typeof layers;

/** A tool not named here is taken to be the web's. */
export const placed: Record<string, Layer> = {
  Supabase: "behind",
  PostgreSQL: "behind",
  Firebase: "behind",
  Express: "behind",
  Rust: "behind",
  axum: "behind",
  Docker: "behind",
  nginx: "behind",
  WebSocket: "behind",
  OpenSSH: "behind",
  Bash: "behind",
  Vitest: "behind",
  Playwright: "behind",
  "M-Pesa API": "behind",
  Telegram: "behind",
  Gemini: "behind",
  pandas: "behind",
  WatermelonDB: "behind",
  Arduino: "bench",
  "C++": "bench",
  ESP32: "bench",
  Bluetooth: "bench",
  "Inverse kinematics": "bench",
  Python: "bench",
  MediaPipe: "bench",
  OpenCV: "bench",
  PyAutoGUI: "bench",
  CustomTkinter: "bench",
};

export const community = {
  story: "I’ve volunteered with three organisations, building things for them and teaching digital literacy along the way.",
  places: ["Hatua Network", "IOMe Innovation Hub", "Swahilipot Hub Foundation"],
};

/** The stops along the page, in order. Each id is an element's. */
export const chapters = [
  { id: "top", label: "Hello" },
  { id: "story", label: "Why" },
  { id: "robot", label: "Robots" },
  { id: "space", label: "3D scenes" },
  { id: "teardowns", label: "Taken apart" },
  { id: "about", label: "Toolkit" },
  { id: "more", label: "Projects" },
  { id: "contact", label: "Contact" },
];
