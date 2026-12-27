import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const DATA_PATH = path.join(ROOT, 'data', 'round8_soulburn.json');
const MISSING_MEDIA_PATH = path.join(ROOT, 'missing_media.json');
const CHECKLIST_PATH = path.join(ROOT, 'ROUND8_HOST_CHECKLIST.md');

const VALID_TIERS = [200, 400, 600];
const TIER_TIMERS = { 200: 12, 400: 15, 600: 18 };
const VALID_MEDIA_TYPES = new Set([
  'none',
  'image_pixel',
  'image_silhouette',
  'image_zoom',
  'image_icon',
  'image_creator',
  'audio_s3',
  'audio_ost',
  'video_custom',
  'math_anim',
]);

const FORBIDDEN_PATTERNS = [
  { label: 'Emote/Sticker', regex: /\b(emote|sticker)\b/i },
  { label: 'Hunt 1-13', regex: /\b(w13|b13|g13|a13|c13|wyvern\s*1[0-3]|banshee\s*1[0-3]|golem\s*1[0-3]|hunt\s*1[0-3]|tầng\s*1[0-3])\b/i },
  { label: 'Secret Shop gold', regex: /secret\s*shop/i },
  { label: 'Gear Score', regex: /gear\s*score/i },
  { label: 'Politis CR', regex: /politis\s*cr/i },
  { label: 'Yuna Engine', regex: /yuna\s*engine/i },
];

function resolveMediaExists(mediaFile) {
  const candidates = [
    path.join(ROOT, mediaFile),
    path.join(ROOT, 'server', mediaFile),
    path.join(ROOT, 'client', 'public', mediaFile),
  ];
  for (const full of candidates) {
    if (fs.existsSync(full)) return { exists: true, foundPath: full };
  }
  return { exists: false, foundPath: null };
}

function main() {
  if (!fs.existsSync(DATA_PATH)) {
    console.error(`ERROR: Missing ${DATA_PATH}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
  const questions = Array.isArray(raw) ? raw : raw.questions;
  if (!Array.isArray(questions)) {
    console.error('ERROR: round8_soulburn.json must contain a "questions" array.');
    process.exit(1);
  }

  const errors = [];
  const warnings = [];

  // 1. Check total count = 135
  if (questions.length !== 135) {
    errors.push(`Expected 135 questions, found ${questions.length}.`);
  }

  // 2. Build expected IDs
  const expectedIds = new Set();
  for (const tier of VALID_TIERS) {
    for (let i = 1; i <= 45; i++) {
      expectedIds.add(`Q${tier}_${String(i).padStart(2, '0')}`);
    }
  }

  const seenIds = new Set();
  const seenMediaFiles = new Map();
  const tierCounts = { 200: 0, 400: 0, 600: 0 };
  const mediaTypeCounts = {};
  const missingMedia = [];
  const reviewItems = [];
  let q600_45 = null;

  for (const q of questions) {
    const id = q?.id ?? '<missing-id>';
    const requiredFields = [
      'id', 'tier', 'timer_sec', 'category', 'media_type',
      'media_file', 'question', 'answer', 'accepted_answers', 'host_note',
    ];
    for (const f of requiredFields) {
      if (q[f] === undefined || q[f] === null) {
        errors.push(`[${id}] Missing required field "${f}".`);
      }
    }

    if (seenIds.has(id)) {
      errors.push(`[${id}] Duplicate ID.`);
    }
    seenIds.add(id);

    if (!expectedIds.has(id)) {
      errors.push(`[${id}] Unexpected ID format (expected Q200_01..Q600_45).`);
    }

    if (!VALID_TIERS.includes(q.tier)) {
      errors.push(`[${id}] Invalid tier "${q.tier}".`);
    } else {
      tierCounts[q.tier]++;
      const expectedTimer =
        q.media_type === 'math_anim'
          ? (q.tier === 200 ? 16 : q.tier === 600 ? 22 : TIER_TIMERS[q.tier])
          : TIER_TIMERS[q.tier];
      if (q.timer_sec !== expectedTimer && q.timer_sec !== TIER_TIMERS[q.tier]) {
        errors.push(`[${id}] Invalid timer_sec ${q.timer_sec} for tier ${q.tier} (expected ${expectedTimer}).`);
      }
    }

    if (!VALID_MEDIA_TYPES.has(q.media_type)) {
      errors.push(`[${id}] Invalid media_type "${q.media_type}".`);
    } else {
      mediaTypeCounts[q.media_type] = (mediaTypeCounts[q.media_type] || 0) + 1;
    }

    if (!Array.isArray(q.accepted_answers) || q.accepted_answers.length === 0) {
      errors.push(`[${id}] accepted_answers must be a non-empty array.`);
    }

    // Media file checks
    const mf = typeof q.media_file === 'string' ? q.media_file.trim() : '';
    if (q.media_type === 'none') {
      if (mf !== '') {
        warnings.push(`[${id}] media_type is "none" but media_file is "${mf}".`);
      }
    } else {
      if (!mf) {
        errors.push(`[${id}] media_type "${q.media_type}" requires a non-empty media_file.`);
      } else {
        const key = mf.toLowerCase();
        if (seenMediaFiles.has(key)) {
          errors.push(`[${id}] Duplicate media_file "${mf}" (already used by ${seenMediaFiles.get(key)}).`);
        } else {
          seenMediaFiles.set(key, id);
        }
        if (q.media_type !== 'math_anim') {
          const check = resolveMediaExists(mf);
          if (!check.exists) {
            missingMedia.push({
              id: q.id,
              tier: q.tier,
              category: q.category,
              media_type: q.media_type,
              media_file: mf,
              answer: q.answer,
              needs_host_review: Boolean(q.needs_host_review),
            });
          }
        }
      }
    }

    // Forbidden terms check
    const combinedText = `${q.category} ${q.question} ${q.answer} ${q.host_note}`;
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.regex.test(combinedText)) {
        errors.push(`[${id}] Forbidden content detected (${rule.label}).`);
      }
    }

    // Creator check (only YDCB allowed)
    if (q.media_type === 'image_creator' && !/ydcb/i.test(q.answer)) {
      errors.push(`[${id}] Only YDCB is allowed as image_creator.`);
    }

    if (q.id === 'Q600_45') {
      q600_45 = q;
      if (q.generated_by !== 'antigravity_q600_45') {
        errors.push('[Q600_45] Must have generated_by: "antigravity_q600_45".');
      }
      if (typeof q.needs_host_review !== 'boolean') {
        errors.push('[Q600_45] Must have a boolean needs_host_review field.');
      }
    }

    if (q.needs_host_review) {
      reviewItems.push(q);
    }
  }

  // Check missing IDs
  for (const exp of expectedIds) {
    if (!seenIds.has(exp)) {
      errors.push(`Missing expected ID "${exp}".`);
    }
  }

  for (const tier of VALID_TIERS) {
    if (tierCounts[tier] !== 45) {
      errors.push(`Tier ${tier} has ${tierCounts[tier]} questions (expected 45).`);
    }
  }

  // Write missing_media.json
  const missingPayload = {
    generated_at: new Date().toISOString(),
    total_media_questions: seenMediaFiles.size,
    missing_count: missingMedia.length,
    expected_root_folder: 'server/media/round8/ (hoặc media/round8/)',
    missing: missingMedia,
  };
  fs.writeFileSync(MISSING_MEDIA_PATH, JSON.stringify(missingPayload, null, 2) + '\n', 'utf-8');

  // Write ROUND8_HOST_CHECKLIST.md
  const lines = [];
  lines.push('# ROUND 8 — VỀ ĐÍCH SOULBURN • HOST CHECKLIST');
  lines.push('');
  lines.push(`- **Tổng số câu hỏi:** ${questions.length} / 135 (Tier 200: ${tierCounts[200]} • Tier 400: ${tierCounts[400]} • Tier 600: ${tierCounts[600]})`);
  lines.push(`- **Tổng câu có Media (Ảnh/Audio):** ${seenMediaFiles.size} | **Thiếu file trên ổ đĩa:** ${missingMedia.length} (xem \`missing_media.json\`)`);
  lines.push(`- **Số câu gắn \`needs_host_review: true\`:** ${reviewItems.length}`);
  lines.push(`- **Trạng thái kiểm định:** ${errors.length === 0 ? '✅ HỢP LỆ (0 lỗi)' : `❌ CÓ ${errors.length} LỖI`}`);
  lines.push('');
  lines.push('## Thống Kê Media Type');
  lines.push('');
  lines.push('| Media Type | Số Lượng |');
  lines.push('| --- | ---: |');
  for (const [k, v] of Object.entries(mediaTypeCounts).sort()) {
    lines.push(`| \`${k}\` | ${v} |`);
  }
  lines.push('');

  lines.push('## 1. Slot Đặc Biệt `Q600_45` (`generated_by: "antigravity_q600_45"`)');
  lines.push('');
  if (q600_45) {
    lines.push(`- **ID:** \`${q600_45.id}\` | **Tier:** ${q600_45.tier} SS (${q600_45.timer_sec}s) | **Thể loại:** ${q600_45.category}`);
    lines.push(`- **Câu hỏi:** ${q600_45.question}`);
    lines.push(`- **Đáp án:** **${q600_45.answer}**`);
    lines.push(`- **Accepted Answers:** \`${q600_45.accepted_answers.join('`, `')}\``);
    lines.push(`- **Host Note:** ${q600_45.host_note}`);
    lines.push(`- **Trạng thái:** [ ] Host đã duyệt`);
  } else {
    lines.push('- ❌ Không tìm thấy `Q600_45`!');
  }
  lines.push('');

  lines.push(`## 2. Danh Sách Mọi Câu Hỏi Cần Host Duyệt (\`needs_host_review: true\` — ${reviewItems.length} câu)`);
  lines.push('');
  for (const tier of VALID_TIERS) {
    const tierReviews = reviewItems.filter((q) => q.tier === tier);
    lines.push(`### Tier ${tier} SS (${tierReviews.length} câu)`);
    lines.push('');
    lines.push('| Duyệt | ID | Thể Loại | Media File | Câu Hỏi | Đáp Án | Ghi Chú Host |');
    lines.push('| :---: | --- | --- | --- | --- | --- | --- |');
    for (const q of tierReviews) {
      const mf = q.media_file ? `\`${q.media_file}\`` : '_(none)_';
      lines.push(`| [ ] | \`${q.id}\` | ${q.category} | ${mf} | ${q.question.replace(/\|/g, '\\|')} | **${q.answer}** | ${q.host_note.replace(/\|/g, '\\|')} |`);
    }
    lines.push('');
  }

  lines.push('## 3. Hướng Dẫn Chuẩn Bị File Media');
  lines.push('');
  lines.push('- Đặt toàn bộ file ảnh/audio vào thư mục `server/media/round8/` (hoặc `media/round8/` ở thư mục gốc) đúng theo đường dẫn trong `missing_media.json`.');
  lines.push('- Sau khi chép file xong, chạy lại `npm run validate:round8` để cập nhật `missing_media.json` về `0` file thiếu.');
  lines.push('');

  fs.writeFileSync(CHECKLIST_PATH, lines.join('\n'), 'utf-8');

  console.log('=== ROUND 8 VALIDATION SUMMARY ===');
  console.log(`Total questions: ${questions.length} (200: ${tierCounts[200]}, 400: ${tierCounts[400]}, 600: ${tierCounts[600]})`);
  console.log(`Unique media files: ${seenMediaFiles.size} (missing on disk: ${missingMedia.length})`);
  console.log(`Needs host review: ${reviewItems.length}`);
  console.log(`Wrote: ${MISSING_MEDIA_PATH}`);
  console.log(`Wrote: ${CHECKLIST_PATH}`);

  if (warnings.length > 0) {
    console.warn('\nWarnings:');
    for (const w of warnings) console.warn(`  - ${w}`);
  }
  if (errors.length > 0) {
    console.error('\nErrors:');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log('\nPASS: All 135 questions validated cleanly!');
}

main();
