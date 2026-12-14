import { nav } from './world/navigator'
import { useCampus, type Panel } from './store'
import type { Vec3, ZoneId } from './world/layout'
import type { SectionId } from './world/tour'
import { TOPICS } from './topics'

export const PORTAL_URL = 'https://niitunified.space/'

export interface Action { label: string; run?: () => void; href?: string }
const open = (label: string, panel: Panel): Action => ({ label, run: () => useCampus.getState().open(panel) })
export const page = (label: string, name: string, anchor?: string) => open(label, { kind: 'page', page: name, anchor })
export const go = (label: string, id: SectionId): Action => ({ label, run: () => nav.goTo(id) })

export const SECTION_INFO: Record<SectionId, { nav: string; title: string; text: string; actions: Action[] }> = {
  exterior: { nav: 'Exterior', title: 'Earn an international degree from Rwanda', text: 'NIIT is a hybrid learning center in Kigali. You study online with an accredited university and get daily support here.', actions: [page('Start Your Application', 'admissions', 'apply-form'), go('Go inside', 'reception'), page('Explore Our Programs', 'programs')] },
  entrance: { nav: 'Entrance', title: 'Come in', text: 'The doors open as you approach. Reception is straight ahead.', actions: [go('Enter the lobby', 'reception'), page('About NIIT', 'about')] },
  reception: { nav: 'Reception', title: 'Welcome to NIIT', text: 'Ask at the desk for directions, or look around the labs, the classroom and admissions.', actions: [open('Ask reception', { kind: 'reception' }), page('Explore Our Programs', 'programs'), open('Live from NIIT', { kind: 'gallery' })] },
  robotics: { nav: 'Robotics lab', title: 'Innovation and robotics', text: 'Select the arm, the carrier or the humanoid to see what each one can do.', actions: [open('Run the robotic arm', { kind: 'robot', id: 'arm' }), open('Meet the humanoid', { kind: 'robot', id: 'humanoid' })] },
  ai: { nav: 'AI lab', title: 'Artificial intelligence', text: 'Ten exhibits, from machine learning to digital forensics. Some run a real demo in your browser.', actions: [open('Train a small network', { kind: 'topic', id: 'ml' }), page('See what you will learn', 'ai-lab')] },
  pathways: { nav: 'Pathways', title: 'Discover your pathway', text: 'Three learning environments, one for each featured program. Your degree is awarded by the partner university.', actions: [page('Business Administration', 'programs', 'business'), page('Information Technology', 'programs', 'it'), page('Applied Health Science', 'programs', 'health'), page('See all programs', 'programs')] },
  classroom: { nav: 'Classroom', title: 'The classroom', text: 'Online coursework meets scheduled sessions on campus. Take the marked chair to see the student view.', actions: [go('Take a seat', 'seat'), page('How learning works here', 'how-it-works'), open('Student voices', { kind: 'testimonials' })] },
  seat: { nav: 'Your seat', title: 'Learn online through NIIT Unified', text: 'Actual lessons, assignments and grades are on the NIIT Unified platform, where enrolled students sign in. Drag to look around.', actions: [page('Start Your Application', 'admissions', 'apply-form'), { label: 'Already a student? Enter NIIT Unified', href: PORTAL_URL }, open('What is NIIT Unified?', { kind: 'unified' })] },
  admissions: { nav: 'Admissions', title: 'Take your first step', text: 'Send your application online. An advisor reviews your records, helps you choose a program, and guides you through enrollment.', actions: [page('Start Your Application', 'admissions', 'apply-form'), page('How admission works', 'admissions'), page('Scholarships', 'scholarships'), page('Talk to admissions', 'contact')] },
  unified: { nav: 'NIIT Unified', title: 'Your digital learning campus', text: 'Once enrolled, you continue on NIIT Unified for courses, resources and contact with facilitators.', actions: [open('Open the terminal', { kind: 'unified' }), { label: 'Already a student? Enter NIIT Unified', href: PORTAL_URL }] },
  information: { nav: 'Information', title: 'Join the NIIT community', text: 'Read about the institution, its partners and student life, or talk to us. When you are ready, your application starts here.', actions: [page('Start Your Application', 'admissions', 'apply-form'), page('Student life', 'student-life'), page('Contact us', 'contact')] },
}

/** Pages reachable from the campus menu. */
export const DIRECTORY: [string, string][] = [
  ['index', 'Home'], ['about', 'About'], ['programs', 'Programs'], ['admissions', 'Admissions'], ['how-it-works', 'How It Works'], ['ai-lab', 'AI Learning Lab'],
  ['student-life', 'Student Life'], ['scholarships', 'Scholarships'], ['partnerships', 'Partnerships'], ['faq', 'FAQ'], ['contact', 'Contact'], ['student-portal', 'Student Portal'],
]

export interface Hotspot { zone: ZoneId; at: Vec3; label: string; run: () => void; quiet?: boolean }
const spot = (zone: ZoneId, at: Vec3, label: string, panel: Panel, quiet = false): Hotspot => ({ zone, at, label, quiet, run: () => useCampus.getState().open(panel) })

export const HOTSPOTS: Hotspot[] = [
  { zone: 'exterior', at: [0, 3.6, 0.4], label: 'Enter', run: () => nav.goTo('reception') },
  spot('lobby', [-0.2, 2, -12.3], 'Ask reception', { kind: 'reception' }),
  spot('lobby', [-7.4, 4.75, -19.6], 'About NIIT', { kind: 'page', page: 'about' }),
  spot('lobby', [11.6, 5.6, -13.4], 'Live from NIIT', { kind: 'gallery' }),
  { zone: 'lobby', at: [-12, 3.1, -6], label: 'Robotics lab', run: () => nav.goTo('robotics') },
  { zone: 'lobby', at: [12, 3.1, -6], label: 'Admissions', run: () => nav.goTo('admissions') },
  { zone: 'lobby', at: [9, 3.1, -20], label: 'Pathways and classroom', run: () => nav.goTo('pathways') },
  spot('robotics', [-26.5, 2.6, -9.5], 'Robotic arm', { kind: 'robot', id: 'arm' }),
  spot('robotics', [-30.8, 2.2, -15.6], 'Humanoid', { kind: 'robot', id: 'humanoid' }),
  spot('robotics', [-33.6, 4.5, -9.6], 'How a robot moves', { kind: 'topic', id: 'automation' }),
  { zone: 'robotics', at: [-23, 3.1, -20], label: 'AI lab', run: () => nav.goTo('ai') },
  ...TOPICS.map((t, i) => {
    const angle = ((188 + (i * 152) / (TOPICS.length - 1)) * Math.PI) / 180
    return spot('ai', [-24 + Math.cos(angle) * 7.7, 2.75, -29.6 + Math.sin(angle) * 7.55], t.title, { kind: 'topic', id: t.id }, true)
  }),
  spot('pathways', [-7.6, 2.6, -39.4], 'Business Administration', { kind: 'page', page: 'programs', anchor: 'business' }),
  spot('pathways', [0, 2.6, -39.4], 'Information Technology', { kind: 'page', page: 'programs', anchor: 'it' }),
  spot('pathways', [7.6, 2.6, -39.4], 'Applied Health Science', { kind: 'page', page: 'programs', anchor: 'health' }),
  { zone: 'pathways', at: [12, 3.1, -24], label: 'Classroom', run: () => nav.goTo('classroom') },
  { zone: 'classroom', at: [23, 1.25, -26], label: 'Take a seat', run: () => nav.sit() },
  spot('classroom', [12.4, 4.3, -31.6], 'Student voices', { kind: 'testimonials' }),
  { zone: 'classroom', at: [23, 3.1, -20], label: 'Admissions', run: () => nav.goTo('admissions') },
  spot('admissions', [25, 1.9, -6.2], 'Admissions desk', { kind: 'page', page: 'admissions' }),
  spot('admissions', [31, 2.6, -13.6], 'Scholarships', { kind: 'page', page: 'scholarships' }),
  spot('admissions', [33.6, 4.3, -7], 'Partnerships', { kind: 'page', page: 'partnerships' }),
  spot('admissions', [18, 4.1, -19.6], 'From visitor to student', { kind: 'page', page: 'student-portal', anchor: 'journey' }),
  spot('admissions', [12.6, 3.6, -16.3], 'NIIT Unified', { kind: 'unified' }),
]

export const ROBOTS = {
  arm: { title: 'Robotic arm with six axes', text: 'The arm picks up three parts, stacks them and returns them. Each joint angle is calculated from the position the gripper needs to reach, a method called inverse kinematics.', points: ['Pick and place, assembly and inspection', 'Repeats a movement with the same precision each time', 'Works inside a marked cell so people stay clear'], again: 'Run it again' },
  humanoid: { title: 'Humanoid demonstrator', text: 'It greets you, then runs a balance routine that moves hips, knees and shoulders together while its feet stay planted.', points: ['Shows how joints cooperate to keep balance', 'Turns its head to follow the visitor', 'A subject for learning about sensors and control'], again: 'Show the routine again' },
  carrier: { title: 'Autonomous carrier', text: 'It follows the gold line through the lab, lifts its deck to load, and stops when someone is in the way.', points: ['Follows a planned route', 'Slows down and waits for people', 'Moves parts between workstations'], again: 'Send it round again' },
  assistant: { title: 'Campus assistant', text: 'A mobile guide that circles the lobby and turns its display towards visitors.', points: ['Moves on its own route', 'Waits when someone is in front of it', 'Can point you to a room from the list below'], again: 'Send it round again' },
} as const
