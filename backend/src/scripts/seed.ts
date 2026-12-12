import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { loadConfig } from '../config/env';
import { Event, type EventCategory, type EventMood } from '../models/Event';
import { User } from '../models/User';

function upcomingDate(daysFromNow: number, hour = 20, minute = 0): Date {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function upcomingWeekendDate(targetDay: 5 | 6 | 0, hour = 20): Date {
  const now = new Date();
  const currentDay = now.getDay();
  let offset = (targetDay - currentDay + 7) % 7;
  if (offset === 0 && now.getHours() >= hour) {
    offset = 7;
  }
  return upcomingDate(offset, hour, 0);
}

interface SeedEvent {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  city: string;
  category: EventCategory;
  moods: EventMood[];
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  coverImage: string;
  featured: boolean;
}

const DEMO_EVENTS: SeedEvent[] = [
  {
    eventCode: 'AH-MUS-101',
    name: 'Midnight Analog Sessions: Lifafa & Friends',
    description:
      'An intimate four-hour sonic journey blending modular synths, warm analog basslines, and projection-mapped visuals in an open-air industrial courtyard.',
    venue: 'High Spirits Courtyard, Koregaon Park, Pune',
    city: 'Pune',
    category: 'Music',
    moods: ['Live Music', 'Nightlife'],
    dateTime: upcomingWeekendDate(6, 21),
    ticketPrice: 1499,
    totalSeats: 240,
    coverImage:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1600&q=80',
    featured: true,
  },
  {
    eventCode: 'AH-FES-102',
    name: 'Echoes in the Hills — Acoustic & Vinyl Weekender',
    description:
      'Two days of independent acoustic sets, vinyl listening rooms, craft coffee pop-ups, and sunset amphitheatre performances overlooking the Sahyadris.',
    venue: 'Oxford Golf Resort Amphitheatre, Pune',
    city: 'Pune',
    category: 'Festivals',
    moods: ['Live Music', 'Something Different'],
    dateTime: upcomingWeekendDate(0, 17),
    ticketPrice: 2499,
    totalSeats: 400,
    coverImage:
      'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1600&q=80',
    featured: true,
  },
  {
    eventCode: 'AH-TEC-201',
    name: 'Distributed Systems After Dark',
    description:
      'Deep-dive architecture talks on low-latency event streams, consensus engines, and resilient cloud design with principal engineers across India.',
    venue: 'BIC Auditorium, Indiranagar, Bengaluru',
    city: 'Bengaluru',
    category: 'Technology',
    moods: ['Tech and Innovation', 'For the Creators'],
    dateTime: upcomingDate(5, 18),
    ticketPrice: 799,
    totalSeats: 180,
    coverImage:
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80',
    featured: false,
  },
  {
    eventCode: 'AH-COM-301',
    name: 'Raw Material: Late Night Crowdwork Lab',
    description:
      'Unscripted stand-up sets where six touring comics road-test brand-new material in a dimly lit 90-seat cellar room.',
    venue: 'The Habitat Studio, Khar, Mumbai',
    city: 'Mumbai',
    category: 'Comedy',
    moods: ['Nightlife', 'Something Different'],
    dateTime: upcomingWeekendDate(5, 21),
    ticketPrice: 699,
    totalSeats: 90,
    coverImage:
      'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1400&q=80',
    featured: false,
  },
  {
    eventCode: 'AH-WRK-401',
    name: 'Analog Print & Risograph Zine Workshop',
    description:
      'Hands-on evening studio session exploring two-color soy-ink risograph printing, typography grids, and independent editorial bookbinding.',
    venue: 'Studio Tamarind, Kalyani Nagar, Pune',
    city: 'Pune',
    category: 'Workshops',
    moods: ['For the Creators', 'Something Different'],
    dateTime: upcomingDate(8, 16),
    ticketPrice: 1200,
    totalSeats: 28,
    coverImage:
      'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1400&q=80',
    featured: false,
  },
  {
    eventCode: 'AH-THE-501',
    name: 'Glass Monologues: Experimental Blackbox Theatre',
    description:
      'A stark minimalist staging pairing live cello accompaniment with contemporary urban storytelling inside an intimate blackbox space.',
    venue: 'Prithvi Theatre, Juhu, Mumbai',
    city: 'Mumbai',
    category: 'Theatre',
    moods: ['Something Different'],
    dateTime: upcomingDate(11, 19),
    ticketPrice: 850,
    totalSeats: 150,
    coverImage:
      'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1400&q=80',
    featured: false,
  },
  {
    eventCode: 'AH-BIZ-601',
    name: 'Design-Led Startups & Product Craft Forum',
    description:
      'Candid fireside conversations with independent product founders, industrial designers, and engineering leads on building iconic consumer software.',
    venue: '91springboard Pavilion, Baner, Pune',
    city: 'Pune',
    category: 'Business',
    moods: ['For the Creators', 'Tech and Innovation'],
    dateTime: upcomingDate(14, 17),
    ticketPrice: 950,
    totalSeats: 140,
    coverImage:
      'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1400&q=80',
    featured: false,
  },
  {
    eventCode: 'AH-SPT-701',
    name: 'Floodlight 5v5 Street Football Invitational',
    description:
      'High-tempo rooftop cage football tournament featuring 16 city squads, live turntable sets courtside, and night street food.',
    venue: 'SkyTurf Arena, Viman Nagar, Pune',
    city: 'Pune',
    category: 'Sports',
    moods: ['Nightlife', 'Something Different'],
    dateTime: upcomingDate(16, 19),
    ticketPrice: 399,
    totalSeats: 300,
    coverImage:
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1400&q=80',
    featured: false,
  },
  {
    eventCode: 'AH-MUS-103',
    name: 'Sub-Bass Collective: 360° Warehouse Takeover',
    description:
      'Center-floor DJ booth surrounded by a quadraphonic sound rig, bringing UK garage, breakbeat, and jungle to Mumbai until 3 AM.',
    venue: 'antiSOCIAL, Lower Parel, Mumbai',
    city: 'Mumbai',
    category: 'Music',
    moods: ['Live Music', 'Nightlife'],
    dateTime: upcomingDate(19, 22),
    ticketPrice: 1299,
    totalSeats: 260,
    coverImage:
      'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=1400&q=80',
    featured: true,
  },
  {
    eventCode: 'AH-TEC-202',
    name: 'AI Interfaces & Creative Coding Live Jam',
    description:
      'Live shader programming, WebAudio synthesis, and interactive spatial UI demonstrations in a collaborative maker showcase.',
    venue: 'Church Street Social, Bengaluru',
    city: 'Bengaluru',
    category: 'Technology',
    moods: ['Tech and Innovation', 'For the Creators'],
    dateTime: upcomingDate(22, 18),
    ticketPrice: 599,
    totalSeats: 110,
    coverImage:
      'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1400&q=80',
    featured: false,
  },
];

async function runSeed(): Promise<void> {
  const config = loadConfig();
  await connectDatabase(config.mongodbUri);

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  const adminName = process.env.SEED_ADMIN_NAME?.trim() || 'Afterhours Admin';

  if (adminEmail && adminPassword) {
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      await User.create({
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: 'admin',
      });
      // eslint-disable-next-line no-console
      console.log(`Seeded admin account: ${adminEmail}`);
    }
  } else {
    // eslint-disable-next-line no-console
    console.log(
      'Skipping admin seed (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in backend/.env to seed an admin user).'
    );
  }

  for (const item of DEMO_EVENTS) {
    const existing = await Event.findOne({ eventCode: item.eventCode });
    if (!existing) {
      await Event.create({
        ...item,
        availableSeats: item.totalSeats,
      });
    }
  }

  // eslint-disable-next-line no-console
  console.log(`Seed verified: ${DEMO_EVENTS.length} curated demo events ensured.`);
  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  // eslint-disable-next-line no-console
  console.error('Seed failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
