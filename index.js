const { chromium } = require("playwright");
const fs = require("fs");

const PROGRESS_FILE = "twitter-bot-progress.json";

function loadProgress() {
  try {
    if (fs.existsSync(PROGRESS_FILE)) {
      const data = JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8"));
      return {
        tweetsPosted: data.tweetsPosted || 0,
        commentsPosted: data.commentsPosted || 0,
        followedAccounts: data.followedAccounts || 0,
        unfollowedAccounts: data.unfollowedAccounts || 0,
        likesGiven: data.likesGiven || 0,
        jobsQuoteTweeted: data.jobsQuoteTweeted || 0,
        totalImpressions: data.totalImpressions || 0,
        lastRunTime: data.lastRunTime || null,
        sessionsToday: data.sessionsToday || 0,
        commentedTweets: data.commentedTweets || [],
        usedTweets: data.usedTweets || [],
        quotedJobs: data.quotedJobs || [],
        followedUsers: data.followedUsers || {},
        lastCleanupDate: data.lastCleanupDate || null,
        engagementHunters: data.engagementHunters || {}, // Track high-engagement accounts
      };
    }
  } catch (err) {
    console.log("⚠️ Could not load progress file, starting fresh");
  }
  return { 
    tweetsPosted: 0, 
    commentsPosted: 0,
    followedAccounts: 0,
    unfollowedAccounts: 0,
    likesGiven: 0,
    jobsQuoteTweeted: 0,
    totalImpressions: 0,
    lastRunTime: null, 
    sessionsToday: 0,
    commentedTweets: [],
    usedTweets: [],
    quotedJobs: [],
    followedUsers: {},
    lastCleanupDate: null,
    engagementHunters: {},
  };
}

function saveProgress(data) {
  fs.writeFileSync(
    PROGRESS_FILE,
    JSON.stringify({
      ...data,
      lastRunTime: new Date().toISOString(),
    }, null, 2)
  );
}

async function retryOperation(operation, maxRetries = 3, delayMs = 5000) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      console.log(`⚠️ Attempt ${attempt}/${maxRetries} failed: ${err.message}`);
      if (attempt === maxRetries) {
        throw err;
      }
      console.log(`⏳ Retrying in ${delayMs / 1000} seconds...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function runSession() {
  let browser;
  let page;

  try {
    const progress = loadProgress();
    
    const lastRunDate = progress.lastRunTime ? new Date(progress.lastRunTime).toDateString() : null;
    const today = new Date().toDateString();
    if (lastRunDate !== today) {
      progress.sessionsToday = 0;
      progress.commentedTweets = [];
      progress.usedTweets = [];
      progress.quotedJobs = [];
      console.log("🌅 New day! Resetting counters.\n");
    }

    if (!progress.commentedTweets) progress.commentedTweets = [];
    if (!progress.usedTweets) progress.usedTweets = [];
    if (!progress.quotedJobs) progress.quotedJobs = [];
    if (!progress.followedUsers) progress.followedUsers = {};
    if (!progress.engagementHunters) progress.engagementHunters = {};

    if (progress.sessionsToday >= 3) {
      console.log("🛑 Already ran 3 sessions today. That's enough!");
      console.log("💤 Come back tomorrow for more engagement.\n");
      return false;
    }

    console.log(`🔥 IMPRESSION GOAL: 5 MILLION 🔥\n`);
    console.log(`📊 All-time Stats:`);
    console.log(`   Tweets: ${progress.tweetsPosted} | Comments: ${progress.commentsPosted}`);
    console.log(`   Job Quotes: ${progress.jobsQuoteTweeted} | Follows: ${progress.followedAccounts}`);
    console.log(`   Unfollows: ${progress.unfollowedAccounts} | Likes: ${progress.likesGiven}\n`);

    browser = await chromium.connectOverCDP("http://localhost:9222");
    const contexts = browser.contexts();
    const context = contexts[0];
    page = await context.newPage();

    // 🧹 Daily cleanup
    const shouldRunCleanup = !progress.lastCleanupDate || 
                            new Date(progress.lastCleanupDate).toDateString() !== today;
    
    if (shouldRunCleanup) {
      console.log("🧹 Running daily cleanup...\n");
      await cleanupAllNonFollowers(page, progress);
      progress.lastCleanupDate = new Date().toISOString();
      saveProgress(progress);
    }

    // 💼 QUOTE TWEET RESPONSES FOR JOBS
    const jobQuoteResponses = [
      "🚀 This looks like an amazing opportunity! Perfect for developers looking to level up.\n\nIf you need help automating your Twitter growth while job hunting, my DMs are open!",
      
      "Great position! 💼 Remote work is the future.\n\nBtw, I help developers grow their Twitter presence on autopilot. Let's connect!",
      
      "Awesome opportunity! For anyone applying:\n\n- Polish your GitHub\n- Update your portfolio\n- Network on Twitter\n\nSpeaking of Twitter, I build automation tools. DM if interested! 🤖",
      
      "This is 🔥! If you're job hunting, make sure your online presence is solid.\n\nI can help automate your Twitter engagement so you focus on landing interviews. Hit my DMs!",
      
      "Solid opportunity! Pro tip: Engage with the company on Twitter before applying.\n\nNeed help staying active on Twitter? I build automation systems. Let's talk! 📱",
      
      "Great role! For React Native devs browsing:\n\nYour Twitter presence matters. Recruiters check it.\n\nI help devs automate engagement while they focus on coding. Interested?",
      
      "This looks promising! 💪\n\nReminder: A strong Twitter presence = more opportunities.\n\nI build custom Twitter bots for devs. DM for details!",
      
      "Perfect for mid-level devs! If you're applying, make sure to:\n\n1. Engage with their content\n2. Show your expertise\n3. Stay active\n\nI can automate #3 for you. Let's chat!",
      
      "Excellent opportunity! 🎯\n\nWhile you're job hunting, keep your Twitter active. It shows you're engaged in the community.\n\nI offer automation services. DM me!",
      
      "Nice find! For anyone interested:\n\nNetworking > Applying blindly\n\nGrow your Twitter, get noticed by recruiters.\n\nI help devs do this on autopilot. Reach out! 🚀",
    ];

    // 💬 MASSIVE VARIETY OF TWEETS (200+)
    const personalBrandTweets = [
      "Just shipped a React Native app for a client. Cross-platform development is wild - write once, deploy twice! 📱",
      "Building a landing page today. Next.js + Tailwind = *chef's kiss* 💻",
      "React Native tip: Use React Query for server state. Your future self will thank you.",
      "Client asked for Apple-level design. Challenge accepted. 🎨",
      "Software contractor life: Wake up, ship code, get paid, repeat. Living the dream! 🚀",
      "Working on a fintech app. Security + UX is always a fun challenge.",
      "Pro tip: Your first draft will suck. Ship it anyway. Iterate later.",
      "Just closed another client project. That feeling of a happy client never gets old! 🔥",
      "Building in public is scary but worth it. The feedback loop is insane.",
      "Your app idea deserves better than a buggy MVP. Let's build it right from day one.",
      "Engineering background taught me to think in systems. Now I apply that to software architecture.",
      "Former engineer turned developer. I build apps with engineering-level precision.",
    ];

    const automationTweets = [
      "Twitter automation done right looks 100% human. That's the secret.",
      "Most people waste 2 hours/day on Twitter. I automated mine. Now it runs 24/7.",
      "Grew from 0 to 500 followers in 30 days using smart automation. No spam, just strategy.",
      "Your Twitter could be working while you sleep. Think about it.",
      "Stop manually tweeting 20 times a day. There's a better way.",
      "Real result: Client went from 100 to 2000 followers in 60 days. All organic automation.",
      "I built a Twitter bot that gets me 1000+ impressions daily. Want one?",
      "Twitter growth secret: Consistency. Automation makes consistency easy.",
    ];

    const devLifeTweets = [
      "Debugging at 2 AM hits different when you realize it was a typo from 3 weeks ago 😭",
      "Client: 'This should be easy, right?' \nMe: *Vietnam flashbacks*",
      "That moment when your code works first try and you don't trust it 😅",
      "Coffee counter: ☕☕☕☕ \nBugs fixed: 0 \nNew bugs: 47",
      "Me: 'I'll just add this one feature' \n*6 hours later* \nMe: 'How did I refactor the entire codebase?'",
      "Shoutout to everyone who Googles 'center a div' every time. We're in this together 😂",
      "My code at 9 AM: 'Brilliant!' \nMy code at 9 PM: 'Who wrote this garbage?' \nSpoiler: Both times it was me",
      "Git commit messages: \n'fix' \n'fix fix' \n'actually fix' \n'pls work' \n'FINAL FIX'",
      "Interview: Can you work under pressure? \nMe: I do my best work at 11:59 PM",
      "That feeling when the client loves what you built. This is why we code! 🔥",
      "Imposter syndrome never goes away. You just get better at ignoring it and shipping anyway.",
      "Stack Overflow marked my question as duplicate. The 'duplicate': Asked in 2009, no answers.",
      "Spent 4 hours debugging. The issue? A missing semicolon. I hate myself.",
      "Production bug at 3 AM. Why do I do this to myself?",
      "Client: 'Can you add just one more feature?' \nMe: *deletes entire codebase*",
      "Teaching someone to code: 1% syntax, 99% 'Did you restart your computer?'",
      "My productivity today: Changed variable names and called it refactoring.",
      "Copy code from StackOverflow → Works \nTry to understand why → Breaks",
    ];

    const questionTweets = [
      "React Native vs Flutter? Pick one and defend it. I'll wait ☕",
      "Tabs or spaces? This is a safe space 😂",
      "What's the most ridiculous client request you've gotten?",
      "One JavaScript framework for life. Which one and why?",
      "What's one piece of advice you'd give your past developer self?",
      "Frontend, Backend, or Full Stack? Drop your answer! 🚀",
      "What's the hardest part of being a developer?",
      "Fill in the blank: 'I started coding because _____'",
      "Best programming language for beginners? Go!",
      "Worst tech trend of 2024?",
      "What's your unpopular dev opinion?",
      "Favorite VS Code extension?",
      "What would you build with unlimited time and budget?",
      "Remote or office? Why?",
      "What tech skill should every developer learn?",
      "TypeScript: Love it or hate it?",
      "Mac or Windows for development?",
      "Dark mode or light mode?",
      "Coffee or tea?",
      "Vim or VS Code?",
    ];

    const hotTakes = [
      "Unpopular opinion: Python is overrated for production.",
      "Hot take: CSS is harder than JavaScript.",
      "TypeScript is overkill for small projects. There, I said it.",
      "You don't need microservices. You need users.",
      "Most startups die from lack of users, not bad code.",
      "Clean code is overrated. Working code > perfect code.",
      "GraphQL is overkill for 90% of projects.",
      "Stop copying Netflix's architecture. You're not Netflix.",
      "AI won't replace developers. But developers who use AI will replace those who don't.",
      "The best framework is the one that ships.",
      "Premature optimization is the root of all evil. Just ship it.",
      "Your users don't care about your tech stack.",
      "Bootcamps aren't scams, but they're not magic either.",
      "Remote work won. Accept it.",
      "Documentation is harder than code.",
    ];

    const tipsTweets = [
      "React Native tip: Use Expo for faster development. Don't fight me on this.",
      "Pro tip: Learn to say no to bad projects. Your sanity matters.",
      "Quick win: Use TypeScript. Yes, even for small projects.",
      "CSS Grid > Flexbox for layouts. Change my mind.",
      "Use Prettier. Stop arguing about formatting.",
      "Git branches: feature/name, not 'asdf' or 'test123'",
      "Write tests. Future you will thank current you.",
      "Use environment variables. Stop committing API keys.",
      "Learn regex. It's painful but worth it.",
      "Master the console. console.log() is your best friend.",
      "Use semantic HTML. Accessibility matters.",
      "Mobile-first design. Always.",
      "Version control everything. Even configs.",
      "Comment WHY, not WHAT.",
      "Keep functions small. Do one thing well.",
    ];

    const motivationTweets = [
      "Your next client is reading your tweets right now. Show up.",
      "Building in public = accountability + feedback. Win-win.",
      "Comparison is the thief of joy. Run your own race.",
      "Small progress is still progress. Keep going.",
      "You're not behind. You're on your own timeline.",
      "The code you write today will change someone's life tomorrow.",
      "Rejection is redirection. Keep building.",
      "Your dream client is looking for someone like you right now.",
      "Consistency > perfection. Every. Single. Time.",
      "You've already survived 100% of your worst days. You got this.",
      "Every expert was once a beginner. Keep learning.",
      "Your portfolio is a reflection of your growth. Be proud of it.",
      "Shipping imperfect code beats perfect code that never ships.",
      "Network = Net worth. Engage, connect, grow.",
      "Your skills are valuable. Price accordingly.",
    ];

    const successTweets = [
      "Client just hit 10k users. Feels good to build things that matter!",
      "Closed another project today. Year 2 of contracting is going strong 💪",
      "App I built just got featured. This is why we grind!",
      "From side project to $5k/month. The journey continues!",
      "Just signed my biggest client yet. Hard work pays off!",
      "Hit 1000 followers! Thanks everyone for the support 🙏",
      "Launched my Twitter automation service. First paying customer today! 🎉",
      "Client referral just came in. Word of mouth is real.",
      "Built 3 apps this quarter. Momentum is building!",
      "Just got a testimonial that made my day. This is why I do what I do.",
    ];

    const industryTweets = [
      "Another day, another JavaScript framework. When will it end? 😅",
      "AI coding tools are getting scary good. Embrace it or get left behind.",
      "Web3? More like Web3 months until the next hype cycle.",
      "The developer job market is wild right now. Adapt or die.",
      "Remote work won. Accept it.",
      "Open source maintainers are heroes. Support them.",
      "GitHub Copilot is a tool, not a replacement. Learn the fundamentals.",
      "The barrier to entry for development has never been lower. Great time to start.",
      "No-code tools are getting better. Developers should embrace them.",
      "Tech layoffs suck. But they create opportunities for contractors.",
    ];

    const lifestyleTweets = [
      "Weekend plans: Code, coffee, repeat. Living the dream! ☕",
      "Taking a break from coding to... think about coding. Send help.",
      "Friday deploy? I like to live dangerously.",
      "Sunday evening: That sinking feeling when you realize Monday is tomorrow.",
      "Work-life balance as a developer: Ctrl+C Ctrl+V Ctrl+Coffee",
      "My hobbies: Coding. My side hustle: Also coding. I need new hobbies.",
      "Date night: Explaining what I do to someone who thinks I fix printers.",
      "Grocery shopping = 10 mins. Debugging = 4 hours. Priorities.",
      "My family thinks I'm a hacker because I use the terminal.",
      "Explaining Git to non-developers: 'It's like save points in a video game'",
    ];

    const memeTweets = [
      "When the client says 'just one small change': *deletes codebase*",
      "My code: works \nReviewer: 'Add comments' \nMe: adds comments \nMy code: breaks",
      "Product Manager: We need this by Friday \nDevs: 2 weeks minimum \nPM: So Thursday?",
      "Me: Writes elegant solution \nAlso me: Googles 'how to reverse array javascript' for the 50th time",
      "Developer: I'll write docs this time \nAlso Developer: *6 months later* What does this function do?",
      "Me explaining a bug: It's complicated \nThe bug: Typo on line 3",
      "Junior dev: How do I center this div? \nSenior dev: *PTSD flashbacks*",
      "Designer: Can we add this animation? \nMe: *cries in performance optimization*",
    ];

    const technicalTweets = [
      "React Native architecture: Bridge is dying, JSI is the future. Exciting times!",
      "Next.js App Router vs Pages Router: Hot take - use what ships.",
      "State management in 2025: useState + Context API handles 90% of cases.",
      "Mobile performance tip: Lazy load everything. Your users will thank you.",
      "Web vitals matter. Slow sites lose money. Period.",
      "Accessibility isn't optional. It's a requirement.",
      "API design: RESTful, GraphQL, tRPC? Pick one and master it.",
      "Database choice: Start with Postgres. Scale when needed.",
      "Caching strategy > Complex architecture. Every time.",
      "Error handling: Fail loudly in dev, gracefully in prod.",
    ];

    const learningTweets = [
      "Started learning React Native 3 years ago. Now I'm building apps for clients globally. Wild!",
      "Best investment: Learning in public. The feedback is gold.",
      "You don't need 10 years experience. You need 2 years of actual building.",
      "Tutorial hell is real. Build something. Anything. Just start.",
      "The best time to start was yesterday. The second best time is now.",
      "Stuck on a bug for 3 hours. Asked for help. Fixed in 5 minutes. Ego is expensive.",
      "Reading code > writing code. Fight me.",
      "Documentation is a love letter to your future self.",
      "Learn by building. Not by collecting courses.",
      "Your first project will suck. Ship it anyway.",
      "Learning curve: Steep. Reward: Worth it.",
      "Every line of code teaches you something. Even the bad ones.",
    ];

    // Combine all with strategic weights
    const allTweets = [
      ...personalBrandTweets,
      ...personalBrandTweets,
      ...personalBrandTweets, // 3x weight - marketing!
      ...automationTweets,
      ...automationTweets,
      ...automationTweets, // 3x weight - sell your service!
      ...devLifeTweets,
      ...devLifeTweets,
      ...devLifeTweets,
      ...devLifeTweets, // 4x weight - most relatable
      ...questionTweets,
      ...questionTweets,
      ...questionTweets,
      ...questionTweets,
      ...questionTweets, // 5x weight - ENGAGEMENT GOLD
      ...hotTakes,
      ...hotTakes, // 2x weight
      ...tipsTweets,
      ...tipsTweets, // 2x weight
      ...motivationTweets,
      ...motivationTweets, // 2x weight
      ...successTweets,
      ...industryTweets,
      ...lifestyleTweets,
      ...memeTweets,
      ...memeTweets,
      ...memeTweets, // 3x weight - shareability
      ...technicalTweets,
      ...learningTweets,
      ...learningTweets, // 2x weight
    ];

    console.log(`💡 Loaded ${allTweets.length} tweet variations!\n`);

    // 🎯 ACCOUNTS THAT POST JOBS
    const jobBoards = [
      "remoteintech",
      "RemoteJS",
      "weworkremotely",
      "remotive_jobs",
      "RemotePython",
      "flexjobs",
      "jobsremote",
      "remotiveio",
      "remoteco",
      "WeWorkRemotely",
      "reactjsjob",
      "indiemakers",
      "RemotelyJobs",
      "RemoteWorker",
      "DigitalNomadJob",
    ];

    // 🔥 HIGH ENGAGEMENT ACCOUNTS - People who get MASSIVE comments
    const highEngagementAccounts = [
      "naval", "paulg", "sama", "elonmusk", "levelsio",
      "ThePrimeagen", "t3dotgg", "dhh", "kentcdodds",
      "dan_abramov", "swyx", "cassidoo", "agazdecki",
      "gregisenberg", "lennysan", "GergelyOrosz",
      "shreyas", "wes_kao", "heyeaslo", "dickiebush",
      "george__mack", "stephsmithio", "alexgarcia_atx",
      "marc_louvion", "tdinh_me", "dannypostmaa",
    ];

    const activeAccounts = [
      ...highEngagementAccounts,
      "housecor", "wesbos", "fireship_dev", "benawad",
      "JoshWComeau", "rauchg", "nutlope", "shadcn",
      "anthonywritescode", "joshduffney", "TechWithTim",
      "sarah_edo", "codeSTACKr", "javascriptmas",
      "theavocoder", "DevOpsGlenn", "florinpop1705",
      "DevSimplified", "TheAnkurTyagi", "Priyansh_Jain",
      "heyOnuoha", "EmmaBostian", "kvlly", "techgirl1908",
      "catalinmpit", "dabit3", "chriscoyier", "argyleink",
      "Una", "piccalilli_", "SaraSoueidan", "LeaVerou",
    ];

    function getRandomUnusedTweet() {
      const availableTweets = allTweets.filter(
        tweet => !progress.usedTweets.includes(tweet)
      );
      
      if (availableTweets.length === 0) {
        console.log("♻️ Recycling tweets");
        progress.usedTweets = [];
        return allTweets[Math.floor(Math.random() * allTweets.length)];
      }
      
      return availableTweets[Math.floor(Math.random() * availableTweets.length)];
    }

    function getRandomAccount() {
      return activeAccounts[Math.floor(Math.random() * activeAccounts.length)];
    }

    function getHighEngagementAccount() {
      return highEngagementAccounts[Math.floor(Math.random() * highEngagementAccounts.length)];
    }

    function getJobBoard() {
      return jobBoards[Math.floor(Math.random() * jobBoards.length)];
    }

    function generateAuthenticComment(tweetText) {
      const lower = tweetText.toLowerCase();

      if (lower.includes("?") || lower.includes("what") || lower.includes("how") || lower.includes("which")) {
        const responses = [
          "Honestly? JavaScript. Been riding with it for years and still finding new things to love. What about you?",
          "Python hands down. The ecosystem is just *chef's kiss*. Though I'm biased since I use it daily 😅",
          "TypeScript changed my life lol. No going back to vanilla JS after experiencing type safety. You?",
          "React Native for me. Build once, deploy twice. Game changer! What's your go-to?",
          "Spaces 100%. Tabs are pure chaos and I'll die on this hill 😂",
          "Next.js for sure. It just makes sense. What's your favorite framework?",
          "Tough one. Probably Go for performance. What's yours?",
          "Vue.js honestly. Underrated af. Anyone else?",
          "This is a great question. For me it's consistency over perfection. You?",
          "100% agree with this take. What made you realize this?",
        ];
        return responses[Math.floor(Math.random() * responses.length)];
      }

      if (lower.includes("launch") || lower.includes("ship") || lower.includes("release") || lower.includes("new") || lower.includes("built")) {
        const responses = [
          "Yooo this is sick! 🔥 How long did this take you to build? Congrats on shipping!",
          "Love this! What tech stack did you end up using? Always curious what people are building with.",
          "Finally! Been waiting for something like this. Is it open source by any chance?",
          "This looks clean af. What was the biggest challenge during development?",
          "Congrats on the launch! 🚀 How are you planning to get the word out?",
          "Impressive! Did you build this solo or with a team? Either way, respect 💪",
          "This is beautiful! Any plans for a tutorial breakdown?",
          "Bookmarked. Will definitely check this out later!",
          "The design is fire! What inspired this?",
          "Just signed up! This solves a real problem. Well done!",
        ];
        return responses[Math.floor(Math.random() * responses.length)];
      }

      if (lower.includes("code") || lower.includes("dev") || lower.includes("programming") || lower.includes("build") || lower.includes("bug")) {
        const responses = [
          "Facts! Learned this the hard way on my last project. Wish someone told me earlier 😅",
          "This! I've been saying this for years. More people need to hear it.",
          "100%. Made this exact mistake last month and spent 3 hours debugging lol",
          "So true. Saving this for my team because they need to see this ASAP",
          "Hard agree. This is the stuff they don't teach in bootcamps unfortunately",
          "Real talk right here. Wish I knew this when I was starting out!",
          "Exactly. Experience taught me this the expensive way 💸",
          "Preach! This needs to be in every CS curriculum.",
          "Thank you for this. Sending to every junior dev I know.",
          "This should be pinned. Golden advice right here.",
        ];
        return responses[Math.floor(Math.random() * responses.length)];
      }

      if (lower.includes("finally") || lower.includes("achieved") || lower.includes("milestone") || lower.includes("hit") || lower.includes("reached")) {
        const responses = [
          "Yooo congrats! That's huge! 🎉 What's next on your list?",
          "Let's goooo! 🔥 How long did it take you to get here?",
          "Love to see it! What was the biggest challenge you faced?",
          "Inspiring fr. Any tips for people trying to do the same?",
          "Well deserved! The grind paid off 💪",
          "This is awesome! Celebrating with you 🥳",
          "Amazing achievement! Keep crushing it!",
          "So happy for you! What advice would you give your past self?",
          "Incredible! The consistency really shows. Congrats!",
          "This is what hard work looks like! Respect 🙌",
        ];
        return responses[Math.floor(Math.random() * responses.length)];
      }

      if (lower.includes("i ") || lower.includes("my ") || lower.includes("feeling") || lower.includes("struggling") || lower.includes("anyone else")) {
        const responses = [
          "Felt this in my soul 😭 You're not alone!",
          "Bruh same. Thought it was just me lol",
          "This is too relatable. Are you watching me? 😂",
          "Every. Single. Time. Glad I'm not the only one",
          "Real talk. Thanks for sharing this, needed to hear it today 🙏",
          "The accuracy is scary 💀",
          "Same energy. We're all in this together!",
          "You put into words what I couldn't explain. Thank you!",
          "This hits different when you've been there. Sending support! 💪",
          "Relate to this so hard. You got this!",
        ];
        return responses[Math.floor(Math.random() * responses.length)];
      }

      const responses = [
        "This is it right here 💯",
        "Facts. No cap.",
        "Saving this. Too good not to share!",
        "This needs more eyes. Everyone should see this",
        "Real talk. Appreciate you sharing this 🙏",
        "Never thought about it this way. Great perspective!",
        "This hits different. Needed to see this today",
        "So true! This is underrated fr",
        "Spot on. You just put into words what I've been thinking",
        "Yep. This is the way.",
        "Absolutely. More people need to understand this.",
        "Perfect timing. Was just thinking about this!",
        "Couldn't have said it better myself. 🎯",
        "This right here. Saving for later!",
        "100% this. No arguments.",
      ];
      return responses[Math.floor(Math.random() * responses.length)];
    }

    function isRecentTweet(timeText) {
      if (!timeText) return false;
      
      const lower = timeText.toLowerCase();
      
      if (lower.match(/^\d+m$/)) return true;
      if (lower.match(/^\d+h$/)) return true;
      
      if (lower.includes('d') || lower.includes('jan') || lower.includes('feb') || 
          lower.includes('mar') || lower.includes('apr') || lower.includes('may') || 
          lower.includes('jun') || lower.includes('jul') || lower.includes('aug') || 
          lower.includes('sep') || lower.includes('oct') || lower.includes('nov') || 
          lower.includes('dec') || lower.match(/\d{4}/)) {
        return false;
      }

      return true;
    }

    // 🧹 Cleanup
    async function cleanupAllNonFollowers(page, progress) {
      try {
        console.log("🔍 Checking for non-followers...\n");

        await page.goto("https://x.com/home", { timeout: 60000 });
        await page.waitForTimeout(3000);

        const profileLink = await page.$('a[href*="/"][data-testid="AppTabBar_Profile_Link"]');
        if (profileLink) {
          await profileLink.click();
          await page.waitForTimeout(3000);
        }

        const currentUrl = page.url();
        const username = currentUrl.split('/').pop().split('?')[0];

        await page.goto(`https://x.com/${username}/following`, { timeout: 60000 });
        await page.waitForTimeout(5000);

        for (let i = 0; i < 5; i++) {
          await page.evaluate(() => window.scrollBy(0, 1000));
          await page.waitForTimeout(2000);
        }

        const followingElements = await page.$$('div[data-testid="UserCell"]');
        const followingList = [];

        for (const elem of followingElements.slice(0, 100)) {
          try {
            const usernameElem = await elem.$('a[role="link"]');
            if (usernameElem) {
              const href = await usernameElem.evaluate(el => el.href);
              const user = href.split('/').pop();
              followingList.push(user);
            }
          } catch (err) {
            continue;
          }
        }

        await page.goto(`https://x.com/${username}/followers`, { timeout: 60000 });
        await page.waitForTimeout(5000);

        for (let i = 0; i < 5; i++) {
          await page.evaluate(() => window.scrollBy(0, 1000));
          await page.waitForTimeout(2000);
        }

        const followerElements = await page.$$('div[data-testid="UserCell"]');
        const followersList = [];

        for (const elem of followerElements.slice(0, 150)) {
          try {
            const usernameElem = await elem.$('a[role="link"]');
            if (usernameElem) {
              const href = await usernameElem.evaluate(el => el.href);
              const user = href.split('/').pop();
              followersList.push(user);
            }
          } catch (err) {
            continue;
          }
        }

        const nonFollowers = followingList.filter(user => !followersList.includes(user));

        if (nonFollowers.length === 0) {
          console.log("✅ Everyone follows back!\n");
          return;
        }

        const toUnfollow = nonFollowers.slice(0, 20);
        let unfollowed = 0;

        for (const user of toUnfollow) {
          try {
            await page.goto(`https://x.com/${user}`, { timeout: 30000 });
            await page.waitForTimeout(3000);

            const unfollowButton = await page.$('div[data-testid$="unfollow"]');

            if (unfollowButton) {
              await unfollowButton.click();
              await page.waitForTimeout(1000);

              const confirmButton = await page.$('div[data-testid="confirmationSheetConfirm"]');
              if (confirmButton) {
                await confirmButton.click();
                await page.waitForTimeout(2000);
                
                progress.unfollowedAccounts++;
                unfollowed++;
              }
            }

            await page.waitForTimeout(3000);
          } catch (err) {
            continue;
          }
        }

        console.log(`\n✨ Unfollowed ${unfollowed} accounts\n`);

      } catch (err) {
        console.error(`❌ Cleanup error: ${err.message}\n`);
      }
    }

    // 💼 QUOTE TWEET JOB POSTINGS (IMPRESSION MACHINE!)
    async function findAndQuoteTweetJobs(page, progress, count = 5) {
      console.log(`\n💼 Finding ${count} job posts to quote tweet...\n`);

      let quoted = 0;

      for (const jobBoard of jobBoards) {
        if (quoted >= count) break;

        try {
          console.log(`🔎 Checking @${jobBoard} for job posts...`);

          await page.goto(`https://x.com/${jobBoard}`, { timeout: 60000 });
          await page.waitForTimeout(5000);

          const tweets = await page.$$('article[data-testid="tweet"]');

          for (const tweet of tweets.slice(0, 10)) {
            if (quoted >= count) break;

            try {
              const tweetLink = await tweet.$('a[href*="/status/"]');
              if (!tweetLink) continue;

              const tweetUrl = await tweetLink.evaluate(el => el.href);

              if (progress.quotedJobs.includes(tweetUrl)) continue;

              const tweetTextElement = await tweet.$('div[data-testid="tweetText"]');
              if (!tweetTextElement) continue;

              const tweetText = await tweetTextElement.evaluate(el => el.innerText);

              const jobKeywords = ['hiring', 'job', 'position', 'opportunity', 'looking for', 'join our team', 'apply', 'remote', 'developer', 'engineer'];
              const isJobPost = jobKeywords.some(keyword => 
                tweetText.toLowerCase().includes(keyword)
              );

              if (!isJobPost) continue;

              console.log(`💼 Found job: "${tweetText.substring(0, 60)}..."`);

              // QUOTE TWEET instead of retweet!
              const retweetButton = await tweet.$('button[data-testid="retweet"]');
              if (!retweetButton) continue;

              await retweetButton.click();
              await page.waitForTimeout(1000);

              // Click "Quote" option
              const quoteButton = await page.$('a[href*="/compose/tweet"]');
              if (quoteButton) {
                await quoteButton.click();
                await page.waitForTimeout(3000);

                // Add your quote text
                const quoteResponse = jobQuoteResponses[Math.floor(Math.random() * jobQuoteResponses.length)];
                
                const quoteBox = await page.waitForSelector(
                  'div[role="textbox"][contenteditable="true"]',
                  { timeout: 10000 }
                );
                
                await quoteBox.click();
                await quoteBox.type(quoteResponse, { delay: 50 });

                await page.waitForTimeout(1000);

                const postButton = page.getByRole("button", { name: /^(Post|Tweet)$/i });
                await postButton.waitFor({ state: "visible", timeout: 10000 });
                await postButton.click();

                await page.waitForTimeout(3000);

                progress.quotedJobs.push(tweetUrl);
                progress.jobsQuoteTweeted++;
                quoted++;

                console.log(`✅ Quote tweeted job (${quoted}/${count})\n`);

                await page.waitForTimeout(10000); // Rate limiting
              }

            } catch (err) {
              console.log(`⚠️ Error: ${err.message}`);
              continue;
            }
          }

        } catch (err) {
          console.log(`⚠️ Error checking @${jobBoard}: ${err.message}`);
        }
      }

      console.log(`\n✨ Quote tweeted ${quoted} job listings!\n`);
      return quoted;
    }

    // 🔥 FOLLOW PEOPLE WHO COMMENT ON MY POSTS (THEY'RE ENGAGED!)
    async function followEngagedUsers(page, progress, count = 10) {
      console.log(`\n🔥 Following ${count} people who engage with me...\n`);

      try {
        // Go to notifications
        await page.goto("https://x.com/notifications", { timeout: 60000 });
        await page.waitForTimeout(5000);

        const notifications = await page.$$('div[data-testid="cellInnerDiv"]');
        let followed = 0;

        for (const notif of notifications.slice(0, 30)) {
          if (followed >= count) break;

          try {
            // Check if it's a reply/mention
            const text = await notif.evaluate(el => el.textContent);
            
            if (text.includes('replied') || text.includes('mentioned')) {
              // Get username
              const usernameLink = await notif.$('a[href^="/"][role="link"]');
              if (!usernameLink) continue;

              const href = await usernameLink.evaluate(el => el.href);
              const username = href.split('/')[3];

              if (!username || username.includes('notifications')) continue;

              console.log(`👤 Found engaged user: @${username}`);

              // Go to their profile
              await page.goto(`https://x.com/${username}`, { timeout: 30000 });
              await page.waitForTimeout(3000);

              // Follow them
              const followButton = await page.$('div[data-testid$="follow"]');
              if (!followButton) {
                console.log(`⏭️ Already following @${username}`);
                continue;
              }

              const buttonText = await followButton.evaluate(el => el.textContent);
              if (!buttonText.includes('Follow')) continue;

              await followButton.click();
              await page.waitForTimeout(2000);

              progress.followedAccounts++;
              progress.followedUsers[username] = Date.now();
              progress.engagementHunters[username] = true;
              followed++;

              console.log(`✅ Followed @${username} (${followed}/${count}) - They engage with you!`);

              await page.waitForTimeout(5000);

              // Go back to notifications
              await page.goto("https://x.com/notifications", { timeout: 60000 });
              await page.waitForTimeout(3000);
            }

          } catch (err) {
            continue;
          }
        }

        console.log(`\n✨ Followed ${followed} engaged users!\n`);
        return followed;

      } catch (err) {
        console.error(`❌ Error: ${err.message}\n`);
        return 0;
      }
    }

    // 🎯 COMMENT ON HIGH-ENGAGEMENT POSTS
    async function commentOnViralPost() {
      return await retryOperation(async () => {
        const account = getHighEngagementAccount();

        console.log(`\n🔥 Targeting high-engagement account: @${account}...`);

        await page.goto(`https://x.com/${account}`, { timeout: 60000 });
        await page.waitForTimeout(4000);

        const tweets = await page.$$('article[data-testid="tweet"]');

        if (tweets.length === 0) {
          throw new Error("No tweets found");
        }

        let validTweet = null;
        let tweetText = "";
        let tweetAge = "";
        let tweetUrl = "";

        for (const tweet of tweets.slice(0, 15)) {
          try {
            const tweetLink = await tweet.$('a[href*="/status/"]');
            if (!tweetLink) continue;
            
            tweetUrl = await tweetLink.evaluate(el => el.href);
            
            if (progress.commentedTweets.includes(tweetUrl)) continue;

            const timeElement = await tweet.$('time');
            if (!timeElement) continue;
            
            tweetAge = await timeElement.evaluate(el => el.textContent || '');
            
            if (!isRecentTweet(tweetAge)) continue;

            const tweetTextElement = await tweet.$('div[data-testid="tweetText"]');
            if (!tweetTextElement) continue;
            
            tweetText = await tweetTextElement.evaluate(el => el.innerText);
            
            const sensitiveKeywords = [
              "died", "death", "passed away", "rip", "rest in peace",
              "tragedy", "sad news", "heartbreak", "condolences", "prayers"
            ];
            const isSensitive = sensitiveKeywords.some(keyword =>
              tweetText.toLowerCase().includes(keyword)
            );

            if (isSensitive) continue;

            validTweet = tweet;
            break;

          } catch (err) {
            continue;
          }
        }

        if (!validTweet) {
          throw new Error(`No valid tweets on @${account}`);
        }

        const comment = generateAuthenticComment(tweetText);
        const addFollowMessage = Math.random() < 0.5; // 50% chance
        const finalComment = addFollowMessage 
          ? `${comment}\n\n(I follow back! 👋)` 
          : comment;

        console.log(`💬 Commenting: "${finalComment.substring(0, 60)}..."`);

        const replyButton = await validTweet.waitForSelector(
          'button[data-testid="reply"]',
          { timeout: 5000 }
        );
        await replyButton.click();
        await page.waitForTimeout(2000);

        const commentBox = await page.waitForSelector(
          'div[role="textbox"][contenteditable="true"]',
          { timeout: 10000 }
        );
        await commentBox.click();
        await commentBox.type(finalComment, { delay: 50 });

        await page.waitForTimeout(1000);

        const replyPostButton = page.getByRole("button", {
          name: /^(Reply|Post)$/i,
        });
        await replyPostButton.waitFor({ state: "visible", timeout: 10000 });
        await replyPostButton.click();

        await page.waitForTimeout(3000);

        progress.commentedTweets.push(tweetUrl);

        console.log(`✅ Commented on @${account}'s viral post!`);
        
        return { account, tweetAge, comment: finalComment };
      }, 5);
    }

    async function autoLikePosts(page, progress, count = 1) {
      try {
        await page.goto("https://x.com/home", { timeout: 60000 });
        await page.waitForTimeout(4000);

        const tweets = await page.$$('article[data-testid="tweet"]');
        let liked = 0;

        for (const tweet of tweets.slice(0, 10)) {
          if (liked >= count) break;

          try {
            const likeButton = await tweet.$('button[data-testid="like"]');
            if (!likeButton) continue;

            const isLiked = await likeButton.evaluate(el => 
              el.querySelector('[data-testid="unlike"]') !== null
            );

            if (isLiked) continue;

            await likeButton.click();
            await page.waitForTimeout(1000);

            progress.likesGiven++;
            liked++;

            await page.waitForTimeout(2000);

          } catch (err) {
            continue;
          }
        }

        return liked;

      } catch (err) {
        return 0;
      }
    }

    async function postTweet() {
      return await retryOperation(async () => {
        const tweet = getRandomUnusedTweet();

        await page.goto("https://x.com/compose/tweet", { timeout: 60000 });
        await page.waitForTimeout(3000);

        const tweetBox = await page.waitForSelector(
          'div[role="textbox"][contenteditable="true"]',
          { timeout: 60000 }
        );
        await tweetBox.click();
        await tweetBox.type(tweet, { delay: 50 });

        await page.waitForTimeout(1000);

        const postButton = page.getByRole("button", {
          name: /^(Post|Tweet)$/i,
        });
        await postButton.waitFor({ state: "visible", timeout: 10000 });
        await postButton.click();

        await page.waitForTimeout(3000);

        progress.usedTweets.push(tweet);

        console.log(`✅ Posted: ${tweet.substring(0, 70)}...`);
        return tweet;
      });
    }

    // 🚀 MAIN SESSION - IMPRESSION MAXIMIZER
    console.log("🚀 Starting MASSIVE GROWTH Session\n");
    console.log("🎯 GOAL: 5 MILLION IMPRESSIONS");
    console.log("📊 Session Plan:");
    console.log("   - 8 diverse tweets (more content = more impressions)");
    console.log("   - 30 comments on VIRAL posts (massive reach)");
    console.log("   - 5 job quote tweets (your impressions!)");
    console.log("   - Follow 10 people who engage with YOU");
    console.log("   - Auto-like every minute\n");

    // Quote tweet jobs FIRST (instant impressions!)
    await findAndQuoteTweetJobs(page, progress, 5);
    saveProgress(progress);

    // Follow people who engage with you
    await followEngagedUsers(page, progress, 10);
    saveProgress(progress);

    const tweetsPerSession = 8; // More tweets = more impressions!
    const commentsPerSession = 30; // MASSIVE commenting for reach
    let sessionTweetsPosted = 0;
    let sessionCommentsPosted = 0;

    const sessionDurationMs = 3 * 60 * 60 * 1000;
    const tweetIntervalMs = sessionDurationMs / tweetsPerSession;
    const commentIntervalMs = sessionDurationMs / commentsPerSession;
    const likeIntervalMs = 60 * 1000;

    let nextTweetTime = Date.now();
    let nextCommentTime = Date.now() + 3 * 60 * 1000;
    let nextLikeTime = Date.now() + 60 * 1000;

    while (
      sessionTweetsPosted < tweetsPerSession ||
      sessionCommentsPosted < commentsPerSession
    ) {
      const now = Date.now();

      if (sessionTweetsPosted < tweetsPerSession && now >= nextTweetTime) {
        try {
          await postTweet();
          sessionTweetsPosted++;
          saveProgress(progress);
          nextTweetTime = now + tweetIntervalMs;
          console.log(`📊 ${sessionTweetsPosted}/${tweetsPerSession} tweets, ${sessionCommentsPosted}/${commentsPerSession} comments\n`);
        } catch (err) {
          console.error(`❌ Tweet failed`);
          nextTweetTime = now + 5 * 60 * 1000;
        }
      }

      if (sessionCommentsPosted < commentsPerSession && now >= nextCommentTime) {
        try {
          await commentOnViralPost(); // Comment on HIGH ENGAGEMENT posts!
          sessionCommentsPosted++;
          saveProgress(progress);
          nextCommentTime = now + commentIntervalMs;
          console.log(`📊 ${sessionTweetsPosted}/${tweetsPerSession} tweets, ${sessionCommentsPosted}/${commentsPerSession} comments\n`);
        } catch (err) {
          console.error(`❌ Comment failed`);
          nextCommentTime = now + 2 * 60 * 1000;
        }
      }

      if (now >= nextLikeTime) {
        try {
          await autoLikePosts(page, progress, 1);
          saveProgress(progress);
          nextLikeTime = now + likeIntervalMs;
        } catch (err) {
          nextLikeTime = now + likeIntervalMs;
        }
      }

      await page.waitForTimeout(10 * 1000);
    }

    progress.sessionsToday++;
    saveProgress(progress);

    console.log(`\n✨ SESSION ${progress.sessionsToday}/3 COMPLETE! ✨`);
    console.log(`🔥 IMPRESSION STRATEGY EXECUTED!`);
    console.log(`📈 This session: ${sessionTweetsPosted} tweets, ${sessionCommentsPosted} comments, 5 job quotes`);
    console.log(`📊 All-time: ${progress.tweetsPosted + sessionTweetsPosted} tweets, ${progress.commentsPosted + sessionCommentsPosted} comments`);
    console.log(`💼 Job quotes (YOUR impressions): ${progress.jobsQuoteTweeted}`);
    console.log(`👥 Follows: ${progress.followedAccounts} | Unfollows: ${progress.unfollowedAccounts}`);
    console.log(`❤️ Likes: ${progress.likesGiven}`);
    console.log(`\n🎯 Keep running 3x daily to hit 5M impressions! 🚀\n`);

    await browser.close();
    return true;
    
  } catch (err) {
    console.error("\n❌ ERROR:", err.message);
    if (browser) {
      try {
        await browser.close();
      } catch (e) {}
    }
    return true;
  }
}

(async () => {
  console.log("🤖 Twitter IMPRESSION MAXIMIZER - 5M Goal 🚀\n");
  await runSession();
  con
  sole.log("\n💡 Run 3x daily for maximum growth!");
})();