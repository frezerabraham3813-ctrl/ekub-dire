function me(){return state.members.find(m=>m.id===state.me.id)||{};}
function owner(){return !!me().is_owner;}
async function run(q){var r=await q;if(r.error)toast(r.error.message);else{toast("ተሳክቷል");loadAll();}}
function avatar(m){return m.avatar_url?"<img class='av' alt='' src='"+esc(m.avatar_url)+"'>":"<span class='av'>"+esc((m.name||"?").charAt(0))+"</span>";}
function btn(call,label){return "<button class='g' onclick=\""+call+"\">"+label+"</button>";}
renderMembers=function(){var won=wonIds();$("ml").innerHTML=state.members.map(m=>{
 var months={};state.pays.filter(p=>p.user_id===m.id).forEach(p=>months[p.month]=(months[p.month]||0)+Number(p.amount));
 var cells=Object.keys(months).sort().map(k=>"<span class='mon'><small>"+esc(k)+"</small><b>"+money(months[k])+"</b></span>").join("");
 var a="'"+m.id+"'",b="";
 if(owner()){b=btn("toggleDraw("+a+")",m.in_draw?"🎯 ከእጣ አውጣ":"➕ እጣ አስገባ")+btn("editUsername("+a+")","✎ Username")+(m.avatar_url?btn("setAvatar("+a+",null)","ፎቶ አጥፋ"):"");
  if(m.id!==state.me.id)b+=btn("setRole("+a+",'"+(m.role==="admin"?"member":"admin")+"')",t(m.role==="admin"?"removeadmin":"makeadmin"))+btn("resetPassword("+a+")","🔑 "+t("resetpw"))+btn("removeMember("+a+")",t("remove"));}
 return "<li class='mrow'><div>"+avatar(m)+" <b>"+esc(m.name)+"</b>"+(won.includes(m.id)?" <span class='won'>✓</span>":"")+(m.in_draw?"":" <small>(እጣ ውስጥ የለም)</small>")+(m.role==="admin"?" <small>"+t("adminLabel")+"</small>":"")+"</div><div class='months'>"+cells+"</div><div>"+b+"</div></li>";}).join("");};
renderWheel=function(){var won=wonIds();drawWheel(state.members.filter(m=>m.in_draw&&!won.includes(m.id)).map(m=>m.name));};
var baseWins=renderWinners;
renderWinners=function(){baseWins();if(!state.me.admin)return;[...$("wins").children].forEach((li,i)=>{var d=state.draws[i];if(!d)return;
 if(!owner()){li.querySelectorAll("button").forEach(x=>x.remove());return;}
 li.insertAdjacentHTML("beforeend",btn("cancelDraw("+d.id+")","↺ ሰርዝና ድጋሚ አውጣ"));});};
function cancelDraw(id){if(confirm("ይህ እጣ ይሰረዝ? ሰውየው ወደ እጣ ይመለሳል።"))run(sb.rpc("owner_cancel_draw",{p_id:id}));}
function toggleDraw(id){var m=state.members.find(x=>x.id===id);run(sb.from("profiles").update({in_draw:!m.in_draw}).eq("id",id));}
function editUsername(id){var u=prompt("አዲስ username");if(u)run(sb.rpc("owner_set_username",{p_id:id,p_user:u.trim()}));}
setRole=function(id,role){if(confirm(t("ask")))run(sb.rpc("owner_set_role",{p_id:id,p_role:role}));};
resetPassword=function(id){var p=prompt(t("newpw"));if(p&&p.length>=6)run(sb.rpc("owner_reset_password",{p_id:id,p_password:p}));else if(p)toast(t("newpw"));};
function setAvatar(id,url){run(sb.rpc("set_avatar",{p_id:id,p_url:url}));}
async function uploadPhoto(f){if(!f)return;if(f.size>2e6){toast("ፎቶው ከ2MB በታች ይሁን");return;}
 var path=state.me.id+"/"+Date.now(),r=await sb.storage.from("avatars").upload(path,f);if(r.error){toast(r.error.message);return;}
 setAvatar(state.me.id,sb.storage.from("avatars").getPublicUrl(path).data.publicUrl);}
async function changeMyPassword(){var p=$("myPw").value;if(p.length<6){toast(t("newpw"));return;}var r=await sb.auth.updateUser({password:p});toast(r.error?r.error.message:t("pwdone"));if(!r.error)$("myPw").value="";}
// notifications
var known=null;
function store(k,v){if(v)localStorage.setItem(k+state.me.id,JSON.stringify(v));return JSON.parse(localStorage.getItem(k+state.me.id)||"[]");}
function notes(){var gone=store("eqGone");return state.news.map(n=>({k:"n"+n.id,x:"📢 "+n.body})).concat(state.messages.filter(m=>m.sender_name!==state.me.name).map(m=>({k:"m"+m.id,x:m.sender_name+": "+m.body}))).filter(n=>!gone.includes(n.k));}
function renderNotes(){var list=notes(),seen=store("eqSeen");$("badge").textContent=list.filter(n=>!seen.includes(n.k)).length||"";
 $("noteList").innerHTML=list.map(n=>"<div class='note'><span>"+esc(n.x)+"</span>"+btn("dismiss(['"+n.k+"'])","✕")+"</div>").join("")||"<small>አዲስ መልዕክት የለም</small>";
 if(known)list.filter(n=>!known.has(n.k)).forEach(n=>{toast(n.x);try{if(Notification.permission==="granted")new Notification("እቁብ",{body:n.x});}catch(e){}});
 known=new Set(list.map(n=>n.k));}
function dismiss(keys){store("eqGone",store("eqGone").concat(keys));renderNotes();}
function openNotes(){$("notes").classList.toggle("hide");store("eqSeen",notes().map(n=>n.k));renderNotes();if(window.Notification&&Notification.permission==="default")Notification.requestPermission();}
function clearSeen(){var s=store("eqSeen");dismiss(notes().map(n=>n.k).filter(k=>s.includes(k)));}
var baseRender=render,loaded=false,baseLoad=loadAll;
render=function(){baseRender();if(!state.me||state.animating)return;document.body.classList.toggle("sub",state.me.admin&&!owner());$("myPhoto").innerHTML=avatar(me());if(loaded)renderNotes();};
loadAll=async function(){await baseLoad();if(!loaded){loaded=true;render();}};
var baseListen=listenToChanges;
listenToChanges=function(){baseListen();sb.channel("undo").on("postgres_changes",{event:"DELETE",schema:"public",table:"draws"},()=>loadAll()).subscribe();};
document.querySelectorAll("input[type=password]").forEach(i=>{var b=document.createElement("button");b.type="button";b.className="g";b.textContent="👁 አሳይ";b.onclick=()=>i.type=i.type==="password"?"text":"password";i.after(b);});
