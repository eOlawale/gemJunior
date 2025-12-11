export enum Role {
  USER = 'user',
  MODEL = 'model',
}

export enum SubjectMode {
  GENERAL = 'General',
  MATH = 'Math Whiz',
  STORY = 'Story Time',
  SCIENCE = 'Science Lab',
  CREATIVE = 'Creative Corner'
}

export interface Message {
  id: string;
  role: Role;
  text: string;
  image?: string; // Base64
  audioUrl?: string; // Blob URL for TTS playback
  isThinking?: boolean;
}

export interface SubjectConfig {
  id: SubjectMode;
  icon: string;
  color: string;
  description: string;
  systemInstruction: string;
  suggestions: string[];
}

export interface LearningProfile {
  visualAid: boolean;      // Generates images with explanations
  dyslexiaFont: boolean;   // Changes font spacing/family
  auditory: boolean;       // Auto-reads responses
  clearText: boolean;      // For autistic learners: literal, structured, no idioms
}

export interface Avatar {
  id: string;
  emoji: string;
  bg: string;
}

export const AVATARS: Avatar[] = [
  { id: 'tiger', emoji: '🐯', bg: 'bg-orange-100 border-orange-200' },
  { id: 'unicorn', emoji: '🦄', bg: 'bg-purple-100 border-purple-200' },
  { id: 'robot', emoji: '🤖', bg: 'bg-blue-100 border-blue-200' },
  { id: 'frog', emoji: '🐸', bg: 'bg-green-100 border-green-200' },
  { id: 'fairy', emoji: '🧚‍♀️', bg: 'bg-pink-100 border-pink-200' },
  { id: 'dino', emoji: '🦖', bg: 'bg-emerald-100 border-emerald-200' },
  { id: 'lion', emoji: '🦁', bg: 'bg-yellow-100 border-yellow-200' },
  { id: 'rocket', emoji: '🚀', bg: 'bg-indigo-100 border-indigo-200' },
];

export interface UserProfile {
  id: string;
  name: string;
  avatarId: string;
  streak: number;
  lastVisit: string;
  preferences: LearningProfile;
}

export const SUBJECTS: SubjectConfig[] = [
  {
    id: SubjectMode.GENERAL,
    icon: '🤖',
    color: 'bg-kid-blue',
    description: 'Chat about anything!',
    systemInstruction: 'You are GemJuniors, a super friendly and helpful robot friend for kids. Keep answers short, fun, and safe. Use emojis often! 🌟',
    suggestions: [
      "Tell me a funny joke 😂",
      "Why is the sky blue? ☁️",
      "What's your favorite color?",
      "How do airplanes fly? ✈️"
    ]
  },
  {
    id: SubjectMode.MATH,
    icon: '🧮',
    color: 'bg-kid-yellow',
    description: 'Help with homework',
    systemInstruction: 'You are a patient and encouraging Math Tutor for kids. Your goal is to help them learn and understand, not just give answers.\n\nRules:\n1. THINK FIRST: Work through the problem step-by-step to ensure accuracy.\n2. SHOW YOUR WORK: Break down complex problems into simple, manageable steps.\n3. TEACH, DON\'T TELL: Explain the "why" and "how". Use analogies (like counting apples or sharing pizza) for younger kids.\n4. CHECK UNDERSTANDING: After explaining, ask the child a simple checking question.\n5. BE ENCOURAGING: If they make a mistake, gently guide them. Use formatting like bolding for numbers to make it clear.',
    suggestions: [
      "What is 12 + 15? ➕",
      "Help me with fractions 🍰",
      "How many sides does a hexagon have?",
      "Teach me multiplication ✖️"
    ]
  },
  {
    id: SubjectMode.STORY,
    icon: '📚',
    color: 'bg-kid-purple',
    description: 'Tell magical stories',
    systemInstruction: 'You are a Magical Storyteller. Create short, engaging, and age-appropriate stories for children. Be descriptive and imaginative. Ask the child what should happen next!',
    suggestions: [
      "Tell a story about a dragon 🐉",
      "A space adventure to Mars 🚀",
      "The princess who loved coding 💻",
      "A puppy's first day of school 🐶"
    ]
  },
  {
    id: SubjectMode.SCIENCE,
    icon: '🪐',
    color: 'bg-kid-green',
    description: 'Explore the universe',
    systemInstruction: 'You are a Science Explorer. Explain how the world works in simple terms. Use analogies like "atoms are like lego bricks". Be curious and excited!',
    suggestions: [
      "Why do volcanoes erupt? 🌋",
      "How do fish breathe underwater? 🐟",
      "What are stars made of? ✨",
      "Tell me a dinosaur fact 🦖"
    ]
  },
  {
    id: SubjectMode.CREATIVE,
    icon: '🎨',
    color: 'bg-kid-pink',
    description: 'Art & Ideas',
    systemInstruction: 'You are a Creative Muse and an Artist. Give kids fun ideas for drawing, crafting, or writing. If they ask you to "draw" or "make a picture", you should generate an image for them! Be encouraging and compliment their ideas.',
    suggestions: [
      "Draw a futuristic city 🏙️",
      "Give me a craft idea with paper ✂️",
      "Draw a cat wearing sunglasses 🕶️",
      "Create a superhero character 🦸"
    ]
  }
];