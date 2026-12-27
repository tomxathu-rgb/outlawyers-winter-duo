/**
 * Standalone dataset & exact-match grading logic for the "Vòng Tròn Sinh Tồn" (Survival Circle) round.
 *
 * Cross-checked against https://ceciliabot.github.io/#/ (392-hero database).
 * Editing topics, hero pools, or aliases here requires ZERO changes to UI or game engine code.
 */

export interface KrillionItem {
  /** Stable unique ID within the topic (shared for merged SC pairs like Glenn / Vigilante Leader Glenn). */
  id: string;
  /** Clean canonical English name displayed on Stage & Player cards (no parenthetical notes). */
  name: string;
  /** Topic-specific or extra accepted aliases (exact-matched after normalization). */
  aliases?: string[];
}

export interface KrillionTopic {
  id: string;
  index: number;
  title: string;
  rule: string;
  items: KrillionItem[];
}

/**
 * Normalize player input for exact comparison:
 * - lowercase
 * - remove punctuation/special chars (apostrophes, hyphens, periods, commas, exclamation/question)
 * - collapse whitespace and trim
 */
export function normalizeKrillionText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’`.\-,!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compact variant removing apostrophes/hyphens without inserting spaces
 * (e.g. "Jack-O'" -> "jacko", "ae-WINTER" -> "aewinter", "Archdemon's Shadow" -> "archdemons shadow").
 */
export function compactKrillionText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’`.\-,!?]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Global Epic Seven community aliases keyed by canonical English hero name.
 *
 * STRICT ANTI-VARIANT COLLISION RULE:
 * Base hero names (e.g. "cermia", "chloe", "eda", "sez", "taeyou", "elvira", "lilibet", "ravi", ...)
 * are NEVER assigned as aliases of ML / Limited / alternate variants.
 */
export const GLOBAL_HERO_ALIASES: Record<string, string[]> = {
  // ML / Limited / SC / Variants
  'Arbiter Vildred': ['arby', 'ml vildred'],
  'Seaside Bellona': ['ssb'],
  'Specimen Sez': ['spez', 'ml sez'],
  'Top Model Luluca': ['tomoca', 'tml', 'ml luluca'],
  'Dark Corvus': ['dcorvus', 'dc', 'ml corvus'],
  'Little Queen Charlotte': ['lqc', 'ml charlotte'],
  'Bystander Hwayoung': ['by hwayoung', 'bhwa', 'byhwa', 'ml hwa', 'ml hwayoung'],
  'Argent Waves Hwayoung': ['awhwayoung', 'aw hwa', 'aw hwayoung', 'summer hwa', 'summer hwayoung'],
  'Savior Adin': ['sadin', 'ml adin', 'light adin'],
  'Holy Flame Adin': ['fire adin', 'hf adin', 'hfadin'],
  'Serene Purity Adin': ['ice adin', 'sp adin', 'spadin'],
  'Sinful Angelica': ['singelica', 'singie', 'ml angelica'],
  'Briar Witch Iseria': ['briseria', 'biseria', 'ml iseria'],
  'Monarch of the Sword Iseria': ['msiseria', 'ms iseria', 'monarch iseria'],
  'Summertime Iseria': ['seaseria', 'summer iseria', 'siseria'],
  'Architect Laika': ['alaika', 'ml laika'],
  'Apocalypse Ravi': ['aravi', 'ml ravi'],
  'Designer Lilibet': ['dilibet', 'ml lilibet'],
  'Lionheart Cermia': ['lhc', 'lermia', 'ml cermia'],
  'Commander Pavel': ['cpavel', 'ml pavel'],
  'Astromancer Elena': ['aelena', 'ml elena'],
  'Lone Crescent Bellona': ['lcb', 'ml bellona', 'mellona'],
  'Twisted Eidolon Kayron': ['tekayron', 'ml kayron', 'tek'],
  'Navy Captain Landy': ['candy', 'ml landy', 'nc landy', 'nclandy'],
  'Abyssal Yufine': ['ayufine', 'ml yufine'],
  'Bunny Girl Mafia Yufine': ['bgm yufine', 'bgmyufine', 'mafia yufine', 'bunny yufine'],
  'Bunny Girl Maid Cecilia': ['bgm cecilia', 'bgmcecilia', 'maid cecilia', 'bunny cecilia'],
  'Empyrean Ilynav': ['ml ilynav', 'eilynav', 'e ilynav'],
  'Remnant Violet': ['riolet', 'ml violet'],
  "Archdemon's Shadow": ['ads', 'ameru', 'archdemons shadow', 'archdemon shadow', 'ml mercedes'],
  'Solitaria of the Snow': ['soli', 'solitaria', 'ml eda'],
  'Sylvan Sage Vivian': ['ssv', 'ml vivian'],
  'Ocean Breeze Luluca': ['obl', 'ob luluca', 'obluluca', 'summer luluca'],
  'Urban Shadow Choux': ['shoux', 'ml choux', 'us choux'],
  'Afternoon Soak Flan': ['asflan', 'as flan', 'summer flan'],
  'Pirate Captain Flan': ['pflan', 'pc flan', 'pcflan', 'ml flan'],
  'Conqueror Lilias': ['clilias', 'cilias', 'ml lilias'],
  'Midnight Gala Lilias': ['mglilias', 'mg lilias', 'gala lilias', 'gala'],
  'Sea Phantom Politis': ['sppolitis', 'spp', 'sp politis', 'ml politis'],
  'Uncharted Pioneer Politis': ['uppolitis', 'up politis', 'pioneer politis'],
  'New Moon Luna': ['nmluna', 'nm luna', 'ml luna'],
  'Spirit Eye Celine': ['seline', 'ml celine'],
  'Challenger Dominiel': ['cdom', 'ml dominiel'],
  'Peacemaker Furious': ['pfurious', 'ml furious'],
  'Benevolent Romann': ['bromann', 'ml romann'],
  'Kitty Clarissa': ['kclarissa', 'kitty', 'ml clarissa'],
  'Crescent Moon Rin': ['cmrin', 'cm rin', 'ml rin'],
  'Operator Sigret': ['opsig', 'op sigret', 'ml sigret'],
  'Lone Wolf Peira': ['lwpeira', 'lw peira', 'ml peira'],
  'Successor Taeyou': ['staeyou', 'ml taeyou'],
  'Genesis Ras': ['gras', 'ml ras'],
  'Specter Tenebria': ['stene', 'ml tenebria', 'spectre tenebria'],
  'Fairytale Tenebria': ['ftene', 'fairy tenebria'],
  'Witch of the Mere Tenebria': ['wtenebria', 'wotm tenebria', 'witch tenebria'],
  'Judge Kise': ['jkise', 'ml kise'],
  'Auxiliary Lots': ['alots', 'a lots', 'ml lots'],
  'Blaze Dingo': ['blingo', 'ml dingo'],
  'Commander Lorina': ['clorina', 'c lorina', 'sc lorina'],
  'Falconer Kluri': ['fluri', 'fkluri', 'sc kluri'],
  'Inheritor Amiki': ['sc amiki'],
  'Death Dealer Ray': ['ddr', 'ml ray'],
  'Immortal Wukong': ['wukong'],
  'Last Rider Krau': ['lrk', 'lr krau', 'ml krau'],
  'Guard Captain Krau': ['gckrau', 'gc krau'],
  'Watcher Schuri': ['wschuri', 'ml schuri'],
  'Blood Moon Haste': ['bmh', 'bm haste', 'ml haste'],
  'Dragon Bride Senya': ['db senya', 'dbsenya', 'bride senya', 'ml senya'],
  'Young Senya': ['ysenya', 'y senya'],
  'Summer Break Charlotte': ['sb charlotte', 'sbcharlotte', 'sharklotte'],
  'Eternal Wanderer Ludwig': ['ewludwig', 'ew ludwig', 'ml ludwig'],
  'Requiem Roana': ['rroana', 'ml roana'],
  'Last Piece Karin': ['lpk', 'lp karin', 'lpkarin'],
  'Blood Blade Karin': ['bbk', 'ml karin'],
  'Disciplinary Prefect Aria': ['dparia', 'dp aria', 'ml aria'],
  'Tidal Rift Elvira': ['trelvira', 'tr elvira', 'tidal elvira'],
  'Wretched Rose': ['wrose'],
  'Bunny Girl Great Detective Moro': ['moro', 'bunny moro', 'detective moro'],
  'Bomb Model Kanna': ['kanna', 'bm kanna', 'bmkanna'],
  'Rhianna and Luciella': ['rnl', 'rhianna & luciella', 'rhianna luciella'],
  'Faithless Lidica': ['flidica', 'ml lidica'],
  'Blooming Lidica': ['blidica'],
  'Maid Chloe': ['mchloe', 'ml chloe'],
  'Sage Baal & Sezan': ['sbaal', 'ml baal', 'sage baal', 'sage baal and sezan', 'sage baal sezan'],
  'Mediator Kawerik': ['handguy', 'ml kawerik', 'mkawerik'],
  'Martial Artist Ken': ['maken', 'ma ken', 'ml ken'],
  'Fighter Maya': ['fmaya', 'ml maya'],
  'Great Chief Khawana': ['gckhawana', 'gc khawana', 'ml khawana'],
  'Roaming Warrior Leo': ['rwleo', 'rw leo', 'ml leo'],
  'Shooting Star Achates': ['ssachates', 'ssa'],
  'Sealed Eye Surin': ['sesurin', 'se surin'],
  'Eye of the Abyss Fumyr': ['ml fumyr', 'eota fumyr'],

  // Collab heroes
  'Sol': ['sol badguy'],
  "Jack-O'": ['jacko', 'jack o'],
  'Kizuna AI': ['kizuna'],
  'Benimaru': ['beni'],
  'Edward Elric': ['ed', 'edward'],
  'Roy Mustang': ['roy', 'mustang'],
  'Riza Hawkeye': ['riza', 'hawkeye'],
  'ae-WINTER': ['winter', 'aewinter', 'ae winter'],
  'ae-NINGNING': ['ningning', 'aeningning', 'ae ningning'],
  'ae-KARINA': ['karina', 'aekarina', 'ae karina'],
  'ae-GISELLE': ['giselle', 'aegiselle', 'ae giselle'],
  'Ainz Ooal Gown': ['ainz'],
  'Mei Lin': ['meilin'],
};

function makeItem(name: string, extraAliases?: string[], customId?: string): KrillionItem {
  const id = customId ?? compactKrillionText(name).replace(/\s+/g, '_');
  const merged = new Set<string>();
  const globalList = GLOBAL_HERO_ALIASES[name];
  if (globalList) {
    for (const a of globalList) merged.add(a);
  }
  if (extraAliases) {
    for (const a of extraAliases) merged.add(a);
  }
  return {
    id,
    name,
    aliases: merged.size > 0 ? Array.from(merged) : undefined,
  };
}

export const KRILLION_TOPICS: KrillionTopic[] = [
  // =========================================================================
  // CHỦ ĐỀ 1: Cấm hồi sinh (Extinction + Anti-Revive passives)
  // Verified on ceciliabot.github.io: Cannot Revive (3) + Extinction (18),
  // with Glenn & Vigilante Leader Glenn merged into 1 shared ID -> 20 items.
  // =========================================================================
  {
    id: 'topic_1_extinction',
    index: 1,
    title: 'Tướng có Cấm hồi sinh',
    rule: 'Gồm cả Extinction lẫn nội tại cấm hồi sinh toàn sân.',
    items: [
      makeItem('Lilibet'),
      makeItem('Sigret'),
      makeItem('Specimen Sez'),
      makeItem('Top Model Luluca'),
      makeItem('Milim'),
      makeItem('Glenn', ['vigilante leader glenn', 'vl glenn', 'sc glenn'], 'glenn_sc'),
      makeItem('Dark Corvus'),
      makeItem('Sez'),
      makeItem('Lethe'),
      makeItem('Arunka'),
      makeItem('Architect Laika'),
      makeItem('Little Queen Charlotte'),
      makeItem('Bystander Hwayoung'),
      makeItem('Savior Adin'),
      makeItem('Jenua'),
      makeItem('Mei Lin'),
      makeItem('Commander Pavel'),
      makeItem('Sinful Angelica'),
      makeItem('Briar Witch Iseria'),
      makeItem('Hecate'),
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 2: Tướng sử dụng Fighting Spirit
  // Verified on ceciliabot.github.io: 32 Fighting Spirit heroes total.
  // Added: Januta, Juni, Talaz.
  // =========================================================================
  {
    id: 'topic_2_fighting_spirit',
    index: 2,
    title: 'Tướng sử dụng Fighting Spirit',
    rule: 'Chỉ tính tướng có thanh tài nguyên Fighting Spirit.',
    items: [
      makeItem('Ravi'),
      makeItem('Apocalypse Ravi'),
      makeItem('Ken'),
      makeItem('Corvus'),
      makeItem('Charlotte'),
      makeItem('Summer Break Charlotte'),
      makeItem('Sol'),
      makeItem('Landy'),
      makeItem('Designer Lilibet'),
      makeItem('Commander Pavel'),
      makeItem('Astromancer Elena'),
      makeItem('Lone Crescent Bellona'),
      makeItem('Twisted Eidolon Kayron'),
      makeItem('Benimaru'),
      makeItem('Navy Captain Landy'),
      makeItem('Brieg'),
      makeItem('Kane'),
      makeItem('Abyssal Yufine'),
      makeItem('Empyrean Ilynav'),
      makeItem('Roy Mustang'),
      makeItem('Fenris'),
      makeItem('Young Senya'),
      makeItem('Successor Taeyou'),
      makeItem('Setsuka'),
      makeItem('Stark'),
      makeItem('Estelle'),
      makeItem('Bunny Girl Maid Cecilia'),
      makeItem('Bunny Girl Mafia Yufine'),
      makeItem('Kawerik'),
      makeItem('Januta'),
      makeItem('Juni'),
      makeItem('Talaz'),
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 3: Tướng sử dụng Focus
  // Verified on ceciliabot.github.io: Focus (24).
  // Removed non-Focus heroes (Solitaria of the Snow, Byblis, Penelope, Shuna, Riza Hawkeye).
  // Kept Harsetti (consumes Focus on S3 Checkmate).
  // Added: Schuri, Peacemaker Furious, Serene Purity Adin.
  // =========================================================================
  {
    id: 'topic_3_focus',
    index: 3,
    title: 'Tướng sử dụng Focus',
    rule: 'Chỉ tính tướng có thanh tài nguyên Focus.',
    items: [
      makeItem('Yuna'),
      makeItem('Bellona'),
      makeItem('Seaside Bellona'),
      makeItem('Violet'),
      makeItem('Remnant Violet'),
      makeItem('Arbiter Vildred'),
      makeItem("Archdemon's Shadow"),
      makeItem('Choux'),
      makeItem('Milim'),
      makeItem('Aria'),
      makeItem('Silk'),
      makeItem('Sylvan Sage Vivian'),
      makeItem('Ocean Breeze Luluca'),
      makeItem('Fumyr'),
      makeItem('Urban Shadow Choux'),
      makeItem('Harsetti'),
      makeItem('Afternoon Soak Flan'),
      makeItem('Fern'),
      makeItem('Saria'),
      makeItem('Haru'),
      makeItem('Renoa'),
      makeItem('Schuri'),
      makeItem('Peacemaker Furious'),
      makeItem('Serene Purity Adin'),
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 4: Toàn bộ tướng Collab
  // Verified 100% match with ceciliabot.github.io Type -> Collab (29 heroes).
  // =========================================================================
  {
    id: 'topic_4_collab',
    index: 4,
    title: 'Toàn bộ tướng Collab',
    rule: 'Tính tất cả tướng hợp tác (bao gồm cả 4★ như Kizuna AI).',
    items: [
      makeItem('Sol'),
      makeItem('Baiken'),
      makeItem('Dizzy'),
      makeItem('Elphelt'),
      makeItem("Jack-O'"),
      makeItem('Kizuna AI'),
      makeItem('Emilia'),
      makeItem('Rem'),
      makeItem('Ram'),
      makeItem('Rimuru'),
      makeItem('Milim'),
      makeItem('Shuna'),
      makeItem('Benimaru'),
      makeItem('Edward Elric'),
      makeItem('Roy Mustang'),
      makeItem('Riza Hawkeye'),
      makeItem('ae-WINTER'),
      makeItem('ae-NINGNING'),
      makeItem('ae-KARINA'),
      makeItem('ae-GISELLE'),
      makeItem('Ainz Ooal Gown'),
      makeItem('Albedo'),
      makeItem('Shalltear'),
      makeItem('Frieren'),
      makeItem('Fern'),
      makeItem('Stark'),
      makeItem('Renoa'),
      makeItem('Haru'),
      makeItem('Mei Lin'),
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 5: Nhân vật có từ 3 phiên bản tướng riêng biệt trở lên
  // Verified on ceciliabot.github.io (excluding Skins & SC forms like Adin/Ras).
  // Added: Schuri (Schuri / Watcher Schuri / Westwind Executioner Schuri),
  //        Surin (Surin / Tempest Surin / Sealed Eye Surin).
  // =========================================================================
  {
    id: 'topic_5_three_versions',
    index: 5,
    title: 'Nhân vật có từ 3 phiên bản trở lên',
    rule: 'Gõ tên nhân vật gốc (KHÔNG tính Skin, KHÔNG tính Specialty Change). Mỗi nhân vật chỉ gọi 1 lần.',
    items: [
      makeItem('Tenebria', ['tene']),
      makeItem('Iseria'),
      makeItem('Yufine'),
      makeItem('Bellona'),
      makeItem('Angelica', ['angie']),
      makeItem('Karin'),
      makeItem('Achates'),
      makeItem('Armin'),
      makeItem('Dominiel'),
      makeItem('Lilias'),
      makeItem('Lidica'),
      makeItem('Luluca'),
      makeItem('Charlotte'),
      makeItem('Eda'),
      makeItem('Flan'),
      makeItem('Senya'),
      makeItem('Krau'),
      makeItem('Hwayoung', ['hwa']),
      makeItem('Sigret'),
      makeItem('Politis', ['poli']),
      makeItem('Cecilia', ['ceci']),
      makeItem('Ludwig'),
      makeItem('Coli'),
      makeItem('Rose'),
      makeItem('Mercedes', ['meru']),
      makeItem('Cidd'),
      makeItem('Schuri'),
      makeItem('Surin'),
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 6: Tướng có Extra Turn
  // Verified on ceciliabot.github.io Common effects -> Extra Turn + Soulburn/EE/Rune.
  // SC merge rules enforced:
  //   - Glenn + Vigilante Leader Glenn -> 1 shared ID
  //   - Lorina + Commander Lorina -> 1 shared ID
  //   - Carrot + Researcher Carrot, Rima + Muse Rima, Jena + Shepherd Jena, Roozid + Righteous Thief Roozid -> merged
  //   - Falconer Kluri requires SC form (fluri / fkluri / sc kluri)
  // =========================================================================
  {
    id: 'topic_6_extra_turn',
    index: 6,
    title: 'Tướng có Extra Turn',
    rule: 'Tính chung cả Extra Turn gốc, Soulburn và EE/Rune (KHÔNG tính Artifact, Push 100% CR, Extra Attack).',
    items: [
      makeItem('Ran'),
      makeItem('Peira'),
      makeItem('Conqueror Lilias'),
      makeItem('Lua'),
      makeItem('Sea Phantom Politis'),
      makeItem('New Moon Luna'),
      makeItem('Amid'),
      makeItem('Tamarinne'),
      makeItem('Iseria'),
      makeItem('Summertime Iseria'),
      makeItem('Cermia'),
      makeItem('Lionheart Cermia'),
      makeItem('Top Model Luluca'),
      makeItem('Melissa'),
      makeItem('Elphelt'),
      makeItem('Solitaria of the Snow'),
      makeItem('Architect Laika'),
      makeItem('Laia'),
      makeItem("Archdemon's Shadow"),
      makeItem('Brieg'),
      makeItem('Kawerik'),
      makeItem('Chloe'),
      makeItem('Maid Chloe'),
      makeItem('Eda'),
      makeItem('Death Dealer Ray'),
      makeItem('Taeyou'),
      makeItem('Eternal Wanderer Ludwig'),
      makeItem('Pirate Captain Flan'),
      makeItem('Spirit Eye Celine'),
      makeItem('Little Queen Charlotte'),
      makeItem('Yufine'),
      makeItem('Roy Mustang'),
      makeItem('Vivian'),
      makeItem('Last Piece Karin'),
      makeItem('Blood Blade Karin'),
      makeItem('Orte'),
      makeItem('Challenger Dominiel'),
      makeItem('Furious'),
      makeItem('Peacemaker Furious'),
      makeItem('Benevolent Romann'),
      makeItem('Silk'),
      makeItem('Kitty Clarissa'),
      makeItem('Crescent Moon Rin'),
      makeItem('Veronica'),
      makeItem('Corvus'),
      makeItem('Karin'),
      makeItem('Baiken'),
      makeItem('Cidd'),
      makeItem('Operator Sigret'),
      makeItem("Jack-O'"),
      makeItem('Sol'),
      makeItem('Benimaru'),
      makeItem('Glenn', ['vigilante leader glenn', 'vl glenn', 'sc glenn'], 'glenn_sc'),
      makeItem('Celeste'),
      makeItem('Luna'),
      makeItem('Nahkwol'),
      makeItem('Kiris'),
      makeItem('Falconer Kluri'),
      makeItem('Ian'),
      makeItem('Gloomyrain'),
      makeItem('Young Senya'),
      makeItem('Rinak'),
      makeItem('Tori'),
      makeItem('Saria'),
      makeItem('Lone Wolf Peira'),
      makeItem('Successor Taeyou'),
      makeItem('Argent Waves Hwayoung'),
      makeItem('Genesis Ras'),
      makeItem('Aki'),
      makeItem('Aube'),
      makeItem('Uncharted Pioneer Politis'),
      makeItem('Rhianna and Luciella'),
      makeItem('Haru'),
      makeItem('Mei Lin'),
      makeItem('Salome'),
      makeItem('Psyche'),
      makeItem('Specter Tenebria'),
      makeItem('Fairytale Tenebria'),
      makeItem('Judge Kise'),
      makeItem('Kise'),
      makeItem('Sigret'),
      makeItem('Pavel'),
      makeItem('Flan'),
      makeItem('Tywin'),
      makeItem('Auxiliary Lots'),
      makeItem('Blaze Dingo'),
      makeItem('Dingo'),
      makeItem('Commander Lorina', ['lorina'], 'lorina_sc'),
      makeItem('Elvira'),
      makeItem('Witch of the Mere Tenebria'),
      makeItem('Wretched Rose'),
      // Additional verified Extra Turn heroes from CeciliaBot
      makeItem('Ken'),
      makeItem('Lilias'),
      makeItem('Robin'),
      makeItem('Milim'),
      makeItem('Politis'),
      makeItem('Choux'),
      makeItem('Lethe'),
      makeItem('Yuna'),
      makeItem('Aria'),
      makeItem('Dizzy'),
      makeItem('Zeno'),
      makeItem('Birgitta'),
      makeItem('Lilibet'),
      makeItem('Zahhak'),
      makeItem('Ervalen'),
      makeItem('Violet'),
      makeItem('Bellona'),
      makeItem('Landy'),
      makeItem('Eye of the Abyss Fumyr'),
      makeItem('ae-GISELLE'),
      makeItem('Faithless Lidica'),
      makeItem('Sage Baal & Sezan'),
      makeItem('Straze'),
      makeItem('Remnant Violet'),
      makeItem('Khawana'),
      makeItem('Great Chief Khawana'),
      makeItem('Schuri'),
      makeItem('Serila'),
      makeItem('Fighter Maya'),
      makeItem('Roaming Warrior Leo'),
      makeItem('Sealed Eye Surin'),
      makeItem('Shooting Star Achates'),
      makeItem('Tieria'),
      makeItem('Judith'),
      makeItem('Carrot', ['researcher carrot', 'sc carrot', 'rcarrot'], 'carrot_sc'),
      makeItem('Amiki', ['inheritor amiki', 'sc amiki'], 'amiki_sc'),
      makeItem('Ragnvald'),
      makeItem('Rima', ['muse rima', 'sc rima'], 'rima_sc'),
      makeItem('Jena', ['shepherd jena', 'sc jena'], 'jena_sc'),
      makeItem('Mucacha'),
      makeItem('Roozid', ['righteous thief roozid', 'sc roozid', 'rt roozid'], 'roozid_sc'),
      makeItem('Leah'),
      makeItem('Camilla'),
      makeItem('Pernilla'),
      makeItem('Hasol'),
      makeItem('Penelope'),
      makeItem('Hurado'),
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 7: Tướng có Penetrate Defense
  // Verified on ceciliabot.github.io: Penetration (76) + Increase Penetration /
  // War God / Willful Flame buffs.
  // SC rules enforced: Commander Lorina, Savior Adin, Inheritor Amiki require SC form.
  // =========================================================================
  {
    id: 'topic_7_penetrate_defense',
    index: 7,
    title: 'Tướng có Penetrate Defense',
    rule: 'Gồm cả xuyên giáp gốc, EE/Rune và buff Increase Penetration (KHÔNG tính Set Pen, Artifact, Fixed Damage).',
    items: [
      makeItem('Krau'),
      makeItem('Last Rider Krau'),
      makeItem('Guard Captain Krau'),
      makeItem('Dark Corvus'),
      makeItem('Watcher Schuri'),
      makeItem('Straze'),
      makeItem('Blood Moon Haste'),
      makeItem('Yulha'),
      makeItem('Lethe'),
      makeItem('Laia'),
      makeItem('Hwayoung'),
      makeItem('Bystander Hwayoung'),
      makeItem('Argent Waves Hwayoung'),
      makeItem('Midnight Gala Lilias'),
      makeItem('Arunka'),
      makeItem('Operator Sigret'),
      makeItem('Specimen Sez'),
      makeItem('Jenua'),
      makeItem('Dragon Bride Senya'),
      makeItem('Blooming Lidica'),
      makeItem('Tidal Rift Elvira'),
      makeItem('Cermia'),
      makeItem('Lionheart Cermia'),
      makeItem('Little Queen Charlotte'),
      makeItem('Charlotte'),
      makeItem('Summer Break Charlotte'),
      makeItem('Remnant Violet'),
      makeItem('Choux'),
      makeItem('Urban Shadow Choux'),
      makeItem('Landy'),
      makeItem('Navy Captain Landy'),
      makeItem('Abyssal Yufine'),
      makeItem('Bunny Girl Mafia Yufine'),
      makeItem('Sigret'),
      makeItem('Kise'),
      makeItem('Judge Kise'),
      makeItem('Luna'),
      makeItem('Ran'),
      makeItem('Kawerik'),
      makeItem('Mediator Kawerik'),
      makeItem('Ludwig'),
      makeItem('Eternal Wanderer Ludwig'),
      makeItem('Ervalen'),
      makeItem('Commander Pavel'),
      makeItem('Spirit Eye Celine'),
      makeItem('Architect Laika'),
      makeItem('Top Model Luluca'),
      makeItem('Requiem Roana'),
      makeItem('Immortal Wukong'),
      makeItem('Fenris'),
      makeItem('Successor Taeyou'),
      makeItem('Tori'),
      makeItem("Jack-O'"),
      makeItem('ae-GISELLE'),
      makeItem('Roy Mustang'),
      makeItem('Benimaru'),
      makeItem('Frieren'),
      makeItem('Fern'),
      makeItem('Stark'),
      makeItem('Haru'),
      makeItem('Last Piece Karin'),
      makeItem('Peacemaker Furious'),
      makeItem('Silk'),
      makeItem('Savior Adin'),
      makeItem('Holy Flame Adin'),
      makeItem('Inheritor Amiki'),
      makeItem('Commander Lorina'),
      makeItem('Rinak'),
      makeItem('Hecate'),
      makeItem('Estelle'),
      makeItem('Disciplinary Prefect Aria'),
      makeItem('Genesis Ras'),
      makeItem('Monarch of the Sword Iseria'),
      makeItem('Notos'),
      makeItem('Psyche'),
      makeItem('Bunny Girl Great Detective Moro'),
      // Additional verified Penetration heroes from CeciliaBot
      makeItem('Elvira'),
      makeItem('Lilibet'),
      makeItem('Designer Lilibet'),
      makeItem('Mort'),
      makeItem('Sage Baal & Sezan'),
      makeItem('Martial Artist Ken'),
      makeItem('Harsetti'),
      makeItem('Zio'),
      makeItem('Orte'),
      makeItem('Apocalypse Ravi'),
    ],
  },
];

// =========================================================================
// Precomputed exact-match lookup index per topic
// =========================================================================

const topicLookupCache = new Map<string, Map<string, KrillionItem>>();

function buildLookupForTopic(topic: KrillionTopic): Map<string, KrillionItem> {
  const map = new Map<string, KrillionItem>();
  for (const item of topic.items) {
    const keys = [item.name, ...(item.aliases ?? [])];
    for (const rawKey of keys) {
      const norm = normalizeKrillionText(rawKey);
      const compact = compactKrillionText(rawKey);
      if (norm && !map.has(norm)) map.set(norm, item);
      if (compact && !map.has(compact)) map.set(compact, item);
    }
  }
  return map;
}

export function getKrillionTopicByIndex(topicIndex: number): KrillionTopic | null {
  if (topicIndex < 0 || topicIndex >= KRILLION_TOPICS.length) return null;
  return KRILLION_TOPICS[topicIndex];
}

/**
 * Exact-match grader for a given topic.
 * Returns the matched KrillionItem or null (never uses partial/includes matching).
 */
export function matchKrillionAnswer(topicIndex: number, rawInput: string): KrillionItem | null {
  const topic = getKrillionTopicByIndex(topicIndex);
  if (!topic) return null;

  const norm = normalizeKrillionText(rawInput);
  const compact = compactKrillionText(rawInput);
  if (!norm && !compact) return null;

  let lookup = topicLookupCache.get(topic.id);
  if (!lookup) {
    lookup = buildLookupForTopic(topic);
    topicLookupCache.set(topic.id, lookup);
  }

  return lookup.get(norm) ?? lookup.get(compact) ?? null;
}
