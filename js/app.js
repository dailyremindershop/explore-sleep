(() => {
const $ = id => document.getElementById(id);
const sections = ["home","host-panel","join-panel","quiz-panel","result-panel"];
function show(id){sections.forEach(s=>$(s).classList.toggle("hidden",s!==id));window.scrollTo({top:0,behavior:"smooth"});}
let index=0,score=0,answered=false,roomCode="";
function makePin(){return String(Math.floor(100000+Math.random()*900000));}
function newRoom(){roomCode=makePin();$("room-pin").textContent=roomCode.replace(/(\d{3})(\d{3})/,"$1 $2");}
$("host-mode").addEventListener("click",()=>{show("host-panel");newRoom();});
$("join-mode").addEventListener("click",()=>show("join-panel"));
document.querySelectorAll("[data-home]").forEach(b=>b.addEventListener("click",()=>show("home")));
$("new-room").addEventListener("click",newRoom);
$("join-form").addEventListener("submit",e=>{e.preventDefault();const pin=$("pin-input").value.trim();const name=$("nickname-input").value.trim();if(pin.length<4||!name)return;alert("La salle "+pin+" est prête à être rejointe lorsque le mode multijoueur sera connecté. Cette préversion ne crée pas encore de session partagée.");});
$("start-quiz").addEventListener("click",()=>{index=0;score=0;renderQuestion();show("quiz-panel");});
function renderQuestion(){answered=false;const item=window.SLEEP_QUESTIONS[index];$("quiz-category").textContent=item.category;$("quiz-counter").textContent=String(index+1).padStart(2,"0")+" / "+window.SLEEP_QUESTIONS.length;$("progress-bar").style.width=((index)/window.SLEEP_QUESTIONS.length*100)+"%";$("question-text").textContent=item.q;$("answers").innerHTML="";$("feedback").classList.add("hidden");$("next-question").disabled=true;$("next-question").textContent=index===window.SLEEP_QUESTIONS.length-1?"Voir le résultat →":"Question suivante →";item.a.forEach((answer,i)=>{const b=document.createElement("button");b.className="answer";b.textContent=String.fromCharCode(65+i)+".  "+answer;b.addEventListener("click",()=>choose(i));$("answers").appendChild(b);});}
function choose(choice){if(answered)return;answered=true;const item=window.SLEEP_QUESTIONS[index];if(choice===item.correct)score++;[...$("answers").children].forEach((b,i)=>{b.disabled=true;if(i===item.correct)b.classList.add("correct");else if(i===choice)b.classList.add("wrong");});$("feedback").innerHTML=(choice===item.correct?"<strong>Bonne réponse.</strong> ":"<strong>Pas tout à fait.</strong> ")+item.explain;$("feedback").classList.remove("hidden");$("next-question").disabled=false;}
$("next-question").addEventListener("click",()=>{if(index<window.SLEEP_QUESTIONS.length-1){index++;renderQuestion();}else{$("final-score").textContent="Votre score : "+score+" / "+window.SLEEP_QUESTIONS.length+". Le plus intéressant reste ce que vous avez appris en chemin.";show("result-panel");}});
$("restart").addEventListener("click",()=>{index=0;score=0;renderQuestion();show("quiz-panel");});
$("question-count").textContent=window.SLEEP_QUESTIONS.length;
})();