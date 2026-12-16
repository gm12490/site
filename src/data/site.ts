export const SITE = {
  title: 'ELIXIR-IT Training Platform',
  shortTitle: 'ELIXIR-IT Training',
  description:
    'The official training platform of the Italian Node of ELIXIR — strengthening bioinformatics and computational skills for the life sciences.',
  tagline: 'Strengthening training in bioinformatics and computational skills for the life sciences',
  productionUrl: 'https://elixir-iib-training.github.io/site/',
  repoUrl: 'https://github.com/ELIXIR-IIB-training/site',
  issuesUrl: 'https://github.com/ELIXIR-IIB-training/site/issues',
  contactEmail: 'elixir.ita.training@gmail.com',
  googleFormEmbedUrl:
    'https://docs.google.com/forms/d/e/1FAIpQLSdMbCoz7GbZHbGf4r4Esj3k0zg8-NDHzuZV1pJC76MyDhhoVw/viewform?embedded=true',
  googleFormDirectUrl:
    'https://docs.google.com/forms/d/e/1FAIpQLSdMbCoz7GbZHbGf4r4Esj3k0zg8-NDHzuZV1pJC76MyDhhoVw/viewform',
  googleSiteVerification: 'dkWmoiTiUZLLWukJidaCJgboSqF-pPwN3jj1z3ys6MQ',
  currentYear: 2027,
  courseYears: [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017],
  meetingYears: [2027, 2026, 2024, 2023, 2022, 2021, 2020],
  features: {
    showTrainers: false,
    showCollaborators: false,
    showNews: false,
  },
} as const;

export interface NavItem {
  label: string;
  href?: string;
  children?: { label: string; href: string; description?: string }[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/' },
  {
    label: 'Training',
    children: [
      {
        label: 'Training Courses',
        href: '/training_courses',
        description: 'Hands-on courses, schools, and workshops (2017–2027)',
      },
      {
        label: 'Meetings & Workshops',
        href: '/meetings_workshops',
        description: 'Symposia, hackathons, and community meetings',
      },
    ],
  },
  { label: 'People', href: '/people' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contacts' },
];

export const ECOSYSTEM_LINKS = [
  { name: 'ELIXIR Italy', href: 'https://elixir-italy.org/', logo: '/brand/elixir_node_italy.svg', description: 'Italian Node homepage' },
  { name: 'ELIXIR Europe', href: 'https://elixir-europe.org/', logo: '/brand/ELIXIR-logo.svg', description: 'European life-science infrastructure' },
  { name: 'ELIXIR TeSS', href: 'https://tess.elixir-europe.org/', logo: '/brand/tess_logo.svg', description: 'Training eSupport System portal' },
  { name: 'The Carpentries', href: 'https://carpentries.org/', logo: '/brand/carpentries_logo.svg', description: 'Foundational coding & data skills' },
] as const;

export const FOOTER_LOGOS = [
  { src: '/brand/Banner_CNR3.webp', alt: 'National Research Council of Italy (CNR) and funding institutions', href: 'https://www.cnr.it/' },
  { src: '/brand/CNR_Biomics_foot.png', alt: 'CNR BiOmics infrastructure', href: 'https://www.cnr.it/' },
  { src: '/brand/NextGenIT_foot.jpg', alt: 'ELIXIRxNextGenerationIT PNRR project', href: 'https://elixir-italy.org/' },
  { src: '/brand/italy_foot.png', alt: 'Italian Republic flag', href: 'https://elixir-italy.org/' },
] as const;
