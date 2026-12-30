// ============================================================
// DORO SURVIVORS 2.0 — Config: 6 Doros, 10 Weapons, 3 Maps, Bosses & Achievements
// ============================================================

export const STORAGE_KEY = 'doro_survivors_save_v2';

export const I18N = {
  zh: {
    gameTitle: 'DORO 倖存者 2.0',
    gameSubtitle: '勝利女神：橘子與失樂園的無雙生存戰',
    selectChar: '選擇你的 Doro',
    selectMap: '選擇戰場地圖',
    startBattle: '開始出擊！',
    shopBtn: '橘子商店',
    codexBtn: '成就與圖鑑',
    customImgBtn: '自訂 Doro 圖片',
    customImgClear: '恢復預設 Doro',
    avatarTooBig: '圖片太大，請選 15 MB 以內的檔案',
    avatarBadFile: '無法讀取這個檔案，請換一張圖片',
    avatarNoSpace: '瀏覽器儲存空間不足，頭像沒有存起來',
    bestTime: '最長存活',
    bestKills: '最高擊殺',
    coins: '橘子幣',
    controlsHint: 'WASD / 方向鍵 / 滑鼠拖曳移動 • 空白鍵：全爆裂 FULL BURST • P：暫停 • M：靜音 • 🎮 可用手把',
    hp: '生命',
    level: '等級',
    kills: '擊殺',
    burstReady: 'FULL BURST 就緒！[Space]',
    burstActive: '全爆裂時間！！',
    burstCharging: '爆裂充能',
    levelUpTitle: 'LEVEL UP！選擇強化',
    levelUpSub: '從伊甸補給箱中挑選一項強化',
    rerollBtn: '重骰選項',
    skipHealBtn: '跳過並回復 20% HP',
    newTag: 'NEW',
    evolveTag: '★ 超武進化',
    synergyHint: '超武搭配',
    chestTitle: '伊甸寶箱開啟！',
    chestSub: 'Doro 在萊徹殘骸裡翻出了好東西！',
    chestClaim: '收下戰利品',
    pauseTitle: '戰鬥暫停',
    resume: '繼續戰鬥',
    restart: '重新開始',
    backToTitle: '返回主選單',
    settingsTitle: '設定',
    setMusic: '音樂音量',
    setSfx: '音效音量',
    setShake: '畫面震動與運鏡',
    setFlash: '畫面閃光',
    setDamageNums: '傷害數字',
    settingsClose: '完成',
    gameArea: '遊戲畫面',
    muteBtn: '靜音（M）',
    pauseBtn: '暫停（P）',
    xpBar: '經驗值',
    achThisRun: '🏆 本局達成：{names}（可於圖鑑領獎）',
    gameOverTitle: 'Doro 倒下了...',
    gameOverSub: '橘子還沒吃完，下次一定行！',
    victoryTitle: '失樂園制霸！VICTORY',
    victorySub: '萊徹女王已被 Doro 徹底淨化！',
    continueEndless: '進入無盡模式',
    playAgain: '再來一局',
    damageReport: '武器傷害統計',
    survivedTime: '存活時間',
    totalKills: '擊殺萊徹',
    finalLevel: '最終等級',
    coinsEarned: '獲得橘子幣',
    shopTitle: '伊甸橘子商店',
    shopSub: '使用橘子幣永久強化所有 Doro 能力',
    shopReset: '重置並退還',
    shopClose: '返回',
    buy: '強化',
    maxed: '已滿級',
    codexTitle: '成就與圖鑑',
    codexSub: '領取成就獎勵，查看超武進化配方和敵人弱點',
    tabAchievements: '成就獎勵',
    tabRecipes: '超武配方',
    tabEnemies: '敵人圖鑑',
    difficulty: '難度',
    buildNeeds: '進化需要：{list}',
    buildReady: '可以進化了！升級時選它',
    lockedHard: '先通關一次就會開放',
    lockedNightmare: '先在困難難度通關',
    unlockedDifficulty: '🔓 新難度開放：{name}',
    dailyBtn: '每日挑戰',
    dailyTitle: '今日挑戰',
    dailySub: '每天換一組，大家都一樣。不計商店升級，比的是技術。',
    dailyReward: '今天第一次通關可得 🍊 {coins}',
    dailyPaid: '今天的通關獎勵已領取',
    dailyBest: '今日最佳：{result}・擊殺 {kills}',
    dailyNone: '今天還沒挑戰過',
    dailyWon: '通關',
    dailyStart: '開始挑戰',
    dailyBonus: '📅 今日挑戰通關獎勵 +{coins} 🍊',
    allMaps: '每張地圖',
    claimReward: '領取',
    claimed: '已領取',
    bossIncoming: '⚠ 警告：暴君級萊徹接近中 ⚠',
    trainIncoming: '🚂 警告：暴君級列車「亞爾特艾森」進站！！',
    bossDefeated: '💥 暴君級萊徹擊破！',
    queenPhase2: '👑 女王覺醒！螺旋彈幕與援軍來襲',
    queenPhase3: '👑 女王狂暴！小心衝刺',
    swarmIncoming: '⚠ 萊徹大軍包圍網來襲！',
    thiefIncoming: '🍊 偷橘子怪出現！快攔截牠！',
    feverIncoming: '🌟 黃金橘子狂潮！金幣雙倍＋全圖橘子雨！',
    evolvedBanner: '★ 超武進化完成！',
    speedBoostBanner: '⚡ 方舟加速道！極速爆發！',
    tipBud: '🌷 花苞來襲：打倒後會爆開，別站在原地',
    tipPollinator: '🦋 授粉蛾會幫敵人補血，優先打掉',
    tipRider: '🏍️ 霓虹機車！離開亮起的車道',
    tipPylon: '⚡ 電網雙子：打掉一台，電線就斷',
    tipShell: '🧊 冰殼兵：先打破冰殼',
    tipSkater: '⛸️ 滑冰者會高速衝過頭，側身閃開',
    tipColossus: '❄️ 冰甲展開！碰觸發光結晶打破它',
    frostNovaBanner: '❄️ 冰霜結晶碎裂！萊徹凍結！',
    crateBanner: '📦 擊破橘子補給箱！',
    achUnlockedBanner: '🏆 達成新成就！可於圖鑑領獎',
    weaponSlots: '武器',
    passiveSlots: '被動',
    endlessMode: '無盡模式',
    healPickup: '+HP 鮮甜橘子！',
    magnetPickup: '全圖經驗磁吸！',
    bombPickup: 'DORO 粉紅核爆！',
    reviveShout: 'Doro 奇蹟復活！',
  },
  en: {
    gameTitle: 'DORO SURVIVORS 2.0',
    gameSubtitle: 'Goddess of Mandarins: Paradise Bullet-Heaven',
    selectChar: 'Choose Your Doro',
    selectMap: 'Select Battlefield',
    startBattle: 'DEPLOY!',
    shopBtn: 'Orange Shop',
    codexBtn: 'Codex',
    customImgBtn: 'Custom Doro Image',
    customImgClear: 'Reset Default Doro',
    avatarTooBig: 'Image is too large. Choose one under 15 MB',
    avatarBadFile: 'Could not read that file. Try another image',
    avatarNoSpace: 'Browser storage is full, so the avatar was not saved',
    bestTime: 'Best Time',
    bestKills: 'Max Kills',
    coins: 'Orange Coins',
    controlsHint: 'WASD / Arrows / Mouse Drag to Move • Space: FULL BURST • P: Pause • M: Mute • 🎮 Controller works too',
    hp: 'HP',
    level: 'LV',
    kills: 'KILLS',
    burstReady: 'FULL BURST READY! [Space]',
    burstActive: 'FULL BURST ACTIVE!!',
    burstCharging: 'BURST',
    levelUpTitle: 'LEVEL UP! CHOOSE UPGRADE',
    levelUpSub: 'Pick one tactical enhancement from Eden Supply',
    rerollBtn: 'Reroll',
    skipHealBtn: 'Skip & Heal 20% HP',
    newTag: 'NEW',
    evolveTag: '★ EVOLUTION',
    synergyHint: 'Evolves with',
    chestTitle: 'EDEN CHEST OPENED!',
    chestSub: 'Doro looted shiny treasures from the Rapture!',
    chestClaim: 'CLAIM LOOT',
    pauseTitle: 'PAUSED',
    resume: 'Resume',
    restart: 'Restart',
    backToTitle: 'Title Screen',
    settingsTitle: 'Settings',
    setMusic: 'Music volume',
    setSfx: 'Sound volume',
    setShake: 'Shake & camera moves',
    setFlash: 'Screen flashes',
    setDamageNums: 'Damage numbers',
    settingsClose: 'Done',
    gameArea: 'Game screen',
    muteBtn: 'Mute (M)',
    pauseBtn: 'Pause (P)',
    xpBar: 'Experience',
    achThisRun: '🏆 Unlocked this run: {names} (claim in Codex)',
    gameOverTitle: 'Doro Fainted...',
    gameOverSub: 'So many oranges left uneaten. Try again!',
    victoryTitle: 'PARADISE CLEARED! VICTORY',
    victorySub: 'The Rapture Queen bowed before Doro!',
    continueEndless: 'Continue Endless',
    playAgain: 'Play Again',
    damageReport: 'Weapon Damage Report',
    survivedTime: 'Time Survived',
    totalKills: 'Raptures Slain',
    finalLevel: 'Final Level',
    coinsEarned: 'Orange Coins Earned',
    shopTitle: 'Eden Orange Shop',
    shopSub: 'Permanent upgrades applied to all Doros',
    shopReset: 'Refund All',
    shopClose: 'Close',
    buy: 'Upgrade',
    maxed: 'MAX',
    codexTitle: 'Codex & Achievements',
    codexSub: 'Claim achievement coins, find Super Weapon recipes and learn how each enemy fights',
    tabAchievements: 'Achievements',
    tabRecipes: 'Evo Recipes',
    tabEnemies: 'Enemies',
    difficulty: 'Difficulty',
    buildNeeds: 'To evolve: {list}',
    buildReady: 'Ready to evolve! Pick it at the next level-up',
    lockedHard: 'Win once to unlock',
    lockedNightmare: 'Win on Hard to unlock',
    unlockedDifficulty: '🔓 New difficulty: {name}',
    dailyBtn: 'Daily',
    dailyTitle: "Today's Challenge",
    dailySub: 'A new setup each day, the same for everyone. Shop upgrades do not count, only skill.',
    dailyReward: 'First win today earns 🍊 {coins}',
    dailyPaid: "Today's reward is already yours",
    dailyBest: "Today's best: {result} • {kills} kills",
    dailyNone: 'Not played yet today',
    dailyWon: 'won',
    dailyStart: 'Start Challenge',
    dailyBonus: "📅 Today's challenge won: +{coins} 🍊",
    allMaps: 'Every map',
    claimReward: 'Claim',
    claimed: 'Claimed',
    bossIncoming: '⚠ WARNING: TYRANT-CLASS RAPTURE ⚠',
    trainIncoming: '🚂 WARNING: TYRANT TRAIN ALTEISEN INBOUND!!',
    bossDefeated: '💥 TYRANT DESTROYED!',
    queenPhase2: '👑 THE QUEEN AWAKENS! SPIRALS & MINIONS',
    queenPhase3: '👑 THE QUEEN IS ENRAGED! WATCH THE DASH',
    swarmIncoming: '⚠ RAPTURE SWARM ENCIRCLEMENT!',
    thiefIncoming: '🍊 ORANGE THIEF SPOTTED! CATCH IT!',
    feverIncoming: '🌟 GOLDEN MANDARIN FEVER! 2× COINS & RAIN!',
    evolvedBanner: '★ WEAPON EVOLVED!',
    speedBoostBanner: '⚡ ARK BOOST PAD! TURBO SURGE!',
    tipBud: '🌷 BUDS BURST AFTER THEY FALL, KEEP MOVING',
    tipPollinator: '🦋 POLLINATORS HEAL ENEMIES, TAKE THEM FIRST',
    tipRider: '🏍️ NEON RIDERS! LEAVE THE LIT LANE',
    tipPylon: '⚡ DESTROY ONE PYLON TO CUT THE WIRE',
    tipShell: '🧊 ICE SHELLS: BREAK THE ICE FIRST',
    tipSkater: '⛸️ SKATERS OVERSHOOT, SIDESTEP THEM',
    tipColossus: '❄️ TOUCH A GLOWING CRYSTAL TO BREAK ITS ARMOUR',
    frostNovaBanner: '❄️ FROST CRYSTAL SHATTERED! ENEMIES FROZEN!',
    crateBanner: '📦 ORANGE SUPPLY CRATE BROKEN!',
    achUnlockedBanner: '🏆 ACHIEVEMENT UNLOCKED! Check Codex',
    weaponSlots: 'Weapons',
    passiveSlots: 'Passives',
    endlessMode: 'ENDLESS',
    healPickup: '+HP Juicy Orange!',
    magnetPickup: 'XP Vacuum!',
    bombPickup: 'DORO PINK NOVA!',
    reviveShout: 'Doro Miracle Revive!',
  },
};

export const MAPS = [
  {
    id: 'eden',
    icon: '🌸',
    name: { zh: '伊甸櫻花廣場', en: 'Eden Sakura Plaza' },
    mechanic: { zh: '場上隨機出現「橘子補給箱 📦」，打破掉落回血/磁鐵/炸彈！', en: 'Destructible Orange Supply Crates 📦 drop heals, magnets & bombs!' },
  },
  {
    id: 'ark',
    icon: '🌃',
    name: { zh: '方舟霓虹都市', en: 'Ark Neon District' },
    mechanic: { zh: '踩上「霓虹加速道 ⚡」觸發 3 秒極速移動與射速爆發！', en: 'Step on Neon Boost Pads ⚡ for 3s turbo speed & fire-rate surge!' },
  },
  {
    id: 'snow',
    icon: '❄️',
    name: { zh: '失樂園雪原', en: 'Paradise Frostlands' },
    mechanic: { zh: '擊碎「冰霜結晶 ❄️」引爆寒冰新星，大範圍凍結並傷害萊徹！', en: 'Shatter Frost Crystals ❄️ to flash-freeze & damage nearby Raptures!' },
  },
];

export const CHARACTERS = [
  {
    id: 'classic',
    variant: 'classic',
    name: { zh: '經典 Doro', en: 'Classic Doro' },
    title: { zh: '橘子守護者', en: 'Mandarin Guardian' },
    desc: {
      zh: '最經典的粉紅迷因生物。能力均衡，自帶「飛天橘子」，爆裂充能 +15%。',
      en: 'Iconic pink meme gremlin. Balanced stats, Flying Mandarin & +15% Burst charge.',
    },
    burst: {
      name: { zh: '橘子雨', en: 'Orange Rain' },
      desc: { zh: '橘子從天而降，邊打邊補血', en: 'Oranges fall from the sky, hitting foes and healing you' },
    },
    startWeapon: 'orange',
    color: '#ff6eb4',
    stats: { maxHp: 125, speed: 205, might: 1.1, cooldown: 0.95, area: 1.05, magnet: 98, burstRate: 1.15, critBonus: 0.02 },
  },
  {
    id: 'eden',
    variant: 'eden',
    name: { zh: '伊甸機甲 Doro', en: 'Eden Mecha Doro' },
    title: { zh: '失樂園審判官', en: 'Paradise Arbiter' },
    desc: {
      zh: '裝備高科技光環。自帶「失樂園聖光」，傷害 +20%、範圍 +15%。',
      en: 'High-tech halo unit. Starts with Paradise Beam, +20% Might & +15% Area.',
    },
    burst: {
      name: { zh: '聖光掃射', en: 'Holy Sweep' },
      desc: { zh: '巨大光束貫穿全場，繞著自己掃一整圈', en: 'A huge beam shines both ways and turns one full circle' },
    },
    startWeapon: 'beam',
    color: '#38efdb',
    stats: { maxHp: 130, speed: 192, might: 1.2, cooldown: 0.94, area: 1.15, magnet: 92, burstRate: 1.0, critBonus: 0.04 },
  },
  {
    id: 'gremlin',
    variant: 'gremlin',
    name: { zh: '狂暴橘子 Doro', en: 'Orange Gremlin' },
    title: { zh: '高速掠奪者', en: 'Citrus Speedster' },
    desc: {
      zh: '頭頂大橘子的極速小怪獸！自帶 2 級「迴旋橘陣」，移速 +22%、拾取 +35%。',
      en: 'Turbo gremlin with an orange hat! Starts with level 2 Orbiting Mandarins, +22% Speed & +35% Magnet.',
    },
    burst: {
      name: { zh: '橘子衝刺', en: 'Orange Dash' },
      desc: { zh: '速度大增，把撞到的敵人彈飛', en: 'Run at top speed and send enemies flying' },
    },
    startWeapon: 'orbit',
    startLevel: 2, // two oranges alone rarely survive the first boss
    color: '#ff9f1c',
    stats: { maxHp: 130, speed: 245, might: 1.2, cooldown: 0.9, area: 1.0, magnet: 135, burstRate: 1.1, critBonus: 0.05 },
  },
  {
    id: 'scarlet',
    variant: 'scarlet',
    name: { zh: '紅蓮 Doro', en: 'Scarlet Doro' },
    title: { zh: '醉酒劍豪', en: 'Drunken Blademaster' },
    desc: {
      zh: '戴著大斗笠的劍術達人！自帶「紅蓮妖刀斬」，暴擊率 +16%、傷害 +18%。',
      en: 'Straw-hat swordmaster! Starts with Scarlet Katana, +16% Crit & +18% Might.',
    },
    burst: {
      name: { zh: '居合連斬', en: 'Iaido Flurry' },
      desc: { zh: '時間變慢，瞬間連斬附近的敵人', en: 'Time slows while you cut down everything nearby' },
    },
    startWeapon: 'katana',
    color: '#ff3864',
    stats: { maxHp: 125, speed: 218, might: 1.18, cooldown: 0.92, area: 1.1, magnet: 95, burstRate: 1.05, critBonus: 0.16 },
  },
  {
    id: 'snowwhite',
    variant: 'snowwhite',
    name: { zh: '白雪 Doro', en: 'Snow White Doro' },
    title: { zh: '七個小矮人', en: 'Seven Dwarves' },
    desc: {
      zh: '披風與重砲的荒野獵人！自帶「巨型橘子隕石」，血厚且範圍 +22%。',
      en: 'Cloaked heavy-ordnance hunter! Starts with Giant Orange Meteor, +22% Area & high HP.',
    },
    burst: {
      name: { zh: '巨型隕石', en: 'Giant Meteor' },
      desc: { zh: '蓄力後砸下一顆超大橘子', en: 'Charge up, then drop one enormous orange' },
    },
    startWeapon: 'meteor',
    color: '#e2e8f0',
    stats: { maxHp: 145, speed: 188, might: 1.22, cooldown: 1.0, area: 1.22, magnet: 95, burstRate: 1.0, critBonus: 0.08 },
  },
  {
    id: 'modernia',
    variant: 'modernia',
    name: { zh: '神罰 Doro', en: 'Modernia Doro' },
    title: { zh: '火力傾瀉者', en: 'Bullet Storm' },
    desc: {
      zh: '雙翼浮游砲火力全開！自帶「Doro 機槍砲台」，射速極快且爆裂充能 +25%。',
      en: 'Wing-pod firepower! Starts with Doro Gun Turret, rapid fire & +25% Burst charge.',
    },
    burst: {
      name: { zh: '全彈發射', en: 'All Barrels' },
      desc: { zh: '展開浮游砲，連射追蹤彈', en: 'Pods unfold and pour out homing missiles' },
    },
    startWeapon: 'turret',
    color: '#c77dff',
    stats: { maxHp: 115, speed: 205, might: 1.05, cooldown: 0.84, area: 1.05, magnet: 105, burstRate: 1.25, critBonus: 0.06 },
  },
];

export const PASSIVES = {
  basket: {
    id: 'basket',
    icon: '🧺',
    maxLevel: 5,
    name: { zh: '橘子提籃', en: 'Orange Basket' },
    desc: { zh: '每級增加全武器攻擊速度 +12%', en: '+12% Attack Speed per level' },
  },
  ribbon: {
    id: 'ribbon',
    icon: '🎀',
    maxLevel: 5,
    name: { zh: '粉紅緞帶', en: 'Pink Ribbon' },
    desc: { zh: '每級增加全武器傷害 +18%', en: '+18% All Weapon Damage per level' },
  },
  core: {
    id: 'core',
    icon: '⚡',
    maxLevel: 5,
    name: { zh: '伊甸充能核', en: 'Eden Core' },
    desc: { zh: '每級減少冷卻時間 9% 並加快爆裂充能', en: '-9% Cooldown & faster Burst charge' },
  },
  halo: {
    id: 'halo',
    icon: '😇',
    maxLevel: 5,
    name: { zh: '天使光環', en: 'Angel Halo' },
    desc: { zh: '每級擴大武器攻擊範圍 +16%', en: '+16% Weapon Area per level' },
  },
  paws: {
    id: 'paws',
    icon: '🐾',
    maxLevel: 5,
    name: { zh: '疾走肉球', en: 'Turbo Paws' },
    desc: { zh: '每級增加移動速度 +10% 與少量回血', en: '+10% Move Speed & tiny HP regen' },
  },
  magnet: {
    id: 'magnet',
    icon: '🧲',
    maxLevel: 5,
    name: { zh: '橘香磁鐵', en: 'Citrus Magnet' },
    desc: { zh: '每級擴大經驗吸取範圍 +32%', en: '+32% Pickup Range per level' },
  },
  rind: {
    id: 'rind',
    icon: '🛡️',
    maxLevel: 5,
    name: { zh: '厚橘皮護甲', en: 'Thick Rind' },
    desc: { zh: '每級減少受到的傷害 5%', en: '-5% Damage Taken per level' },
  },
};

export const WEAPONS = {
  orange: {
    id: 'orange',
    icon: '🍊',
    evolvedIcon: '🌟',
    maxLevel: 8,
    synergyPassive: 'basket',
    name: { zh: '飛天橘子', en: 'Flying Mandarin' },
    evolvedName: { zh: '黃金砂糖橘風暴', en: 'Golden Mandarin Storm' },
    desc: {
      zh: '朝最近萊徹投擲高速旋轉的大橘子，升級增加數量、穿透與爆裂果汁！',
      en: 'Hurls spinning mandarins at nearby Raptures. Scales count, pierce & splash!',
    },
    evolvedDesc: {
      zh: '【超武】無限連發巨型黃金砂糖橘，貫穿一切並炸開金色星辰碎片！',
      en: '[EVOLVED] Relentless barrage of giant piercing golden mandarins bursting into star shards!',
    },
    levelTips: {
      zh: ['發射 1 顆旋轉橘子', '橘子數量 +1，傷害 +29%', '穿透力 +1，飛行速度提升', '橘子數量 +1，冷卻縮短', '傷害 +15%，擊退增強', '橘子數量 +1，穿透力 +1', '傷害 +12%，冷卻縮短', '滿級！橘子數量 +3，可與【橘子提籃】進化'],
      en: ['Throws 1 spinning mandarin', '+1 Mandarin, +29% Damage', '+1 Pierce, faster speed', '+1 Mandarin, lower cooldown', '+15% Damage & knockback', '+1 Mandarin, +1 Pierce', '+12% Damage, lower cooldown', 'MAX! +3 Mandarins. Evolves with Orange Basket'],
    },
  },
  orbit: {
    id: 'orbit',
    icon: '🌀',
    evolvedIcon: '💫',
    maxLevel: 8,
    synergyPassive: 'halo',
    name: { zh: 'Doro 迴旋橘陣', en: 'Orbiting Mandarins' },
    evolvedName: { zh: '無限 Doro 絕對領域', en: 'Infinite Doro Domain' },
    desc: {
      zh: '召喚橘子與迷你 Doro 環繞自身高速旋轉，碾碎並擊退靠近的敵人。',
      en: 'Orbits mandarins & mini-Doros around you, shredding and knocking back swarms.',
    },
    evolvedDesc: {
      zh: '【超武】雙層永久高速旋轉的粉金 Doro 光輪，徹底粉碎接近的一切萊徹！',
      en: '[EVOLVED] Permanent dual-ring high-speed Doro & Golden Orange blender!',
    },
    levelTips: {
      zh: ['召喚 2 顆環繞橘子', '環繞數量 +1，半徑加大', '環繞數量 +1，傷害 +22%', '環繞數量 +1，持續更久', '傷害 +15%，持續更久', '環繞數量 +1，旋轉加速', '環繞數量 +1，半徑加大', '滿級！環繞數量 +1，可與【天使光環】進化'],
      en: ['Summons 2 orbiting mandarins', '+1 Orb, larger radius', '+1 Orb, +22% Damage', '+1 Orb, longer duration', '+15% Damage, longer duration', '+1 Orb, faster spin', '+1 Orb, larger radius', 'MAX! +1 Orb. Evolves with Angel Halo'],
    },
  },
  beam: {
    id: 'beam',
    icon: '⚡',
    evolvedIcon: '☄️',
    maxLevel: 8,
    synergyPassive: 'core',
    name: { zh: '失樂園聖光', en: 'Paradise Beam' },
    evolvedName: { zh: '方舟審判日', en: 'Ark Judgment' },
    desc: {
      zh: '鎖定高威脅萊徹降下粉紅伊甸軌道雷射，造成高額範圍爆發傷害。',
      en: 'Calls down orbital pink Eden lasers onto high-HP enemies for massive burst AoE.',
    },
    evolvedDesc: {
      zh: '【超武】連鎖降下青粉雙色軌道審判巨砲，並留下持續灼燒裂痕！',
      en: '[EVOLVED] Rapid chain of colossal cyan-pink orbital cannons scorching the battlefield!',
    },
    levelTips: {
      zh: ['降下 1 道伊甸聖光', '光柱數量 +1，範圍擴大', '傷害 +23%，冷卻縮短', '光柱數量 +1', '傷害 +16%，爆炸半徑擴大', '光柱數量 +1，冷卻縮短', '傷害 +12%，冷卻縮短', '滿級！光柱 +2，可與【伊甸充能核】進化'],
      en: ['Calls 1 orbital pink beam', '+1 Beam, bigger blast', '+23% Damage, lower cooldown', '+1 Beam', '+16% Damage, wider AoE', '+1 Beam, lower cooldown', '+12% Damage, lower cooldown', 'MAX! +2 Beams. Evolves with Eden Core'],
    },
  },
  nova: {
    id: 'nova',
    icon: '💥',
    evolvedIcon: '🌸',
    maxLevel: 8,
    synergyPassive: 'ribbon',
    name: { zh: 'Doro 魔性音波', en: 'Doro Screech Nova' },
    evolvedName: { zh: '超維度 Doro 病毒', en: 'Hyper Doro Virus' },
    desc: {
      zh: '週期性爆發「DORO!」粉紅衝擊波，傷害並震退周遭大範圍萊徹。',
      en: 'Emits periodic "DORO!" pink shockwaves that damage and repel surrounding enemies.',
    },
    evolvedDesc: {
      zh: '【超武】連續擴散三重櫻花衝擊波，附帶減速與高額持續爆發！',
      en: '[EVOLVED] Triple cascading sakura shockwaves that slow & obliterate entire swarms!',
    },
    levelTips: {
      zh: ['釋放基礎粉紅衝擊波', '範圍 +13%，傷害 +29%', '傷害 +23%，冷卻縮短', '範圍 +10%，傷害 +19%', '雙重連震效果！', '傷害 +14%，冷卻縮短', '範圍 +8%，附帶短暫減速', '滿級！傷害 +11%，可與【粉紅緞帶】進化'],
      en: ['Emits a pink shockwave pulse', '+13% Radius, +29% Damage', '+23% Damage, lower cooldown', '+10% Radius, +19% Damage', 'Double pulse ripple!', '+14% Damage, lower cooldown', '+8% Radius & enemy slow', 'MAX! +11% Damage. Evolves with Pink Ribbon'],
    },
  },
  minidoro: {
    id: 'minidoro',
    icon: '🐾',
    evolvedIcon: '👑',
    maxLevel: 8,
    synergyPassive: 'paws',
    name: { zh: '追蹤小 Doro', en: 'Homing Mini-Doros' },
    evolvedName: { zh: 'Doro 大軍壓境', en: 'Doro Swarm Apocalypse' },
    desc: {
      zh: '放出成群迷因小 Doro 自動追蹤萊徹並撞擊爆炸！',
      en: 'Deploys heat-seeking Mini-Doros that scuttle toward Raptures and explode!',
    },
    evolvedDesc: {
      zh: '【超武】源源不絕的皇冠小 Doro 洪流，撞擊引發連鎖粉紅大爆炸！',
      en: '[EVOLVED] Endless stampede of Crowned Mini-Doros triggering chain explosions!',
    },
    levelTips: {
      zh: ['放出 2 隻追蹤小 Doro', '小 Doro 數量 +1，跑速更快', '小 Doro 數量 +1，傷害 +21%', '小 Doro 數量 +1，傷害 +17%', '小 Doro 數量 +1，傷害 +15%', '小 Doro 數量 +1，傷害 +13%', '可命中 2 個目標！', '滿級！小 Doro 數量 +1，可與【疾走肉球】進化'],
      en: ['Spawns 2 homing Mini-Doros', '+1 Mini-Doro, faster sprint', '+1 Mini-Doro, +21% Damage', '+1 Mini-Doro, +17% Damage', '+1 Mini-Doro, +15% Damage', '+1 Mini-Doro, +13% Damage', 'Each one can hit 2 targets!', 'MAX! +1 Mini-Doro. Evolves with Turbo Paws'],
    },
  },
  juice: {
    id: 'juice',
    icon: '🧃',
    evolvedIcon: '🌊',
    maxLevel: 8,
    synergyPassive: 'magnet',
    name: { zh: '神聖橘子汁', en: 'Sacred Orange Juice' },
    evolvedName: { zh: '伊甸橘子大海嘯', en: 'Eden Citrus Sea' },
    desc: {
      zh: '拋出橘子汁瓶在地面形成酸甜領域，造成高頻持續傷害。',
      en: 'Tosses citrus flasks that create bubbling pools dealing rapid DoT.',
    },
    evolvedDesc: {
      zh: '【超武】超巨大沸騰橘子汁海洋，減速敵人並融化整片萊徹！',
      en: '[EVOLVED] Colossal boiling citrus sea that slows and melts swarms!',
    },
    levelTips: {
      zh: ['投擲 1 瓶橘子汁', '瓶數 +1，區域半徑擴大', '持續傷害 +24%，時間延長', '瓶數 +1', '區域擴大，附帶減速', '瓶數 +1，傷害 +14%', '傷害 +12%，領域範圍更大', '滿級！瓶數 +1，可與【橘香磁鐵】進化'],
      en: ['Tosses 1 orange juice flask', '+1 Flask, wider pool', '+24% DoT, longer duration', '+1 Flask', 'Wider pool & slow', '+1 Flask, +14% Damage', '+12% Damage, wider pool', 'MAX! +1 Flask. Evolves with Citrus Magnet'],
    },
  },
  // === 3 NEW v2.0 WEAPONS ===
  katana: {
    id: 'katana',
    icon: '🗡️',
    evolvedIcon: '🌺',
    maxLevel: 8,
    synergyPassive: 'ribbon',
    name: { zh: '紅蓮妖刀斬', en: 'Scarlet Katana' },
    evolvedName: { zh: '花無十日紅・極', en: 'Scarlet Flash EX' },
    desc: {
      zh: '揮出凌厲緋紅劍氣橫掃前方萊徹，高暴擊並附帶強力擊退！',
      en: 'Sweeps crimson crescent slashes in front with high crit & heavy knockback!',
    },
    evolvedDesc: {
      zh: '【超武】360 度無死角緋紅一閃連斬，櫻花刀光撕裂整個畫面！',
      en: '[EVOLVED] Full 360° crimson Judgement Cuts shredding the entire screen!',
    },
    levelTips: {
      zh: ['向前揮出一道緋紅斬擊', '斬擊範圍 +12%，傷害 +29%', '前後雙向斬擊！', '傷害 +19%，冷卻縮短', '斬擊範圍擴大，傷害 +16%', '傷害 +14%，冷卻縮短', '傷害 +12%，斬擊範圍擴大', '滿級！傷害 +11%，可與【粉紅緞帶】進化'],
      en: ['Slashes forward in a crimson arc', '+12% Range, +29% Damage', 'Slashes both front & back!', '+19% Damage, lower cooldown', 'Longer range, +16% Damage', '+14% Damage, lower cooldown', '+12% Damage, longer range', 'MAX! +11% Damage. Evolves with Pink Ribbon'],
    },
  },
  meteor: {
    id: 'meteor',
    icon: '☄️',
    evolvedIcon: '🌞',
    maxLevel: 8,
    synergyPassive: 'halo',
    name: { zh: '巨型橘子隕石', en: 'Giant Orange Meteor' },
    evolvedName: { zh: '超新星大橘子', en: 'Supernova Mandarin' },
    desc: {
      zh: '從天而降砸落燃燒中的巨大橘子隕石，引爆震撼全場的毀滅衝擊！',
      en: 'Drops blazing colossal mandarin meteors from orbit for huge explosive AoE!',
    },
    evolvedDesc: {
      zh: '【超武】召喚太陽級超新星大橘子轟炸戰場，落地分裂 6 顆火焰橘子彈！',
      en: '[EVOLVED] Drops Solar Mandarins that shatter into 6 blazing meteor fragments!',
    },
    levelTips: {
      zh: ['降下 1 顆燃燒橘子隕石', '爆炸半徑 +10%，傷害 +28%', '隕石數量 +1', '傷害 +18%，冷卻縮短', '傷害 +15%，爆炸半徑擴大', '隕石數量 +1，半徑擴大', '傷害 +12%，冷卻縮短', '滿級！隕石數量 +1，可與【天使光環】進化'],
      en: ['Drops 1 blazing orange meteor', '+10% Blast radius, +28% Damage', '+1 Meteor', '+18% Damage, lower cooldown', '+15% Damage, wider blast', '+1 Meteor, wider blast', '+12% Damage, lower cooldown', 'MAX! +1 Meteor. Evolves with Angel Halo'],
    },
  },
  turret: {
    id: 'turret',
    icon: '🎯',
    evolvedIcon: '🤖',
    maxLevel: 8,
    synergyPassive: 'basket',
    name: { zh: 'Doro 機槍砲台', en: 'Doro Gun Turret' },
    evolvedName: { zh: '失樂園神罰艦隊', en: 'Modernia Drone Fleet' },
    desc: {
      zh: '在身旁部署懸浮迷你 Doro 砲台，自動鎖定萊徹高速傾瀉雷射機槍彈！',
      en: 'Deploys hovering Mini-Doro turrets that auto-lock & rapid-fire laser rounds!',
    },
    evolvedDesc: {
      zh: '【超武】雙聯裝神罰浮游砲艦隊，極速連射貫穿青粉雙色高能光彈！',
      en: '[EVOLVED] Twin-barrel Modernia drone fleet firing piercing cyan-pink laser storms!',
    },
    levelTips: {
      zh: ['部署 1 座 Doro 機槍砲台', '子彈傷害 +27%，射速提升', '同時存在砲台上限 +1', '子彈傷害 +18%，射速提升', '子彈穿透力 +1', '砲台上限 +1，持續更久', '子彈傷害 +12%，射速提升', '滿級！子彈傷害 +10%，可與【橘子提籃】進化'],
      en: ['Deploys 1 Doro Gun Turret', '+27% Bullet damage, faster fire', '+1 Max active turret', '+18% Bullet damage, faster fire', '+1 Bullet pierce', '+1 Max turret, longer duration', '+12% Bullet damage, faster fire', 'MAX! +10% Bullet damage. Evolves with Orange Basket'],
    },
  },
  // The numbers of this one are in weapons-extra.js
  peel: {
    id: 'peel',
    icon: '🌙',
    evolvedIcon: '🪐',
    maxLevel: 8,
    synergyPassive: 'rind',
    name: { zh: '橘皮迴力鏢', en: 'Peel Boomerang' },
    evolvedName: { zh: '土星橘環', en: 'Saturn Peel' },
    desc: {
      zh: '擲出彎彎的橘皮，貫穿敵人後飛回 Doro 手中，去程和回程各命中一次！',
      en: 'Throws a curved peel that cuts through everyone, then flies back to Doro and hits again!',
    },
    evolvedDesc: {
      zh: '【超武】巨大的橘皮星環飛到敵人身上，緊貼著連續切割，再飛回來！',
      en: '[EVOLVED] Giant rings of peel cling to enemies, grind away, then fly home!',
    },
    levelTips: {
      zh: ['擲出 1 片會飛回來的橘皮', '傷害 +30%', '橘皮數量 +1', '橘皮更大，飛得更遠', '回程傷害 +50%', '橘皮數量 +1', '傷害 +25%，冷卻縮短', '滿級！橘皮數量 +1，可與【厚橘皮護甲】進化'],
      en: ['Throws 1 peel that flies back', '+30% Damage', '+1 Peel', 'Bigger peels, longer flight', '+50% Damage on the way back', '+1 Peel', '+25% Damage, lower cooldown', 'MAX! +1 Peel. Evolves with Thick Rind'],
    },
  },
};

export const META_UPGRADES = [
  { id: 'might', icon: '⚔️', name: { zh: 'Doro 怪力', en: 'Doro Might' }, desc: { zh: '全武器傷害 +10% / 級', en: '+10% Weapon Damage / lv' }, maxLevel: 5, baseCost: 40, costStep: 35 },
  { id: 'maxHp', icon: '❤️', name: { zh: '橘子維他命', en: 'Citrus Vitality' }, desc: { zh: '最大生命值 +20 / 級', en: '+20 Max HP / lv' }, maxLevel: 5, baseCost: 35, costStep: 30 },
  { id: 'speed', icon: '👟', name: { zh: '四足狂奔', en: 'Gremlin Sprint' }, desc: { zh: '移動速度 +6% / 級', en: '+6% Move Speed / lv' }, maxLevel: 5, baseCost: 35, costStep: 30 },
  { id: 'xpGain', icon: '💎', name: { zh: '伊甸智慧', en: 'Eden Wisdom' }, desc: { zh: '經驗值獲取 +12% / 級', en: '+12% XP Gain / lv' }, maxLevel: 5, baseCost: 45, costStep: 40 },
  { id: 'rerolls', icon: '🎲', name: { zh: '命運骰子', en: 'Fate Dice' }, desc: { zh: '每局升級重骰次數 +1 / 級', en: '+1 Level-Up Reroll per run / lv' }, maxLevel: 3, baseCost: 50, costStep: 50 },
  { id: 'revive', icon: '✨', name: { zh: '奇蹟復活', en: 'Miracle Revive' }, desc: { zh: '每局額外復活 1 次（滿血並清場）', en: '+1 Revive per run with blast' }, maxLevel: 1, baseCost: 150, costStep: 150 },
];

export const ACHIEVEMENTS = [
  { id: 'first_blood', icon: '⚔️', reward: 30, name: { zh: '初次除蟲', en: 'First Rapture Slain' }, desc: { zh: '累計擊殺 50 隻萊徹', en: 'Slay 50 total Raptures' }, check: (s) => s.stats.totalKills >= 50 },
  { id: 'slayer_500', icon: '💀', reward: 70, name: { zh: '失樂園收割者', en: 'Paradise Reaper' }, desc: { zh: '累計擊殺 500 隻萊徹', en: 'Slay 500 total Raptures' }, check: (s) => s.stats.totalKills >= 500 },
  { id: 'burst_fan', icon: '⚡', reward: 40, name: { zh: '全爆裂中毒者', en: 'Full Burst Addict' }, desc: { zh: '累計發動 3 次 FULL BURST', en: 'Trigger FULL BURST 3 times' }, check: (s) => s.stats.totalBursts >= 3 },
  { id: 'first_evo', icon: '🌟', reward: 80, name: { zh: '超武覺醒', en: 'Super Weapon Awakened' }, desc: { zh: '成功進化任意一把超武', en: 'Evolve any weapon into its Super form' }, check: (s) => s.stats.totalEvolutions >= 1 },
  { id: 'train_killer', icon: '🚂', reward: 120, name: { zh: '列車終結者', en: 'Alteisen Derailer' }, desc: { zh: '擊敗暴君級列車「亞爾特艾森」', en: 'Defeat Tyrant Train Alteisen' }, check: (s) => s.stats.bossesDefeated.includes('alteisen') },
  { id: 'queen_killer', icon: '👑', reward: 200, name: { zh: '失樂園之主', en: 'Ruler of Paradise' }, desc: { zh: '擊敗終極 Boss「萊徹女王」通關', en: 'Defeat Final Boss Rapture Queen' }, check: (s) => s.stats.bossesDefeated.includes('queen') },
  { id: 'blossom_killer', icon: '🌺', reward: 90, name: { zh: '花季結束', en: 'End of Bloom' }, desc: { zh: '在伊甸擊敗「狂花」', en: 'Defeat Rampant Blossom in Eden' }, check: (s) => s.stats.bossesDefeated.includes('blossom') },
  { id: 'chatterbox_killer', icon: '📢', reward: 90, name: { zh: '安可取消', en: 'Encore Cancelled' }, desc: { zh: '在方舟擊敗「囂嘈魔機」', en: 'Defeat Chatterbox in the Ark' }, check: (s) => s.stats.bossesDefeated.includes('chatterbox') },
  { id: 'colossus_killer', icon: '🧊', reward: 90, name: { zh: '破冰者', en: 'Icebreaker' }, desc: { zh: '在雪原擊敗「冰川巨像」', en: 'Defeat Glacier Colossus in the Frostlands' }, check: (s) => s.stats.bossesDefeated.includes('colossus') },
  { id: 'fever_lover', icon: '🍊', reward: 50, name: { zh: '橘子大富翁', en: 'Mandarin Tycoon' }, desc: { zh: '單局獲得 100 枚以上橘子幣', en: 'Earn 100+ Orange Coins in a single run' }, check: (s) => s.stats.maxCoinsRun >= 100 },
  { id: 'map_explorer', icon: '🗺️', reward: 90, name: { zh: '戰場巡禮者', en: 'Battlefield Explorer' }, desc: { zh: '在全部 3 張地圖都出擊過', en: 'Play at least once on all 3 maps' }, check: (s) => s.stats.mapsPlayed.length >= 3 },
];

/** Enemies worth explaining in the codex, by map; `all` appear everywhere */
export const BESTIARY = {
  eden: [
    { type: 'bud', name: { zh: '花苞', en: 'Bud' }, hint: { zh: '倒下後約 1 秒爆開，打完就走。', en: 'Bursts about a second after it falls. Kill it and move.' } },
    { type: 'pollinator', name: { zh: '授粉蛾', en: 'Pollinator' }, hint: { zh: '替綠圈內的敵人補血，優先打掉。', en: 'Heals enemies inside its green ring. Take it out first.' } },
    { type: 'blossom', name: { zh: '狂花', en: 'Rampant Blossom' }, hint: { zh: '鑽進花瓣之間的空隙；站在她身邊，樹根打不到。', en: 'Slip between the petals. Close beside her, the roots cannot reach.' } },
  ],
  ark: [
    { type: 'rider', name: { zh: '霓虹機車', en: 'Neon Rider' }, hint: { zh: '車道亮起後約 1 秒衝過，往上或往下讓開。', en: 'Races down the lit lane a second later. Step up or down.' } },
    { type: 'pylon', name: { zh: '電網雙子', en: 'Linked Pylons' }, hint: { zh: '中間的電線會傷人，打掉任一台就斷。', en: 'The wire between them hurts. Destroy either one to cut it.' } },
    { type: 'chatterbox', name: { zh: '囂嘈魔機', en: 'Chatterbox' }, hint: { zh: '音波環有一個缺口；雷射車道亮起就離開。', en: 'Each sound ring has one gap. Leave the marked laser lanes.' } },
  ],
  snow: [
    { type: 'iceShell', look: { hp: 1, maxHp: 1, own: { core: 0.4 } }, name: { zh: '冰殼兵', en: 'Ice Shell' }, hint: { zh: '冰殼會擋下大部分傷害；冰霜結晶能直接震碎它。', en: 'Its ice soaks up damage. A frost crystal shatters it at once.' } },
    { type: 'skater', name: { zh: '滑冰者', en: 'Skater' }, hint: { zh: '瞄準後高速滑過，會衝過頭，側身閃開。', en: 'Aims, then slides past at speed. Sidestep and let it overshoot.' } },
    { type: 'colossus', name: { zh: '冰川巨像', en: 'Glacier Colossus' }, hint: { zh: '站在冰刺之間；披上冰甲時，碰觸發光結晶就能破甲。', en: 'Stand between the spikes. Touch a glowing crystal to break its armour.' } },
  ],
  all: [
    { type: 'thief', name: { zh: '偷橘子怪', en: 'Orange Thief' }, hint: { zh: '繞著你跑，打倒會掉寶箱或補給。', en: 'Circles you. Drops a chest or supplies.' } },
    { type: 'gravedigger', name: { zh: '掘墓者', en: 'Gravedigger' }, hint: { zh: '第一隻 Boss，會直線衝撞。', en: 'The first boss. Charges in a straight line.' } },
    { type: 'alteisen', name: { zh: '亞爾特艾森', en: 'Alteisen' }, hint: { zh: '衝刺前會畫出紅線，往旁邊閃，小心側面飛彈。', en: 'A red line shows its charge. Step aside and mind the side missiles.' } },
    { type: 'queen', name: { zh: '萊徹女王', en: 'Rapture Queen' }, hint: { zh: '三個階段：彈幕、螺旋與援軍、衝刺。撐過去就通關。', en: 'Three phases: rings, spirals with minions, then dashes. Beat her to win.' } },
  ],
};

export const ENEMY_TYPES = {
  drone: { id: 'drone', hp: 22, speed: 78, damage: 9, radius: 15, xp: 3, color: '#c92a48', mass: 1 },
  spider: { id: 'spider', hp: 40, speed: 96, damage: 12, radius: 17, xp: 5, color: '#9b1d3d', mass: 1.2 },
  shield: { id: 'shield', hp: 112, speed: 55, damage: 15, radius: 22, xp: 9, color: '#6e254c', mass: 2.8 },
  charger: { id: 'charger', hp: 56, speed: 145, damage: 14, radius: 16, xp: 7, color: '#ff3864', mass: 1.3 },
  artillery: { id: 'artillery', hp: 82, speed: 62, damage: 13, radius: 20, xp: 10, color: '#a31654', mass: 2.0, ranged: true },
  thief: { id: 'thief', hp: 140, speed: 125, damage: 9, radius: 20, xp: 28, color: '#ff9f1c', mass: 1.5, isThief: true },
  // Bosses
  gravedigger: {
    id: 'gravedigger',
    name: { zh: '暴君級萊徹・掘墓者', en: 'TYRANT: GRAVEDIGGER' },
    hp: 1650, speed: 86, damage: 22, radius: 42, xp: 120, color: '#e63946', mass: 25, isBoss: true, bossPattern: 'charge',
  },
  alteisen: {
    id: 'alteisen',
    name: { zh: '暴君級列車・亞爾特艾森 Mk.VI', en: 'TYRANT TRAIN: ALTEISEN Mk.VI' },
    hp: 2950, speed: 105, damage: 28, radius: 46, xp: 190, color: '#ff9f1c', mass: 45, isBoss: true, bossPattern: 'train',
  },
  queen: {
    id: 'queen',
    name: { zh: '終極核心・萊徹女王', en: 'FINAL BOSS: RAPTURE QUEEN' },
    hp: 160000, endlessHp: 50000, speed: 80, damage: 34, radius: 58, xp: 500, color: '#ff006e', mass: 60, isBoss: true, isFinalBoss: true, bossPattern: 'queen',
  },
};

/** Start gentle for players whose device asks for less motion */
function defaultSettings() {
  const calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  return { music: 100, sfx: 100, shake: !calm, flash: !calm, damageNums: true };
}

function defaultSaveData() {
  return {
    coins: 0,
    bestTime: 0,
    bestKills: 0,
    lang: 'zh',
    muted: false,
    settings: defaultSettings(),
    customAvatar: null,
    upgrades: { might: 0, maxHp: 0, speed: 0, xpGain: 0, rerolls: 0, revive: 0 },
    claimedAchievements: [],
    difficultiesWon: [],
    daily: null, // best run of the last day played: { day, won, kills, time, paid }
    stats: {
      totalKills: 0,
      totalBursts: 0,
      totalEvolutions: 0,
      maxCoinsRun: 0,
      bossesDefeated: [],
      mapsPlayed: [],
    },
  };
}

/** The save as stored right now, or null when it is missing or unreadable */
export function readSaveData(key = STORAGE_KEY) {
  const defaults = defaultSaveData();
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        ...defaults,
        ...p,
        settings: { ...defaults.settings, ...(p.settings || {}) },
        upgrades: { ...defaults.upgrades, ...(p.upgrades || {}) },
        stats: {
          ...defaults.stats,
          ...(p.stats || {}),
          bossesDefeated: Array.isArray(p.stats?.bossesDefeated) ? p.stats.bossesDefeated : [],
          mapsPlayed: Array.isArray(p.stats?.mapsPlayed) ? p.stats.mapsPlayed : [],
        },
        claimedAchievements: Array.isArray(p.claimedAchievements) ? p.claimedAchievements : [],
        difficultiesWon: Array.isArray(p.difficultiesWon) ? p.difficultiesWon : [],
        daily: typeof p.daily?.day === 'string' ? p.daily : null,
      };
    }
  } catch (_) {}
  return null;
}

export function loadSaveData() {
  // Migrate from v1 save if present
  return readSaveData() || readSaveData('doro_survivors_save_v1') || defaultSaveData();
}

export function writeSaveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (_) {
    return false;
  }
}
