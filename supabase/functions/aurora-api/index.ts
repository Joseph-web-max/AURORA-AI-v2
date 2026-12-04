import { createClient } from "npm:@supabase/supabase-js@2";
const SB=Deno.env.get("SUPABASE_URL")??"", ANON=Deno.env.get("SUPABASE_ANON_KEY")??"";
const ORIGINS=(Deno.env.get("AURORA_ALLOWED_ORIGINS")??"https://joseph-web-max.github.io").split(",").map(x=>x.trim()).filter(Boolean);
const ADMINS=(Deno.env.get("AURORA_ADMIN_EMAILS")??"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
const BASE=(Deno.env.get("AURORA_MODEL_BASE_URL")??"").replace(new RegExp("/+$"),""), KEY=Deno.env.get("AURORA_MODEL_API_KEY")??"", DEFAULT=Deno.env.get("AURORA_MODEL_NAME")??"";
const MODELS=[...new Set([DEFAULT,...(Deno.env.get("AURORA_FALLBACK_MODELS")??"").split(",").map(x=>x.trim())].filter(Boolean))];
function cors(req:Request){const o=req.headers.get("origin")??"";return {"Access-Control-Allow-Origin":o&&ORIGINS.includes(o)?o:(ORIGINS[0]??"null"),"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"GET,POST,PUT,PATCH,DELETE,OPTIONS","Access-Control-Max-Age":"86400","Vary":"Origin"}}
function out(req:Request,b:unknown,s=200){return new Response(JSON.stringify(b),{status:s,headers:{...cors(req),"Content-Type":"application/json","Cache-Control":"no-store"}})}
function err(req:Request,s:number,d:string){return out(req,{detail:d},s)}
function client(token?:string){return createClient(SB,ANON,{auth:{persistSession:false,autoRefreshToken:false},...(token?{global:{headers:{Authorization:"Bearer "+token}}}:{})})}
function privileged(){const k=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||(()=>{try{return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default||""}catch{return ""}})();if(!k)throw new Error("Supabase service credential unavailable.");return createClient(SB,k,{auth:{persistSession:false,autoRefreshToken:false}})}
async function auth(req:Request){const h=req.headers.get("authorization")??"";if(!h.toLowerCase().startsWith("bearer "))throw new Error("Sign in required.");const token=h.slice(7).trim(),c=client(token),{data,error}=await c.auth.getUser(token);if(error||!data.user)throw new Error("Invalid or expired Supabase session.");return {c,user:data.user}}
async function completion(model:string,messages:any[],max_tokens:number,temp:number){if(!BASE||!KEY)throw new Error("Set AURORA_MODEL_BASE_URL and AURORA_MODEL_API_KEY in Supabase Function secrets.");const url=BASE.endsWith("/chat/completions")?BASE:BASE+"/chat/completions";const r=await fetch(url,{method:"POST",headers:{"Authorization":"Bearer "+KEY,"Content-Type":"application/json"},body:JSON.stringify({model,messages,max_tokens,temperature:temp,stream:false}),signal:AbortSignal.timeout(110000)});const t=await r.text();if(!r.ok)throw new Error("Provider HTTP "+r.status+": "+t.slice(0,400));return JSON.parse(t)}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
 const origin=req.headers.get("origin")??"";if(origin&&!ORIGINS.includes(origin))return err(req,403,"Website origin not allowed.");
 const url=new URL(req.url),marker="/aurora-api",at=url.pathname.indexOf(marker),path=at>=0?(url.pathname.slice(at+marker.length)||"/"):(url.pathname||"/"),method=req.method;
 try{
  if(method==="GET"&&path==="/health"){if(!SB||!ANON)return err(req,503,"Supabase environment incomplete.");const {error:e}=await client().from("aurora_model_registry").select("model_id").limit(1);if(e)return err(req,503,"Database check failed: "+e.message);return out(req,{status:"healthy",service:"AURORA Supabase Edge API",database:"connected",provider_configured:!!(BASE&&KEY&&DEFAULT),model_count:MODELS.length})}
  const {c,user}=await auth(req);
  if(method==="GET"&&path==="/auth/me")return out(req,{user});
  if(method==="GET"&&(path==="/ai/native/models"||path==="/ai/models")){if(!MODELS.length)return err(req,503,"No model configured; set AURORA_MODEL_NAME.");return out(req,{object:"list",data:MODELS.map(id=>({id,object:"model",owned_by:"configured-provider"}))})}
  if(method==="POST"&&(path==="/ai/native/chat/completions"||path==="/ai/chat/completions")){
   const b=await req.json();
   const messages=Array.isArray(b.messages)?b.messages.slice(-40):[];
   if(!messages.length)return err(req,422,"messages is required.");
   const wanted=String(b.model||DEFAULT),candidates=[wanted,...MODELS.filter(x=>x!==wanted)].filter(x=>MODELS.includes(x));
   if(!candidates.length)return err(req,400,"Requested model is not allowlisted.");
   const max=Math.min(4096,Math.max(1,Number(b.max_tokens||b.max_completion_tokens||1200)));
   const temp=Math.min(1.5,Math.max(0,Number(b.temperature??.7)));
   if(b.stream===true){
    let last="No configured streaming model succeeded.";
    for(const model of candidates){
     try{
      if(!BASE||!KEY)throw new Error("Set AURORA_MODEL_BASE_URL and AURORA_MODEL_API_KEY in Supabase Function secrets.");
      const target=BASE.endsWith("/chat/completions")?BASE:BASE+"/chat/completions";
      const upstream=await fetch(target,{method:"POST",headers:{"Authorization":"Bearer "+KEY,"Content-Type":"application/json"},body:JSON.stringify({model,messages,max_tokens:max,temperature:temp,stream:true}),signal:AbortSignal.timeout(110000)});
      if(!upstream.ok){last="Provider HTTP "+upstream.status+": "+(await upstream.text()).slice(0,400);continue;}
      if(!upstream.body){last="Provider returned an empty streaming body.";continue;}
      await c.from("aurora_audit_events").insert({user_id:user.id,event_type:"chat.stream",details:{model,fallback:model!==wanted}});
      return new Response(upstream.body,{status:200,headers:{...cors(req),"Content-Type":upstream.headers.get("Content-Type")||"text/event-stream","Cache-Control":"no-cache, no-transform","Connection":"keep-alive","X-Accel-Buffering":"no"}});
     }catch(e){last=e instanceof Error?e.message:"Streaming provider failed.";}
    }
    return err(req,502,last);
   }
   let last="No configured model succeeded.";
   for(const model of candidates){
    try{const result=await completion(model,messages,max,temp);await c.from("aurora_audit_events").insert({user_id:user.id,event_type:"chat.completion",details:{model,fallback:model!==wanted}});return out(req,result)}
    catch(e){last=e instanceof Error?e.message:"Provider failed.";}
   }
   return err(req,502,last);
  }
  if(path==="/sync"&&method==="GET"){const since=Math.max(0,Number(url.searchParams.get("since")||0)),{data,error:e}=await c.from("aurora_sync_items").select("id,kind,data,updated_at,deleted,sts").eq("user_id",user.id).gt("sts",since).order("sts").order("id").limit(201);if(e)return err(req,500,e.message);const rows=data??[],items=rows.slice(0,200);return out(req,{items,more:rows.length>200,cursor:rows.length>200&&items.length?items[items.length-1].sts:Date.now()})}
  if(path==="/sync"&&method==="POST"){const b=await req.json(),now=Date.now(),a=Array.isArray(b.items)?b.items:[];if(a.length>50)return err(req,413,"Maximum 50 sync rows per request.");const rows=a.filter((x:any)=>x&&typeof x.id==="string"&&["chat","project"].includes(x.kind)&&typeof x.data==="string").map((x:any,i:number)=>({user_id:user.id,id:x.id.slice(0,64),kind:x.kind,data:x.deleted?"{}":x.data.slice(0,900000),updated_at:Math.min(Number(x.updated_at)||now,now+300000),deleted:x.deleted?1:0,sts:now+i}));if(rows.length){const {error:e}=await c.from("aurora_sync_items").upsert(rows,{onConflict:"user_id,id"});if(e)return err(req,500,e.message)}return out(req,{applied:rows.length})}
  if(path==="/projects"&&method==="GET"){const {data,error:e}=await c.from("aurora_projects").select("id,name,description,created_at,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(100);if(e)return err(req,500,e.message);return out(req,data??[])}
  if(path==="/projects"&&method==="POST"){const b=await req.json();if(!String(b.name||"").trim())return err(req,422,"Project name required.");const {data,error:e}=await c.from("aurora_projects").insert({user_id:user.id,name:String(b.name).slice(0,120),description:String(b.description||"").slice(0,2000),content:b.content??{}}).select("id,name,created_at").single();if(e)return err(req,500,e.message);return out(req,data,201)}
  if(path==="/files"&&method==="GET"){const {data,error:e}=await c.storage.from("aurora-files").list(user.id,{limit:100});if(e)return err(req,500,e.message);return out(req,(data??[]).map(f=>({filename:f.name,size:f.metadata?.size??0,created_at:f.created_at})))}
  if(path==="/evo/feedback"&&method==="POST"){const b=await req.json();const {error:e}=await c.from("aurora_feedback").insert({user_id:user.id,prompt:String(b.prompt||"").slice(0,4000),answer:String(b.answer||"").slice(0,8000),rating:Number(b.rating)||0,correction:String(b.correction||"").slice(0,8000)});if(e)return err(req,500,e.message);return out(req,{ok:true})}
  if(path==="/research/tasks"&&method==="GET"){const {data,error:e}=await c.from("aurora_research_tasks").select("*").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);if(e)return err(req,500,e.message);return out(req,data??[])}
  if(path==="/research/tasks"&&method==="POST"){const b=await req.json();if(!String(b.prompt||"").trim())return err(req,422,"Research question required.");const {data,error:e}=await c.from("aurora_research_tasks").insert({user_id:user.id,prompt:String(b.prompt).slice(0,4000),category:String(b.category||"general").slice(0,80),status:"queued"}).select("id,status,created_at").single();if(e)return err(req,500,e.message);return out(req,data,201)}
  if(path==="/research/admin/tasks"&&method==="GET"){if(!user.email||!ADMINS.includes(user.email.toLowerCase()))return err(req,403,"Administrator access is not configured for this account.");const {data,error:e}=await privileged().from("aurora_research_tasks").select("*").is("user_id",null).order("created_at",{ascending:false}).limit(100);if(e)return err(req,500,e.message);return out(req,data??[])}
  const reviewPrefix="/research/admin/tasks/",reviewSuffix="/review",reviewTaskId=path.startsWith(reviewPrefix)&&path.endsWith(reviewSuffix)?path.slice(reviewPrefix.length,-reviewSuffix.length):"";
  if(reviewTaskId&&method==="POST"){if(!user.email||!ADMINS.includes(user.email.toLowerCase()))return err(req,403,"Administrator access is not configured.");const b=await req.json();if(!["approved","rejected"].includes(b.status))return err(req,422,"status must be approved or rejected.");const {error:e}=await privileged().from("aurora_research_tasks").update({status:b.status,reviewed_at:new Date().toISOString()}).eq("id",reviewTaskId).is("user_id",null);if(e)return err(req,500,e.message);return out(req,{ok:true,status:b.status})}
  if(path==="/settings/provider"&&method==="GET")return out(req,{configured:!!(BASE&&KEY&&DEFAULT),model:DEFAULT,secrets_managed_in_supabase:true});
  if(path==="/settings/provider"&&method==="PUT")return err(req,403,"Provider keys are server secrets. Set them in Supabase Dashboard → Edge Functions → Secrets.");
  if(path.startsWith("/foundry/")||path.startsWith("/evo/")||path.startsWith("/code/")||path.startsWith("/ai/search"))return err(req,501,"This advanced module is not migrated in the Supabase-only edition; it is not simulated.");
  return err(req,404,"Route not available in this Supabase-only edition.");
 }catch(e){const m=e instanceof Error?e.message:"Request failed.";return err(req,/Sign in required|Invalid or expired/.test(m)?401:500,m)}
});
