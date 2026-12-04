import { createClient } from "npm:@supabase/supabase-js@2";
const URL=Deno.env.get("SUPABASE_URL")??"",CRON=Deno.env.get("AURORA_CRON_SECRET")??"";
const BASE=(Deno.env.get("AURORA_MODEL_BASE_URL")??"").replace(new RegExp("/+$"),""),KEY=Deno.env.get("AURORA_MODEL_API_KEY")??"";
const MODEL=Deno.env.get("AURORA_MODEL_NAME")??"",JUDGE=Deno.env.get("AURORA_RESEARCH_JUDGE_MODEL")||MODEL,TAVILY=Deno.env.get("TAVILY_API_KEY")??"";
function svc(){const k=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||(()=>{try{return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default||""}catch{return ""}})();return k?createClient(URL,k,{auth:{persistSession:false,autoRefreshToken:false}}):null}
function reply(status:number,body:unknown){return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}})}
async function ask(model:string,messages:unknown[],max_tokens=1000){if(!BASE||!KEY||!model)throw new Error("Configure model secrets in Supabase.");const endpoint=BASE.endsWith("/chat/completions")?BASE:BASE+"/chat/completions";const r=await fetch(endpoint,{method:"POST",headers:{"Authorization":"Bearer "+KEY,"Content-Type":"application/json"},body:JSON.stringify({model,messages,max_tokens,temperature:.2,stream:false}),signal:AbortSignal.timeout(25000)});const t=await r.text();if(!r.ok)throw new Error("Provider HTTP "+r.status+": "+t.slice(0,300));return JSON.parse(t)?.choices?.[0]?.message?.content??""}
async function search(q:string){if(!TAVILY)return [];const r=await fetch("https://api.tavily.com/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({api_key:TAVILY,query:q,max_results:4}),signal:AbortSignal.timeout(20000)});if(!r.ok)return [];const j=await r.json();return (j.results??[]).map((x:any)=>({title:x.title,url:x.url,snippet:String(x.content??"").slice(0,1000)}))}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok");
 const supplied=req.headers.get("x-aurora-cron-key")??"";
 if(CRON.length<32||supplied.length!==CRON.length||supplied!==CRON)return reply(403,{detail:"Invalid scheduled-worker secret."});
 const db=svc();if(!URL||!db)return reply(503,{detail:"Supabase service credentials unavailable."});
 try{
  const seed=await ask(MODEL,[{role:"system",content:"You are AURORA Research Lab. Produce useful, specific research questions. Return valid JSON only."},{role:"user",content:"Generate exactly one difficult but answerable research question in different fields among economics, mathematics, physics, engineering, computer science, agriculture, robotics, finance, law and education. Return a JSON array with category and question. Avoid personal data and dangerous operational instructions."}],700);
  const seedLines=seed.trim().split("\n");if(seedLines[0]?.startsWith("```"))seedLines.shift();if(seedLines.at(-1)?.trim()==="```")seedLines.pop();const qs=JSON.parse(seedLines.join("\n").trim());
  if(!Array.isArray(qs))throw new Error("Question generator did not return JSON.");
  const created=[];
  for(const item of qs.slice(0,1)){
   const question=String(item.question??"").trim().slice(0,3000);if(question.length<20)continue;
   const evidence=await search(question);
   const answer=await ask(MODEL,[{role:"system",content:"Answer carefully. Distinguish established knowledge from uncertainty. Cite supplied URLs as [1], [2]. Do not invent sources."},{role:"user",content:"Question: "+question+"\\nEvidence:\\n"+evidence.map((x:any,i)=>"["+(i+1)+"] "+x.title+" — "+x.url+"\\n"+x.snippet).join("\\n\\n")}],1100);
   const critique=await ask(JUDGE,[{role:"system",content:"Critique this answer. Return JSON only with score 0-10, issues array, recommendation. Do not call it verified."},{role:"user",content:"QUESTION: "+question+"\\nANSWER: "+answer+"\\nEVIDENCE: "+JSON.stringify(evidence)}],400);
   let evaluation:any={raw:critique};try{evaluation=JSON.parse(critique)}catch{}
   const score=Number(evaluation.score);
   const {data,error}=await db.from("aurora_research_tasks").insert({user_id:null,prompt:question,category:String(item.category??"general").slice(0,80),status:"awaiting_review",answer,evidence,evaluator_score:Number.isFinite(score)?score:null,evaluation}).select("id,category,status").single();
   if(error)throw error;created.push(data);
  }
  return reply(200,{ok:true,created:created.length,tasks:created,note:"Model-evaluated drafts require human review; none are automatically marked verified."});
 }catch(e){return reply(500,{detail:e instanceof Error?e.message:"Research worker failed."})}
});
