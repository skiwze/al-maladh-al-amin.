// Public read-only feed for the channel's uploaded videos.
// Required Supabase Edge Function secret: YOUTUBE_API_KEY
const CHANNEL_ID = "UCa7MF6Gfb4HH5-UrL9O9pSg";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
  const apiKey = Deno.env.get("YOUTUBE_API_KEY");
  if (!apiKey) return Response.json({ error: "Missing YOUTUBE_API_KEY secret" }, { status: 500, headers: corsHeaders });
  try {
    const channelUrl = new URL("https://www.googleapis.com/youtube/v3/channels");
    channelUrl.search = new URLSearchParams({ part: "contentDetails", id: CHANNEL_ID, key: apiKey }).toString();
    const channelRes = await fetch(channelUrl);
    const channelData = await channelRes.json();
    if (!channelRes.ok) throw new Error(channelData.error?.message || "YouTube channel lookup failed");
    const uploads = channelData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploads) throw new Error("Uploads playlist was not found for this channel");

    const videos: Array<{ videoId: string; title: string; description: string; publishedAt: string; thumbnail: string; url: string }> = [];
    let pageToken = "";
    do {
      const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
      url.search = new URLSearchParams({
        part: "snippet,contentDetails", playlistId: uploads, maxResults: "50", key: apiKey,
        ...(pageToken ? { pageToken } : {}),
      }).toString();
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "YouTube videos request failed");
      for (const item of data.items || []) {
        const snippet = item.snippet || {};
        const videoId = item.contentDetails?.videoId || snippet.resourceId?.videoId;
        if (!videoId || snippet.title === "Deleted video" || snippet.title === "Private video") continue;
        const thumbs = snippet.thumbnails || {};
        const thumbnail = thumbs.maxres?.url || thumbs.standard?.url || thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url || "";
        videos.push({
          videoId,
          title: snippet.title || "فيديو من القناة",
          description: snippet.description || "",
          publishedAt: snippet.publishedAt || "",
          thumbnail,
          url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
        });
      }
      pageToken = data.nextPageToken || "";
    } while (pageToken);

    return Response.json({ success: true, count: videos.length, channelId: CHANNEL_ID, videos, fetchedAt: new Date().toISOString() }, {
      headers: { ...corsHeaders, "Cache-Control": "public, max-age=60" },
    });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 502, headers: corsHeaders });
  }
});
