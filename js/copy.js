/* Procrastify — Personality Engine copy banks.
   3 personas (roaster / motivator / topper) x 3 tone intensities (chill / strict / roast).
   Never insulting. Hinglish, GenZ, meme-aware. */
(function (global) {
  'use strict';

  const COPY = {
    // ---------- Splash quotes ----------
    splash: {
      roaster: {
        chill: [
          'Aaj thoda sa kaam? Bas thoda sa.',
          'No pressure. But the deadline disagrees.',
          'Chalo, ek chhota step le lete hain.'
        ],
        strict: [
          'Kyun nahi ho rahi padhai?',
          'The syllabus is not going to read itself.',
          'Deadline aa rahi hai. Tu kahan hai?'
        ],
        roast: [
          'Insta scroll karke IIT nahi milta bro.',
          'Netflix ka exam nahi hota bhai.',
          'Tab switch karna padhai nahi hai.',
          'Screen time report dekha? Criminal record hai.'
        ]
      },
      motivator: {
        chill: [
          'Slow and steady bhi chalta hai. Bas chalta rahe.',
          'One task. That is the whole plan.',
          'Aaj ka thoda, kal ka bahut.'
        ],
        strict: [
          'Consistency > Talent. Keep going. 🔥',
          "You're on a roll. Don't stop now.",
          'Momentum hai. Waste mat kar.'
        ],
        roast: [
          'Decent hai. But decent se topper nahi bante.',
          'Half weapon mode. Poora kar de.',
          'Thoda aur push. Warna kal khud pe gussa aayega.'
        ]
      },
      topper: {
        chill: [
          'Look at you. Quietly winning.',
          'Solid rhythm. Enjoy it.',
          'Sab set hai. Bas maintain kar.'
        ],
        strict: [
          'Weapon mode: ACTIVATED.',
          'Future self is thanking you right now.',
          'Keep this standard. No slipping.'
        ],
        roast: [
          'Topper material detected. Ab ghamand mat kar. 😤',
          'Baaki log so rahe hain. Tu chal raha hai. 🔥',
          'Academic weapon energy. Certified.'
        ]
      }
    },

    // ---------- Dashboard score line ----------
    scoreLine: {
      roaster: {
        chill: ['Shuruaat kar lein? Ek task bhi kaafi hai.', 'Thoda kuch karke dikha de aaj.'],
        strict: ['Bhai, kuch toh kar. 💀', 'Score bol raha hai: aaj kuch nahi hua.'],
        roast: ['Score dekh ke lag raha hai tu reels dekh raha tha. 💀', 'Yeh score hai ya attendance? Kuch kar bhai.']
      },
      motivator: {
        chill: ['Theek chal raha hai. Aur ek task?', 'Not bad. Ek aur karke ratio sudhaar.'],
        strict: ['Decent. But you can do better.', 'Halfway. Finish the job.'],
        roast: ['Decent hai, par decent boring hai. Push kar.', 'Aadha kaam? Aadha result. Simple math.']
      },
      topper: {
        chill: ['Beautifully done today. 🌱', 'Sab clear. Chill karke deserve kiya.'],
        strict: ['Absolute weapon today. 🔥', 'Elite output. Maintain it.'],
        roast: ['Absolute weapon today. 🔥 Baaki log dekh rahe hain.', 'Topper ban gaya kya? Lagta toh hai. ⚡']
      }
    },

    // ---------- Timer motivation (running) ----------
    timerMotivation: {
      roaster: {
        chill: ['Chalta reh. Bas itna hi.', 'Ek page. Phir dekhenge.', 'Tab switch ka mann kar raha hai? Ignore.'],
        strict: ['Phone neeche. Eyes yahan.', 'Yeh minutes wapas nahi aayenge.', 'Focus. Excuses baad mein.'],
        roast: ['Insta wahi rahega, tera CGPA nahi. 💀', 'Reels tere bina bhi chalengi bro.', 'Padh le. Warna raat ko panic tu hi karega.']
      },
      motivator: {
        chill: ['Nice pace. Keep breathing.', 'Ho raha hai. Slow bhi progress hai.', 'Achha chal raha hai.'],
        strict: ['Locked in. Stay there.', 'Har minute XP hai.', 'Isi rhythm mein raho.'],
        roast: ['Dekha? Ho toh raha hai. 🔥', 'Consistency loading… mat ruk.', 'Aaj ka tu, kal ka flex.']
      },
      topper: {
        chill: ['Effortless. Beautiful.', 'Flow state suits you.', 'Bas aise hi.'],
        strict: ['This is what discipline looks like.', 'Elite session in progress.', 'Standard set. Hold it.'],
        roast: ['Weapon mode ON. 🔥', 'Topper timeline pe ho tu.', 'Ye focus dekh ke syllabus dar gaya. ⚡']
      }
    },

    // ---------- Pause guilt-trip dialog ----------
    pauseGuilt: {
      chill: [
        "You've focused for {t}. Break lena theek hai — par pakka?",
        'Only {t} in. Thoda aur try karein?',
        '{t} done. Rukna hai ya chalna hai?'
      ],
      strict: [
        "You've focused for {t}. Insta kholne ja raha hai na?",
        'Really? {t} and you are done? Netflix isn\'t going anywhere.',
        'Fine, pause. But we both know this is why you are behind.',
        'Your future self is watching. And they are disappointed.'
      ],
      roast: [
        "You've focused for {t}. Insta kholne ja raha hai na? 💀",
        '{t} mein thak gaya? Bhai reels 3 ghante dekh leta hai.',
        'Pause? Bahana ready hai ya soch raha hai abhi?',
        '{t} focus aur break chahiye? Bold strategy bro.'
      ]
    },

    // ---------- Empty state ----------
    emptyState: {
      roaster: {
        chill: { emoji: '🌱', title: 'Zero missions', body: 'Khaali list bhi ek choice hai. Ek task daal de.' },
        strict: { emoji: '📭', title: 'Nothing here', body: 'Empty list = empty progress. Add your first mission.' },
        roast: { emoji: '💀', title: 'Bilkul khaali', body: 'List itni khaali hai ki syllabus has raha hai. Add kuch.' }
      },
      motivator: {
        chill: { emoji: '✨', title: 'Fresh start', body: 'Ek chhota mission likh, hum sambhal lenge.' },
        strict: { emoji: '🎯', title: 'No missions yet', body: 'Add one task. Momentum starts with one.' },
        roast: { emoji: '🔥', title: 'Empty list', body: 'Plan ke bina grind nahi hota. Ek mission add kar.' }
      },
      topper: {
        chill: { emoji: '🧘', title: 'All clear', body: 'Sab khatam. Naya target set karein?' },
        strict: { emoji: '✅', title: 'Board is clean', body: 'Queue empty. Add the next challenge.' },
        roast: { emoji: '⚡', title: 'Inbox zero energy', body: 'Sab clear kar diya. Aur laa, dar kis baat ka?' }
      }
    },

    // ---------- Streaks ----------
    streakAlive: {
      chill: ['Streak zinda hai. Nice. 🔥', 'Aaj bhi ho gaya. Sweet.'],
      strict: ['Streak intact. Keep it that way. 🔥', 'Day logged. Do not break it.'],
      roast: ['Streak zinda hai bhai. Aaj tod mat dena. 🔥', 'Dekho consistency aa gayi. Shocking. 😤']
    },
    streakBreak: {
      chill: ['Streak toot gaya. Koi baat nahi — aaj se phir shuru.', 'One missed day is not the end. Restart today.'],
      strict: ['Streak broken. Rebuild it today.', 'Ek din miss = shuru se. Start now.'],
      roast: ['Streak toot gaya. Reels ne jeet liya kal. Aaj badla le. 💀', 'Streak gaya. Comeback ka time.']
    },

    // ---------- Weekly report summaries ----------
    weekly: {
      roaster: {
        chill: 'Halka week tha. {done} tasks done, {overdue} overdue. Agla week thoda better?',
        strict: 'This week you were a Deadline Survivor. {done} tasks done, {overdue} overdue. Do better.',
        roast: 'Week ka result: {done} done, {overdue} overdue. Bhai yeh padhai thi ya trailer? 💀'
      },
      motivator: {
        chill: 'Steady week. {done} tasks, {mins} min focus. Chal raha hai.',
        strict: 'Solid week: {done} tasks, {mins} focus minutes. Push a little more next week.',
        roast: 'Decent week — {done} tasks, {mins} min focus. Ab top gear daal. 🔥'
      },
      topper: {
        chill: 'Lovely week. {done} tasks, {mins} min of focus. Balanced and calm.',
        strict: 'Academic Weapon energy this week. {done} tasks crushed, {mins} focus minutes. Keep it up.',
        roast: 'Weapon week: {done} tasks, {mins} min focus. Baaki log so rahe the. ⚡'
      }
    },

    greeting: [
      { until: 12, text: 'Rise & grind 🌅' },
      { until: 17, text: 'Afternoon push ☕' },
      { until: 21, text: 'Evening wrap-up 🌙' },
      { until: 24, text: 'Late night grind? 🦉' }
    ],

    examRoasts: [
      '{days} days left and you are on Snapchat? Bold strategy.',
      '{days} din bache hain. Syllabus khud nahi padhega.',
      'Exam {days} days away. This is not the time for Netflix.',
      '{days} days. Panic ko productivity bana de.'
    ],

    taskDoneCheers: ['Ek gaya! 🔥', 'Done and dusted 💥', 'That is XP, baby ⚡', 'Kaam ho gaya bhai 🎯', 'Weapon behaviour 😤'],
    sessionDoneCheers: ['🔥 Session complete! One more?', 'Focus delivered. Respect. ⚡', 'That was real work. 💪']
  };

  const RESCUE_REASONS = [
    {
      id: 'overwhelmed', label: 'Too much work', emoji: '😵‍💫', accent: 'pink',
      roast: 'Staring at the ceiling counts as research now?',
      action: 'Break it into tiny pieces',
      micro: 'Open your notebook. Write the first heading. That is it.'
    },
    {
      id: 'phone', label: 'Phone trap', emoji: '📱', accent: 'gold',
      roast: 'Bro your screen time report is a criminal record.',
      action: 'Put the phone across the room',
      micro: 'Lock your phone, set it on the table, and count to 10.'
    },
    {
      id: 'lazy', label: 'No mood', emoji: '🫠', accent: 'green',
      roast: 'Mood nahi hai? Exam ka date mood dekh ke nahi aata.',
      action: 'Start with the easiest task',
      micro: 'Just read the first paragraph of your notes. That is all.'
    },
    {
      id: 'fear', label: 'Scared to start', emoji: '🥲', accent: 'purple',
      roast: 'You are not scared. You are just used to avoiding.',
      action: 'Write one sentence',
      micro: 'Open the document and type the first sentence. Literally one.'
    }
  ];

  const LEVELS = [
    { level: 1, xp: 0, title: 'Backbencher' },
    { level: 2, xp: 100, title: 'Attendance Issue' },
    { level: 3, xp: 300, title: 'Last-Minute Legend' },
    { level: 4, xp: 600, title: 'Deadline Survivor' },
    { level: 5, xp: 1000, title: 'Consistency Machine' },
    { level: 6, xp: 1500, title: 'Focus Warrior' },
    { level: 7, xp: 2500, title: 'Study Beast' },
    { level: 8, xp: 4000, title: 'Academic Weapon' },
    { level: 9, xp: 6000, title: 'Topper Material' },
    { level: 10, xp: 10000, title: 'Legendary' }
  ];

  const BADGES = [
    { id: 'first_blood', name: 'First Blood', icon: '🩸', desc: 'Complete your first task' },
    { id: 'early_bird', name: 'Early Bird', icon: '🌅', desc: 'Finish a session before 8 AM' },
    { id: 'night_owl', name: 'Night Owl', icon: '🦉', desc: 'Finish a session after 11 PM' },
    { id: 'streak_starter', name: 'Streak Starter', icon: '🔥', desc: 'Hit a 3-day streak' },
    { id: 'week_warrior', name: 'Week Warrior', icon: '⚔️', desc: 'Hit a 7-day streak' },
    { id: 'rescue_hero', name: 'Rescue Hero', icon: '🦸', desc: '10 rescue wins' },
    { id: 'beast_mode', name: 'Beast Mode', icon: '💪', desc: 'Complete a 45-min session' },
    { id: 'zero_inbox', name: 'Zero Inbox', icon: '✅', desc: 'Complete every task in a day' },
    { id: 'comeback_king', name: 'Comeback King', icon: '👑', desc: 'Resume after missing a day' },
    { id: 'month_master', name: 'Month Master', icon: '🏆', desc: 'Hit a 30-day streak' }
  ];

  const CATEGORIES = ['Study', 'Assignment', 'Exam', 'Project', 'Personal'];
  const COMPLEXITY = ['Easy', 'Light', 'Medium', 'Hard', 'Beast'];
  const GOALS = [
    { id: 'exams', label: 'Crack exams', emoji: '📚' },
    { id: 'assignments', label: 'Finish assignments', emoji: '📝' },
    { id: 'skills', label: 'Build skills', emoji: '🧠' },
    { id: 'routine', label: 'Fix routine', emoji: '⏰' }
  ];
  const PRESSURES = [
    { id: 'chill', label: 'Chill', emoji: '😌', color: 'green' },
    { id: 'soon', label: 'Deadline soon', emoji: '😬', color: 'gold' },
    { id: 'panic', label: 'Full panic', emoji: '😱', color: 'pink' }
  ];
  const TONES = [
    { id: 'chill', label: 'Chill', emoji: '🫶', desc: 'Soft nudges only' },
    { id: 'strict', label: 'Strict', emoji: '🎯', desc: 'Direct, no nonsense' },
    { id: 'roast', label: 'Full Roast', emoji: '🔥', desc: 'Zero filter, full sass' }
  ];
  const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

  global.PC = { COPY, RESCUE_REASONS, LEVELS, BADGES, CATEGORIES, COMPLEXITY, GOALS, PRESSURES, TONES, MILESTONES };
})(window);
