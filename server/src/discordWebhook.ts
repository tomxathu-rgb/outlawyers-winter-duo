export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordWebhookPayload {
  content?: string;
  title: string;
  description?: string;
  color?: number; // Decimal RGB
  fields?: DiscordEmbedField[];
  footer?: string;
}

export async function postDiscordWebhook(
  webhookUrl: string,
  payload: DiscordWebhookPayload
): Promise<{ ok: boolean; error?: string }> {
  const url = webhookUrl.trim();
  if (!url) return { ok: false, error: 'Chưa cấu hình Discord Webhook URL.' };
  if (!/^https:\/\/(discord\.com|discordapp\.com|canary\.discord\.com|ptb\.discord\.com)\/api\/webhooks\//i.test(url)) {
    return { ok: false, error: 'Webhook URL phải là link Discord Webhook hợp lệ.' };
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: "Outlawyer's Winter Duo",
        ...(payload.content ? { content: payload.content } : {}),
        embeds: [
          {
            title: payload.title,
            description: payload.description ?? '',
            color: payload.color ?? 0xf5c542,
            fields: payload.fields ?? [],
            footer: { text: payload.footer ?? "otulowyet • Outlawyer's Winter Duo 27.12" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });

    if (!res.ok) {
      return { ok: false, error: `Discord trả về mã lỗi HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi kết nối Discord';
    return { ok: false, error: message };
  }
}
