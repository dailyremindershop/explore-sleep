(() => {
const $ = id => document.getElementById(id);
const TOTAL_QUESTIONS = 12;
const sections = ["home","host-panel","join-panel","player-lobby","host-game","player-game","result-panel"];
const cfg = window.EXPLORE_SLEEP_CONFIG;
const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey);
let session=null,channel=null,state=null,busy=false,lastCelebratedQuestion=null,resultAnimated=false;
function show(id){sections.forEach(s=>$(s).classList.toggle("hidden",s!==id));window.scrollTo({top:0,behavior:"smooth"});}
function save(){if(session)localStorage.setItem("exploreSleepSession",JSON.stringify(session));}
function load(){try{return JSON.parse(localStorage.getItem("exploreSleepSession")||"null")}catch{return null}}
async function api(action,extra={}){const {data,error}=await client.functions.invoke(cfg.functionName,{body:{action,...(session?{room_id:session.roomId,token:session.token}:{}),...extra}});if(error)throw new Error(data?.error||error.message||"Erreur de connexion au serveur.");if(data?.error)throw new Error(data.error);return data;}
function announce(){if(channel)channel.send({type:"broadcast",event:"refresh",payload:{at:Date.now()}}).catch(()=>{});}
async function connectRoom(roomId){if(channel)await client.removeChannel(channel);channel=client.channel("explore-sleep:"+roomId);channel.on("broadcast",{event:"refresh"},()=>refresh()).subscribe();}
async function refresh(){if(!session||busy)return;try{const r=await api("get_state");state=r.state;render();}catch(e){console.error(e);}}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function rankMarkup(players,start=1){return (players||[]).map((p,i)=>'<div class="rank-row"><span class="rank-number">'+(start+i)+'</span><span class="rank-name">'+escapeHtml(p.nickname)+'</span><strong>'+p.score+' pts</strong></div>').join("");}
function podiumMarkup(players){
 const top=(players||[]).slice(0,3);
 if(!top.length)return '<p class="muted">Aucun score enregistré.</p>';
 const positions=[{index:1,cls:"second"},{index:0,cls:"first"},{index:2,cls:"third"}];
 return positions.filter(x=>top[x.index]).map(x=>{
  const p=top[x.index],rank=x.index+1,initial=escapeHtml((p.nickname||"?").trim().charAt(0).toUpperCase());
  return '<div class="podium-person '+x.cls+'">'+(rank===1?'<div class="podium-crown">✦ ✦ ✦</div>':'<div class="podium-crown">&nbsp;</div>')+'<div class="podium-avatar">'+initial+'</div><div class="podium-name">'+escapeHtml(p.nickname)+'</div><div class="podium-score">'+p.score+' points</div><div class="podium-step">'+rank+'</div></div>';
 }).join("");
}
function celebratePlayer(){
 const old=document.querySelector(".player-celebration");if(old)old.remove();
 const burst=document.createElement("div");burst.className="player-celebration";burst.setAttribute("aria-hidden","true");
 const colors=["#ff927f","#d8f36a","#9bdce5","#c8bbff","#f5c66d"];
 for(let i=0;i<34;i++){const bit=document.createElement("i");const x=8+Math.random()*84,dx=(Math.random()-.5)*230,dy=150+Math.random()*360;bit.style.setProperty("--x",x+"%");bit.style.setProperty("--dx",dx+"px");bit.style.setProperty("--dy",dy+"px");bit.style.setProperty("--c",colors[i%colors.length]);bit.style.setProperty("--d",(Math.random()*.22)+"s");burst.appendChild(bit);}
 document.body.appendChild(burst);window.setTimeout(()=>burst.remove(),1800);
}
function sourceMarkup(q){return q.source_url&&q.source_label?'<a href="'+escapeHtml(q.source_url)+'" target="_blank" rel="noopener noreferrer">Source : '+escapeHtml(q.source_label)+' ↗</a>':"";}
function render(){
 if(!state)return;
 if(state.room.status==="finished"){
  $("final-podium").innerHTML=podiumMarkup(state.players);
  if(!resultAnimated){$("final-podium").classList.add("podium-enter");resultAnimated=true;}
  $("final-leaderboard").innerHTML=rankMarkup(state.players.slice(3),4);
  show("result-panel");return;
 }
 if(state.role==="host"){
  if(state.room.status==="lobby"){
   if(!$("qr-code").querySelector("canvas,img"))new QRCode($("qr-code"),{text:location.origin+location.pathname+"?pin="+state.room.pin,width:112,height:112,colorDark:"#1d2c43",colorLight:"#ffffff"});
   $("room-pin").textContent=state.room.pin.replace(/(\d{3})(\d{3})/,"$1 $2");
   $("player-count").textContent=state.players.length;
   $("host-players").innerHTML=rankMarkup(state.players);
   $("start-quiz").disabled=state.players.length===0;
   $("start-quiz").textContent=state.players.length?"Lancer la partie →":"En attente des participants…";
   show("host-panel");
  }else renderHostGame();
 }else{
  $("player-name").textContent=state.player?.nickname||"";
  if(state.room.status==="lobby")show("player-lobby");else renderPlayerGame();
 }
}
function renderHostGame(){
 const q=state.question;if(!q)return;
 show("host-game");
 $("host-category").textContent=q.category;
 $("host-counter").textContent=String(state.room.current_question_index+1).padStart(2,"0")+" / "+TOTAL_QUESTIONS;
 $("host-progress").style.width=((state.room.current_question_index+1)/TOTAL_QUESTIONS*100)+"%";
 $("host-question").textContent=q.prompt;
 $("answer-count").textContent=state.answer_count;
 $("host-player-total").textContent=state.players.length+" participants";
 $("host-options").innerHTML=q.options.map((o,i)=>'<div class="answer '+(state.room.answer_revealed&&i===q.correct_index?'correct':'')+'">'+String.fromCharCode(65+i)+'. '+escapeHtml(o)+'</div>').join("");
 $("host-explanation").hidden=!state.room.answer_revealed;
 $("host-explanation").innerHTML=state.room.answer_revealed?'<strong>Bonne réponse.</strong> '+escapeHtml(q.explanation)+sourceMarkup(q):"";
 $("reveal-answer").hidden=state.room.answer_revealed;
 $("next-question").hidden=!state.room.answer_revealed;
 $("next-question").textContent=state.room.current_question_index===TOTAL_QUESTIONS-1?"Voir le podium →":"Question suivante →";
}
function renderPlayerGame(){
 const q=state.question;if(!q)return;
 show("player-game");
 $("player-category").textContent=q.category;
 $("player-counter").textContent=String(state.room.current_question_index+1).padStart(2,"0")+" / "+TOTAL_QUESTIONS;
 $("player-progress").style.width=((state.room.current_question_index+1)/TOTAL_QUESTIONS*100)+"%";
 $("player-question").textContent=q.prompt;
 const answered=!!state.my_answer;
 $("player-options").innerHTML=q.options.map((o,i)=>'<button class="answer '+(answered&&state.my_answer.selected_index===i?'selected':'')+(state.room.answer_revealed&&i===q.correct_index?' correct':'')+'" data-answer="'+i+'" '+(answered?'disabled':'')+'>'+String.fromCharCode(65+i)+'. '+escapeHtml(o)+'</button>').join("");
 $("player-options").querySelectorAll("[data-answer]").forEach(b=>b.addEventListener("click",()=>submitAnswer(Number(b.dataset.answer))));
 $("player-waiting").hidden=!answered||state.room.answer_revealed;
 $("player-feedback").classList.toggle("hidden",!state.room.answer_revealed);
 if(state.room.answer_revealed){
  const questionKey=state.room.current_question_index;
  if(state.my_answer?.is_correct&&lastCelebratedQuestion!==questionKey){lastCelebratedQuestion=questionKey;celebratePlayer();}
  $("player-feedback").innerHTML=(state.my_answer?.is_correct?'<strong>Bonne réponse !</strong> ':'<strong>La bonne réponse était '+String.fromCharCode(65+q.correct_index)+'.</strong> ')+escapeHtml(q.explanation)+sourceMarkup(q);
 }
}
async function submitAnswer(selected_index){
 if(busy||state?.my_answer)return;busy=true;
 try{const r=await api("submit_answer",{selected_index});state=r.state;render();announce();}
 catch(e){alert(e.message);await refresh();}
 finally{busy=false;}
}
async function hostAction(action){
 if(busy)return;busy=true;
 try{const r=await api(action);state=r.state;render();announce();}
 catch(e){alert(e.message);}
 finally{busy=false;}
}
$("host-mode").addEventListener("click",async()=>{
 if(busy)return;busy=true;
 try{
  const r=await api("create_room");session={role:"host",roomId:r.room.id,token:r.token};save();state=r.state;
  await connectRoom(session.roomId);$("qr-code").innerHTML="";
  new QRCode($("qr-code"),{text:location.origin+location.pathname+"?pin="+r.room.pin,width:112,height:112,colorDark:"#1d2c43",colorLight:"#ffffff"});
  render();
 }catch(e){alert(e.message);}
 finally{busy=false;}
});
$("join-mode").addEventListener("click",()=>show("join-panel"));
$("join-form").addEventListener("submit",async e=>{
 e.preventDefault();if(busy)return;busy=true;$("join-error").textContent="";
 try{
  const pin=$("pin-input").value.replace(/\D/g,"").slice(0,6),nickname=$("nickname-input").value.trim();
  const r=await api("join_room",{pin,nickname});session={role:"player",roomId:r.room_id,token:r.token};save();state=r.state;
  await connectRoom(session.roomId);render();announce();
 }catch(err){$("join-error").textContent=err.message;}
 finally{busy=false;}
});
$("start-quiz").addEventListener("click",()=>hostAction("start"));
$("reveal-answer").addEventListener("click",()=>hostAction("reveal"));
$("next-question").addEventListener("click",()=>hostAction("next"));
$("back-home").addEventListener("click",()=>{localStorage.removeItem("exploreSleepSession");session=null;state=null;if(channel)client.removeChannel(channel);show("home");});
document.querySelectorAll("[data-home]").forEach(b=>b.addEventListener("click",()=>show("home")));
const pinParam=new URLSearchParams(location.search).get("pin");if(pinParam){$("pin-input").value=pinParam;show("join-panel");}
const previous=load();if(previous?.roomId&&previous?.token){session=previous;connectRoom(session.roomId).then(refresh);}
})();