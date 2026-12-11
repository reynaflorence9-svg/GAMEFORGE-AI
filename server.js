import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(root, "public");

// Load a local .env file without adding a runtime dependency. Existing process env wins.
try {
  const envText = await readFile(join(root, ".env"), "utf8");
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[match[1]] = value;
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const port = Number(process.env.PORT || 3000);
const mime = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml" };

function json(res, status, data) {
  res.writeHead(status, { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" });
  res.end(JSON.stringify(data));
}
async function body(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 24_000) throw new Error("Request too large");
  }
  return JSON.parse(raw || "{}");
}
function localDesign(input) {
  const idea = String(input.idea || "").slice(0, 1800);
  const genre = String(input.genre || "مغامرة").slice(0, 40);
  const artStyle = String(input.artStyle || "نيون خيالي").slice(0, 50);
  const platform = String(input.platform || "متصفح").slice(0, 30);
  const difficulty = String(input.difficulty || "متوسط").slice(0, 30);
  return {
    title: idea.split(/[،.!؟\n]/)[0]?.trim().slice(0, 48) || "مغامرة جديدة",
    logline: idea || "مغامرة قصيرة تجمع الاستكشاف والتحدي والتقدم.",
    genre, artStyle, platform, difficulty,
    coreLoop: ["استكشف المنطقة", "اجمع الموارد واكتشف الأسرار", "طوّر قدراتك", "افتح تحدياً جديداً"],
    mechanics: ["حركة سلسة", "مقتنيات قابلة للجمع", "عوائق متحركة", "تصاعد تدريجي للصعوبة"],
    playerGoal: "أكمل الهدف الرئيسي مع اكتشاف أسرار العالم.",
    levelIdeas: [
      { name:"البداية", objective:"تعلّم الحركة واجمع أول العناصر.", challenge:"عوائق بسيطة." },
      { name:"الاختبار", objective:"استخدم المهارات بذكاء.", challenge:"تحديات متحركة ومسارات بديلة." },
      { name:"الإنجاز", objective:"واجه التحدي الختامي.", challenge:"مزيج من المهارات السابقة." }
    ],
    retention: ["أهداف قصيرة وواضحة", "تنوع في التحديات", "مكافآت عادلة ذات معنى", "إمكانية التوقف والاستئناف"],
    accessibility: ["إعادة تعيين الأزرار", "خيارات لتقليل الحركة", "مستويات صعوبة قابلة للتعديل"],
    generatedBy: "demo"
  };
}
async function generate(input) {
  const fallback = localDesign(input);
  if (!process.env.AI_API_KEY) return fallback;
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  const response = await fetch(base + "/chat/completions", {
    method:"POST",
    headers:{ "authorization": "Bearer " + process.env.AI_API_KEY, "content-type":"application/json" },
    body:JSON.stringify({
      model,
      temperature:0.75,
      response_format:{type:"json_object"},
      messages:[
        {role:"system",content:"You are GAMEFORGE AI, a professional game designer. Return only valid JSON with keys title, logline, genre, artStyle, platform, difficulty, coreLoop (array of 4 strings), mechanics (array of 4 strings), playerGoal, levelIdeas (array of 3 objects with name, objective, challenge), retention (array of 4 strings), accessibility (array of 3 strings). Design an original, feasible game. Favor player agency, fair progression, and healthy play; never promise endless fun."},
        {role:"user",content:JSON.stringify({idea:String(input.idea||"").slice(0,1800),genre:String(input.genre||"مغامرة"),artStyle:String(input.artStyle||"نيون خيالي"),platform:String(input.platform||"متصفح"),difficulty:String(input.difficulty||"متوسط")})}
      ]
    })
  });
  if (!response.ok) throw new Error("AI provider returned HTTP " + response.status);
  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI provider returned an empty response");
  let parsed;
  try { parsed = JSON.parse(content); } catch { throw new Error("AI response was not valid JSON"); }
  const safeText = (v, max=500) => typeof v === "string" ? v.slice(0,max) : "";
  const safeArray = (v, max=6) => Array.isArray(v) ? v.slice(0,max).map(x=>safeText(x,220)).filter(Boolean) : [];
  return {
    title:safeText(parsed.title,80)||fallback.title, logline:safeText(parsed.logline,600)||fallback.logline,
    genre:fallback.genre, artStyle:fallback.artStyle, platform:fallback.platform, difficulty:fallback.difficulty,
    coreLoop:safeArray(parsed.coreLoop,5), mechanics:safeArray(parsed.mechanics,8),
    playerGoal:safeText(parsed.playerGoal,300),
    levelIdeas:Array.isArray(parsed.levelIdeas)?parsed.levelIdeas.slice(0,5).map(x=>({name:safeText(x?.name,80),objective:safeText(x?.objective,220),challenge:safeText(x?.challenge,220)})) : fallback.levelIdeas,
    retention:safeArray(parsed.retention,6), accessibility:safeArray(parsed.accessibility,6), generatedBy:"ai"
  };
}

const server = http.createServer(async (req,res) => {
  try {
    if (req.method === "POST" && req.url === "/api/generate") {
      const input = await body(req);
      if (typeof input.idea !== "string" || input.idea.trim().length < 5) return json(res,400,{error:"اكتب وصفاً من خمس خانات على الأقل."});
      const design = await generate(input);
      return json(res,200,{design, mode:design.generatedBy});
    }
    if (req.method === "GET" && req.url === "/api/health") return json(res,200,{ok:true,aiConfigured:Boolean(process.env.AI_API_KEY)});
    if (req.method !== "GET" && req.method !== "HEAD") return json(res,405,{error:"Method not allowed"});
    const requestPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const pathname = requestPath === "/" ? "/index.html" : requestPath;
    const safePath = normalize(pathname).replace(/^([.][.][/\\])+/, "");
    const filePath = join(publicDir, safePath);
    if (!filePath.startsWith(publicDir)) return json(res,403,{error:"Forbidden"});
    const data = await readFile(filePath);
    res.writeHead(200,{"content-type":mime[extname(filePath)]||"application/octet-stream","x-content-type-options":"nosniff"});
    res.end(req.method==="HEAD"?undefined:data);
  } catch (err) {
    json(res,500,{error:err.message || "Unexpected server error"});
  }
});
server.listen(port,()=>console.log("GAMEFORGE AI running at http://localhost:"+port));