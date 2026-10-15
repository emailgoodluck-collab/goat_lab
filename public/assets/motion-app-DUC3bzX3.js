import{getApps as ze,initializeApp as Wt}from"https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";import{getAuth as Yt,getRedirectResult as Kt,onAuthStateChanged as zt,createUserWithEmailAndPassword as Xt,signInWithEmailAndPassword as Qt,sendPasswordResetEmail as Jt,signOut as Vt}from"https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";async function Zt(e,t,r){try{await t(e)}catch(a){r(a)}}function ea(e,t){return e?e.currentUser:t}const ta=String(window.__FANTASY_API_BASE__||"/api").replace(/\/+$/,"");let j=null,ge=null,Me=!1,nt=null,ot=!1;const Le=new Set;let Fe;const Te=new Promise(e=>{Fe=e});async function aa(){if(Me)return Te;Me=!0;try{let e=window.__FIREBASE_WEB_CONFIG__||null;if(!e&&window.__FANTASY_API_BASE__){const r=await fetch(`${ta}/runtime-config`);r.ok&&(e=(await r.json()).firebaseConfig||null)}if(!e||!Object.values(e).every(Boolean))throw new Error("Firebase authentication is not configured.");const t=ze().length?ze()[0]:Wt(e);return j=Yt(t),await Zt(j,Kt,r=>{nt=r,console.error("Firebase redirect sign-in did not complete:",r)}),zt(j,r=>{ge=r,ot=!0,Fe(r),Le.forEach(a=>a(r))}),Te}catch(e){throw Fe(null),e}}function ra(e){return Le.add(e),ot&&e(ge),()=>Le.delete(e)}function sa(){return nt}async function R(){return Me?ea(j,await Te):null}async function na(){const e=await R();return e?e.getIdToken():null}async function oa(e,t,r=!1){if(!j)throw new Error("Firebase authentication is not initialized.");const a=e.trim();if(!a||!t)throw new Error("Enter your email and password.");if(r&&t.length<6)throw new Error("Use a password with at least 6 characters.");const i=await(r?Xt(j,a,t):Qt(j,a,t));return ge=i.user,i}async function ia(e){if(!j)throw new Error("Firebase authentication is not initialized.");const t=e.trim();if(!t)throw new Error("Enter your email address first.");await Jt(j,t)}async function la(){if(!j)throw new Error("Firebase authentication is not initialized.");await Vt(j),ge=null}const Xe={"3-4-3":{GK:1,DEF:3,MID:4,FW:3},"3-5-2":{GK:1,DEF:3,MID:5,FW:2},"4-3-3":{GK:1,DEF:4,MID:3,FW:3},"4-4-2":{GK:1,DEF:4,MID:4,FW:2},"4-5-1":{GK:1,DEF:4,MID:5,FW:1},"5-2-3":{GK:1,DEF:5,MID:2,FW:3},"5-3-2":{GK:1,DEF:5,MID:3,FW:2},"5-4-1":{GK:1,DEF:5,MID:4,FW:1}},z={GK:2,DEF:5,MID:5,FW:3},we=200;function it(e){return Xe[e]||Xe["3-4-3"]}function ca(e,t,r=[],a=Math.random){if(!Array.isArray(e)||!Array.isArray(t))return null;const i=new Set,f=new Set(r),l={GK:0,DEF:0,MID:0,FW:0},c=new Map;let u=0;for(const g of e){if(!g?.id||!g.team||i.has(g.id)||!(g.position in z)||!Number.isFinite(Number(g.price))||Number(g.price)<0)return null;i.add(g.id),l[g.position]+=1,c.set(g.team,(c.get(g.team)||0)+1),u+=Number(g.price)}if(e.length>15||u>we||Object.keys(z).some(g=>l[g]>z[g])||[...c.values()].some(g=>g>3))return null;const m=Object.keys(z).flatMap(g=>Array.from({length:z[g]-l[g]},()=>g)),v=t.filter(g=>g?.id&&g.team&&!i.has(g.id)&&(!g.draftedBy||f.has(g.id))&&g.position in z&&Number.isFinite(Number(g.price))&&Number(g.price)>=0),I=new Map(v.map(g=>[g.id,a()])),N=new Map;for(const g of Object.keys(z)){const E=v.filter(S=>S.position===g);if(E.length<z[g]-l[g])return null;N.set(g,E)}function C(g,E,S,$){let L=0,F=0;const D=[...N.get(g)].sort((G,V)=>Number(G.price)-Number(V.price));for(const G of D)if(!(S.has(G.id)||($.get(G.team)||0)>=3)&&(L+=Number(G.price),++F===E))return L;return 1/0}for(const g of N.values())g.sort((E,S)=>Number(E.price)+I.get(E.id)*.35-(Number(S.price)+I.get(S.id)*.35));m.sort((g,E)=>N.get(g).length-N.get(E).length);function q(g=null){const E=[],S=new Set(i);g&&!i.has(g)&&S.add(g);const $=new Map(c);function L(F,D){if(F===m.length)return!0;const G=new Map;for(let M=F;M<m.length;M+=1){const W=m[M];G.set(W,(G.get(W)||0)+1)}let V=0;for(const[M,W]of G)V+=C(M,W,S,$);if(D+V>we)return!1;const he=m[F];for(const M of N.get(he)){const W=Number(M.price);if(S.has(M.id)||($.get(M.team)||0)>=3||D+W>we)continue;if(S.add(M.id),$.set(M.team,($.get(M.team)||0)+1),E.push(M),L(F+1,D+W))return!0;E.pop(),S.delete(M.id);const ne=$.get(M.team)-1;ne?$.set(M.team,ne):$.delete(M.team)}return!1}return L(0,u)?[...e,...E]:null}for(const g of f){const E=q(g);if(E)return E}const H=q();return H&&f.size===H.length&&H.every(g=>f.has(g.id))?null:H}function lt(e,t,r=[]){const a=it(t),i=new Map(e.map(u=>[u.id,u])),f=[],l={GK:0,DEF:0,MID:0,FW:0},c=new Set;for(const u of Array.isArray(r)?r:[]){const m=i.get(u);!m||c.has(u)||l[m.position]>=(a[m.position]||0)||(f.push(u),c.add(u),l[m.position]+=1)}for(const u of e)c.has(u.id)||l[u.position]>=(a[u.position]||0)||(f.push(u.id),c.add(u.id),l[u.position]+=1);return f}function da(e,t,r,a){const i=e.find(c=>c.id===a);if(!i)return{startingIds:t,error:"Choose a player in your squad."};if(t.includes(a))return{startingIds:t.filter(c=>c!==a),error:null};const f=it(r);return t.map(c=>e.find(u=>u.id===c)).filter(c=>c?.position===i.position).length>=(f[i.position]||0)?{startingIds:t,error:`All ${f[i.position]||0} ${i.position} starting slots are filled for ${r}. Bench a starter first.`}:{startingIds:[...t,a],error:null}}const Se=[1e3,2e3,4e3,6e3,8e3,8e3],ua=new Set([502,503,504]);async function fa(e,{fetchImpl:t=globalThis.fetch,wait:r=a=>new Promise(i=>setTimeout(i,a))}={}){for(let a=0;;a++){try{const i=await t(e);if(!ua.has(i.status)||a===Se.length)return i}catch(i){if(!(i instanceof TypeError)||a===Se.length)throw i}await r(Se[a])}}const ma=["firestorm.selectedIds","firestorm.startingIds","firestorm.game"];function Qe(e,t=globalThis.localStorage){e.selectedIds=new Set,e.startingIds=[],e.game={formation:"3-4-3",captainId:null,freeTransfers:1,transferHits:0},e.gameweekPick=null,e.rosterLock=null,e.rosterLockSaving=!1,e.autoPicking=!1,e.autoPickUsed=!1,e.rosterActionError="",e.lineupSaving=!1,e.lineupSelectionError="",e.transferOutId=null;for(const r of ma)t.removeItem(r)}const Je={"3-4-3":{GK:1,DEF:3,MID:4,FW:3},"3-5-2":{GK:1,DEF:3,MID:5,FW:2},"4-3-3":{GK:1,DEF:4,MID:3,FW:3},"4-4-2":{GK:1,DEF:4,MID:4,FW:2},"4-5-1":{GK:1,DEF:4,MID:5,FW:1},"5-2-3":{GK:1,DEF:5,MID:2,FW:3},"5-3-2":{GK:1,DEF:5,MID:3,FW:2},"5-4-1":{GK:1,DEF:5,MID:4,FW:1}};function pa(e){return Je[e]||Je["3-4-3"]}function ga(e,t,r=[]){const a=pa(t),i=new Map(e.map(u=>[u.id,u])),f=[],l={GK:0,DEF:0,MID:0,FW:0},c=new Set;for(const u of Array.isArray(r)?r:[]){const m=i.get(u);!m||c.has(u)||l[m.position]>=(a[m.position]||0)||(f.push(u),c.add(u),l[m.position]+=1)}for(const u of e)c.has(u.id)||l[u.position]>=(a[u.position]||0)||(f.push(u.id),c.add(u.id),l[u.position]+=1);return f}const ha=new Set(["3-4-3","3-5-2","4-3-3","4-4-2","4-5-1","5-2-3","5-3-2","5-4-1"]),ya={formation:"3-4-3",captainId:null,freeTransfers:1,transferHits:0};function ct(e={}){return{formation:ha.has(e.formation)?e.formation:"3-4-3",captainId:e.captainId?String(e.captainId):null,freeTransfers:va(Number(e.freeTransfers??1),0,5),transferHits:Math.max(0,Number(e.transferHits??0))}}function dt(e=new Date){const t=e.getMonth()>=7?e.getFullYear():e.getFullYear()-1;return`${t}/${String(t+1).slice(-2)}`}function ba(e,t,r){if(!e||!Array.isArray(e.playerIds))return null;const a=new Set(t.map(I=>I.id)),i=[...new Set(e.playerIds.map(String).filter(I=>a.has(I)))],f=new Set(i),l=t.filter(I=>f.has(I.id)),c=ct(e.game&&typeof e.game=="object"?e.game:ya),u=e.rosterLock?.confirmedAt&&i.length===15?{seasonKey:String(e.rosterLock.seasonKey||dt()),confirmedAt:String(e.rosterLock.confirmedAt),playerIds:i,localOnly:!0}:null,m=e.gameweekPick&&typeof e.gameweekPick=="object"?e.gameweekPick:null,v=ga(l,c.formation,m?.startingPlayerIds||e.startingPlayerIds);return v.includes(c.captainId)||(c.captainId=null),{players:t.map(I=>f.has(I.id)?{...I,draftedBy:r,status:"drafted"}:I),selectedIds:f,startingIds:v,game:c,rosterLock:u,gameweekPick:m,autoPickUsed:!!e.autoPickUsed}}function va(e,t,r){return Math.min(r,Math.max(t,e))}const ut=String(window.__FANTASY_API_BASE__||"/api").replace(/\/+$/,""),Ve={GK:1,DEF:2,MID:3,FW:4},wa={GK:2,DEF:5,MID:5,FW:3},_={guestId:"firestorm.guestId",selectedIds:"firestorm.selectedIds",startingIds:"firestorm.startingIds",chat:"firestorm.chat",arcade:"firestorm.arcade",account:"firestorm.account",wallet:"firestorm.wallet",game:"firestorm.game",activePlayer:"firestorm.activePlayer",forumRoom:"firestorm.forumRoom",filter:"firestorm.filter",query:"firestorm.query",guestSquad:"firestorm.guestSquad.v1"},Ze={score:0,streak:0,round:1,answers:{}},K={displayName:"New manager",bio:"",payoutAddress:"",payoutNetwork:"",trustScore:28,xp:0,level:1,accountLock:"account-bound",createdAt:new Date().toISOString(),lastActiveAt:new Date().toISOString()},ft={availableYieldUnits:0,pendingYieldUnits:0,claimedYieldUnits:0,skipMode:!0},Sa={formation:"3-4-3",captainId:null,freeTransfers:1,transferHits:0},_e=200,$e=[{id:"ovr",prompt:"Which trait moves OVR fastest in Firestorm?",choices:[{id:"form",label:"Recent form",correct:!0,points:12},{id:"budget",label:"Budget only",correct:!1,points:0},{id:"badge",label:"Club badge",correct:!1,points:0}]},{id:"radar",prompt:"Which node expands the growth radar most directly?",choices:[{id:"progression",label:"Progression",correct:!0,points:12},{id:"chat",label:"Forum chatter",correct:!1,points:0},{id:"noise",label:"Random noise",correct:!1,points:0}]},{id:"draft",prompt:"What happens when the squad is full?",choices:[{id:"lock",label:"The board locks at 11",correct:!0,points:12},{id:"reset",label:"Everything resets",correct:!1,points:0},{id:"ignore",label:"Nothing changes",correct:!1,points:0}]}];function _a(){const e={players:[],selectedIds:new Set,startingIds:[],activePlayerId:localStorage.getItem(_.activePlayer)||null,guestId:Da(),loading:!1,error:null,filter:localStorage.getItem(_.filter)||"all",query:localStorage.getItem(_.query)||"",chat:Ma(re(_.chat,[])),forumRoom:xe(localStorage.getItem(_.forumRoom)||"banter-ground"),forumError:"",forumLoading:!1,forumReplies:{},forumReplyLoadingIds:new Set,forumExpandedPostIds:new Set,communityLeaderboard:[],communityManagers:[],communityManagersError:"",leaderboardGameweekName:"",leaderboardError:"",archiveGameweeks:[],archiveSelectedGameweek:null,archiveScores:[],archiveError:"",archiveLoading:!1,challengeRequests:{incoming:[],outgoing:[]},challengeError:"",walletError:"",walletExists:!1,profileError:"",profileSaving:!1,profileSaved:!1,currentUserId:null,arcade:et(re(_.arcade,Ze)),account:Ce(re(_.account,K)),wallet:mt(re(_.wallet,ft)),game:ct(Sa),authenticated:!1,gameweekPick:null,rosterLock:null,rosterLockSaving:!1,autoPicking:!1,autoPickUsed:!1,rosterActionError:"",lineupSaving:!1,lineupSelectionError:"",transferOutId:null,communityUserId:null},t=new Set;let r=0;function a(){t.forEach(n=>n(e))}function i(n){return t.add(n),()=>t.delete(n)}async function f(){const n=++r,s=()=>n===r;e.loading=!0,e.error=null,a();try{const o=await R();if(!s()||(e.authenticated=!!o,e.currentUserId=o?.uid||null,o||Qe(e),a(),await Pa(e,s),!s())||(o&&await Aa(e,s),!s()))return;const h=await $a();if(!s()||(e.players=h,await ka(e,s),!s()))return;q(),Ht(),!e.activePlayerId&&e.players.length>0&&(e.activePlayerId=e.players[0].id),y(`Loaded ${e.players.length} SQL-backed player records for the ${o?"authenticated":"local"} board.`)}catch(o){if(!s())return;e.players=[],e.error=o instanceof Error?o.message:String(o),console.error("Fantasy SQL registry refresh failed:",o),y(`Fantasy registry unavailable: ${e.error}`)}finally{s()&&(e.loading=!1,a())}}function l(){Qe(e),e.authenticated=!1,a()}async function c(n=!0){if(!e.forumLoading){e.forumError="",e.forumLoading=!0,a();try{e.currentUserId=(await R())?.uid||null;const s=await A("/forum/posts?limit=100"),o=await s.json().catch(()=>({}));if(!s.ok)throw new Error(o.error||`forum_${s.status}`);e.chat=Array.isArray(o.posts)?o.posts:[]}catch(s){e.forumError=s instanceof Error?s.message:String(s)}if(n)try{const s=await A("/fantasy/managers"),o=await s.json().catch(()=>({}));if(!s.ok)throw new Error(o.error||`fantasy_managers_${s.status}`);e.communityManagers=Array.isArray(o.managers)?o.managers:[],e.communityManagersError=""}catch(s){e.communityManagersError=s instanceof Error?s.message:String(s)}e.forumLoading=!1,a()}}async function u(){e.leaderboardError="";try{const n=await A("/fantasy/leaderboard"),s=await n.json().catch(()=>({}));if(!n.ok)throw new Error(s.error||`leaderboard_${n.status}`);e.communityLeaderboard=Array.isArray(s.rankings)?s.rankings:[],e.leaderboardGameweekName=String(s.gameweekName||"")}catch(n){e.leaderboardError=n instanceof Error?n.message:String(n)}a()}async function m(n=null){e.archiveLoading=!0,e.archiveError="",a();try{const s=await A("/fantasy/history"),o=await s.json().catch(()=>({}));if(!s.ok)throw new Error(o.error||`fantasy_history_${s.status}`);e.archiveGameweeks=Array.isArray(o.gameweeks)?o.gameweeks:[];const h=Number(n),b=e.archiveGameweeks.find(w=>w.gameweek===h)||e.archiveGameweeks[0]||null;if(e.archiveSelectedGameweek=b?.gameweek??null,b){const w=await A(`/fantasy/history/${b.gameweek}/scores`),k=await w.json().catch(()=>({}));if(!w.ok)throw new Error(k.error||`fantasy_history_${w.status}`);e.archiveScores=Array.isArray(k.scores)?k.scores:[]}else e.archiveScores=[]}catch(s){e.archiveError=s instanceof Error?s.message:String(s)}finally{e.archiveLoading=!1,a()}}async function v(n){const s=e.archiveGameweeks.find(o=>o.gameweek===Number(n));if(!(!s||e.archiveLoading)){e.archiveSelectedGameweek=s.gameweek,e.archiveScores=[],e.archiveError="",e.archiveLoading=!0,a();try{const o=await A(`/fantasy/history/${s.gameweek}/scores`),h=await o.json().catch(()=>({}));if(!o.ok)throw new Error(h.error||`fantasy_history_${o.status}`);e.archiveScores=Array.isArray(h.scores)?h.scores:[]}catch(o){e.archiveError=o instanceof Error?o.message:String(o)}finally{e.archiveLoading=!1,a()}}}async function I(n){if(e.forumExpandedPostIds.has(n)){e.forumExpandedPostIds.delete(n),a();return}e.forumExpandedPostIds.add(n),e.forumReplyLoadingIds.add(n),a();try{const s=await A(`/forum/posts/${encodeURIComponent(n)}/replies`),o=await s.json().catch(()=>({}));if(!s.ok)throw new Error(o.error||`forum_replies_${s.status}`);e.forumReplies[n]=Array.isArray(o.replies)?o.replies:[]}catch(s){e.forumError=s instanceof Error?s.message:String(s)}finally{e.forumReplyLoadingIds.delete(n),a()}}function N(){return e.players.find(n=>n.id===e.activePlayerId)||C()[0]||e.players[0]||null}function C(){return Array.from(e.selectedIds).map(n=>e.players.find(s=>s.id===n)).filter(Boolean)}function q(n=e.startingIds){e.startingIds=lt(C(),e.game.formation,n),be()}function H(){return e.players.filter(n=>{const s=e.filter==="all"?!0:n.position===e.filter,o=`${n.name} ${n.team} ${n.position}`.toLowerCase(),h=e.query?o.includes(e.query):!0;return s&&h})}function g(){const s=C().reduce((o,h)=>o+Number(h.price??0),0);return _e-s}function E(){return Number(e.wallet.availableYieldUnits??0)}function S(){return Number(e.wallet.pendingYieldUnits??0)}function $(){return Number(e.wallet.claimedYieldUnits??0)}function L(){const n=C();return n.length?n.reduce((s,o)=>s+o.stats.ovr,0)/n.length:null}function F(){return B(Math.round(e.account.xp%100+Math.min(25,e.account.trustScore/4)),8,100)}function D(){const n=Math.ceil(F()/10);return["Novice","Scout","Contender","Challenger","Vanguard","Strategist","Elite","Legend","Mythic","Apex"][n-1]}async function G(n){if(e.autoPicking||e.rosterLockSaving)return;const s=e.players.find(w=>w.id===n);if(!s)return;const o=e.selectedIds.has(n);if(!!s.draftedBy&&s.draftedBy!==e.guestId&&!o){y(`${s.name} is already locked by another manager.`),a();return}if(!o&&e.selectedIds.size>=15){y("Squad is full. Choose Transfer out on a selected player before adding a replacement."),a();return}if(!o&&e.transferOutId){M(n);return}if(e.rosterLock){y("Your season squad is locked. Use Transfer out to make an allowed change."),a();return}s.draftedBy,s.draftedAt,s.status;const b=await R();if(b)try{const k=await A(`/fantasy/${o?"undraft":"draft"}`,{method:"POST",body:JSON.stringify({playerId:n})});if(!k.ok){const Y=await k.json().catch(()=>({}));y(`Draft action failed: ${Y.error||`server_${k.status}`}.`),a();return}}catch(w){y(`Draft action failed: ${w instanceof Error?w.message:String(w)}.`),a();return}o?(e.selectedIds.delete(n),e.startingIds=e.startingIds.filter(w=>w!==n),e.game.captainId===n&&(e.game.captainId=null),s.draftedBy=null,s.draftedAt=null,s.status="available"):(e.selectedIds.add(n),s.draftedBy=b?b.uid:e.guestId,s.draftedAt=new Date().toISOString(),s.status="drafted"),e.activePlayerId=n,localStorage.setItem(_.activePlayer,n),le(),q(),Q(),ie(2,.65),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),U(),y(`${s.name} ${o?"released":"drafted"} ${b?"to your saved SQL squad":"into this browser-only squad"}.`),a()}function V(n){if(!e.rosterLock){y("Lock your season squad before making transfers."),a();return}if(!e.selectedIds.has(n)){y("Select a player already in your squad to transfer out."),a();return}e.filter="all",e.query="",localStorage.setItem(_.filter,e.filter),localStorage.setItem(_.query,e.query),e.transferOutId=n,e.activePlayerId=n,y("Transfer out selected. Search all available players or filter by position to choose a replacement."),a()}function he(){e.transferOutId=null,y("Transfer mode cancelled."),a()}async function M(n){if(e.autoPicking||e.rosterLockSaving)return;const s=e.players.find(P=>P.id===e.transferOutId),o=e.players.find(P=>P.id===n);if(!s||!o||s.id===o.id){y("Choose a different available player to complete the transfer."),a();return}if(e.selectedIds.has(o.id)){y("That player is already in your squad. Choose an available replacement."),a();return}if(!!o.draftedBy&&o.draftedBy!==e.guestId){y(`${o.name} is already locked by another manager.`),a();return}const b=g()+Number(s.price??0);if(Number(o.price??0)>b){y(`Transfer blocked: ${o.name} costs £${Number(o.price??0).toFixed(1)}m but only £${b.toFixed(1)}m is available.`),a();return}const w=C().filter(P=>P.id!==s.id),k=wa[o.position];if(!k||w.filter(P=>P.position===o.position).length>=k){y(`Transfer blocked: your squad already has the maximum number of ${o.position} players.`),a();return}if(w.filter(P=>P.team===o.team).length>=3){y(`Transfer blocked: your squad can have no more than 3 players from ${o.team}.`),a();return}const Y=await R();if(Y)try{const P=await A("/fantasy/transfer",{method:"POST",body:JSON.stringify({outgoingPlayerId:s.id,incomingPlayerId:o.id})});if(!P.ok){const ve=await P.json().catch(()=>({}));y(`Transfer failed: ${ve.error||`server_${P.status}`}.`),a();return}}catch(P){y(`Transfer failed: ${P instanceof Error?P.message:String(P)}.`),a();return}e.selectedIds.delete(s.id),e.selectedIds.add(o.id),e.startingIds=e.startingIds.filter(P=>P!==s.id),s.draftedBy=null,s.draftedAt=null,s.status="available",o.draftedBy=Y?Y.uid:e.guestId,o.draftedAt=new Date().toISOString(),o.status="drafted",e.game.captainId===s.id&&(e.game.captainId=o.id),e.game.freeTransfers>0?e.game.freeTransfers-=1:e.game.transferHits+=1,e.rosterLock&&(e.rosterLock.playerIds=Array.from(e.selectedIds)),e.transferOutId=null,e.activePlayerId=o.id,le(),q(),Q(),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),U(),y(`${s.name} transferred out for ${o.name}${Y?" in your saved SQL squad":" in this browser-only squad"}.`),a()}async function W(){if(e.rosterLock){y("Your season squad is locked. Transfers remain available; the full squad cannot be cleared."),a();return}const n=C();if(!n.length){y("No locked players on the board to clear."),a();return}const s=await R();if(s){if(!window.confirm(`Clear all ${n.length} players from your saved squad? This cannot be undone.`))return;try{const o=await A("/fantasy/squad/clear",{method:"POST"});if(!o.ok){const h=await o.json().catch(()=>({}));y(`Squad clear failed: ${h.error||`server_${o.status}`}.`),a();return}}catch(o){y(`Squad clear failed: ${o instanceof Error?o.message:String(o)}.`),a();return}}e.selectedIds=new Set,e.startingIds=[],e.game.captainId=null,e.game.freeTransfers=1,e.game.transferHits=0,e.transferOutId=null,le(),be(),Q(),ie(1,.3),e.gameweekPick=null,U(),y(s?"Saved squad cleared from SQL.":"Browser-only squad cleared."),a()}async function ne(){if(e.rosterLock){y("Your season squad is already locked. Use transfers to change players."),a();return}const n=C();if(n.length===15&&!window.confirm("Replace your current 15-player squad with a different auto-picked squad?"))return;const s=ca(n.length===15?[]:n,e.players,Array.from(e.selectedIds));if(!s){e.rosterActionError="A different complete squad could not be built from the available players. Keep your current picks or try again.",y(e.rosterActionError),a();return}e.autoPicking=!0,e.rosterActionError="",a();try{const o=await R(),h=s.map(w=>w.id);if(o){const w=await A("/fantasy/squad/replace",{method:"POST",body:JSON.stringify({playerIds:h})}),k=await w.json().catch(()=>({}));if(!w.ok)throw new Error(k.error||`server_${w.status}`)}const b=new Set(h);e.players.forEach(w=>{e.selectedIds.has(w.id)&&!b.has(w.id)&&(w.draftedBy=null,w.draftedAt=null,w.status="available"),b.has(w.id)&&(w.draftedBy=o?o.uid:e.guestId,w.draftedAt=new Date().toISOString(),w.status="drafted")}),e.selectedIds=b,e.game.captainId=null,e.transferOutId=null,e.gameweekPick=null,e.activePlayerId=s[0]?.id||e.activePlayerId,e.autoPickUsed=!0,le(),q(),Q(),U(),y(`Auto-picked a complete 15-player squad${o?" and saved it to your account":" for this browser"}. You can generate a different one before locking.`)}catch(o){e.rosterActionError=tt(o),y(`Auto-pick failed: ${e.rosterActionError}.`)}finally{e.autoPicking=!1,a()}}function He(){const n=C();if(n.length!==15)return!1;const s={GK:0,DEF:0,MID:0,FW:0},o=new Map;let h=0;for(const b of n)s[b.position]=(s[b.position]||0)+1,o.set(b.team,(o.get(b.team)||0)+1),h+=Number(b.price);return s.GK===2&&s.DEF===5&&s.MID===5&&s.FW===3&&[...o.values()].every(b=>b<=3)&&h<=_e}async function vt(){if(e.rosterLock||!He()){y(e.rosterLock?"Your season squad has already been locked.":"Complete a valid 15-player squad before locking registration."),a();return}const n=await R();if(window.confirm("Lock these 15 players for the season? You can still make transfers, but you cannot clear or rebuild the squad.")){e.rosterLockSaving=!0,e.rosterActionError="",a();try{if(!n){e.rosterLock={seasonKey:dt(),confirmedAt:new Date().toISOString(),playerIds:Array.from(e.selectedIds),localOnly:!0},U(),y("Your season squad is locked in this browser. Sign in to sync it to your account.");return}const s=await A("/fantasy/squad/lock",{method:"POST"}),o=await s.json().catch(()=>({}));if(!s.ok)throw new Error(o.error||`server_${s.status}`);if(!o.rosterLock?.confirmedAt||!Array.isArray(o.rosterLock.playerIds))throw new Error("The server did not return the saved season registration.");e.rosterLock=o.rosterLock,U(),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),y("Your 15-player season squad is locked. Transfers remain available; formation and weekly picks are managed separately.")}catch(s){e.rosterActionError=tt(s),y(`Season squad was not locked: ${e.rosterActionError}.`)}finally{e.rosterLockSaving=!1,a()}}}async function wt(){const n=await R();if(!e.rosterLock){y("Lock your 15-player season squad before confirming a weekly lineup."),a();return}const s=Array.from(e.selectedIds),o=oe().map(h=>h.id);if(s.length!==15||o.length!==11){y("A complete 15-player squad and valid starting XI are required before confirmation."),a();return}if(!e.game.captainId||!o.includes(e.game.captainId)){y("Choose a captain from your starting XI before confirmation."),a();return}e.lineupSaving=!0,a();try{let h={};if(n){const b=await A("/fantasy/squad/confirm",{method:"POST",body:JSON.stringify({playerIds:s,startingPlayerIds:o,formation:e.game.formation,captainId:e.game.captainId})});if(h=await b.json().catch(()=>({})),!b.ok){y(`Lineup confirmation failed: ${h.error||`server_${b.status}`}.`);return}}e.gameweekPick={gameweekKey:h.gameweekKey||"current",playerIds:s,startingPlayerIds:o,formation:e.game.formation,captainId:e.game.captainId,status:"confirmed",confirmedAt:h.confirmedAt||new Date().toISOString()},U(),y(n?"Starting XI confirmed and saved to your account.":"Starting XI confirmed in this browser. Sign in to sync it to your account.")}catch(h){y(`Lineup confirmation failed: ${h instanceof Error?h.message:String(h)}.`)}finally{e.lineupSaving=!1,a()}}function St(){const n=e.gameweekPick;if(!n||n.status!=="confirmed")return null;const s=(b,w)=>{const k=[...b].sort(),Y=[...w].sort();return k.length===Y.length&&k.every((P,ve)=>P===Y[ve])},o=Array.from(e.selectedIds),h=oe().map(b=>b.id);return n.formation===e.game.formation&&n.captainId===e.game.captainId&&s(n.playerIds,o)&&s(n.startingPlayerIds,h)?n.confirmedAt:null}function _t(n){e.filter=n,localStorage.setItem(_.filter,n),a()}function $t(n){e.query=n,localStorage.setItem(_.query,n),a()}function kt(n){e.activePlayerId=n,localStorage.setItem(_.activePlayer,n),a()}function It(n){e.forumRoom=xe(),localStorage.setItem(_.forumRoom,e.forumRoom),a()}function Et(n){if(["3-4-3","3-5-2","4-3-3","4-4-2","4-5-1","5-2-3","5-3-2","5-4-1"].includes(n)){if(!e.rosterLock){y("Lock your season squad first. Formation is managed with your weekly starting XI."),a();return}e.game.formation=n,q(),e.startingIds.includes(e.game.captainId)||(e.game.captainId=null),Q(),y(`Formation set to ${n}. Confirm your XI to save the change.`),a()}}function At(n){if(!e.rosterLock){y("Lock your season squad before setting a weekly captain."),a();return}if(!e.startingIds.includes(n)){y("Choose your captain from the starting XI."),a();return}e.game.captainId=n,Q();const s=e.players.find(o=>o.id===n);y(`${s?.name||"Selected player"} is now captain. Confirm your XI to save the change.`),a()}function oe(){const n=C();return e.startingIds.map(s=>n.find(o=>o.id===s)).filter(Boolean)}function Pt(){const n=oe();return!!e.rosterLock&&e.selectedIds.size===15&&n.length===11&&n.some(s=>s.id===e.game.captainId)}function Mt(n){if(!e.rosterLock)return e.lineupSelectionError="Lock your 15-player season squad before choosing a weekly starting XI.",a(),!1;const s=da(C(),e.startingIds,e.game.formation,n);return s.error?(e.lineupSelectionError=s.error,y(s.error),a(),!1):(e.lineupSelectionError="",e.startingIds=s.startingIds,be(),e.startingIds.includes(e.game.captainId)||(e.game.captainId=null),Q(),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),U(),a(),!0)}function Lt(n=100){return e.communityLeaderboard.slice(0,n).map(s=>({id:String(s.userId),name:String(s.name||"Manager"),points:Number(s.weeklyPoints),stars:0,weeklyPoints:Number(s.weeklyPoints),managerRank:Number(s.managerRank),active:!0}))}function Ft(n){e.communityUserId=n,a()}async function Tt(n){const s=String(n||"").trim();if(!s)return!1;e.forumError="";try{const o=await A("/forum/posts",{method:"POST",body:JSON.stringify({room:e.forumRoom,text:s})}),h=await o.json().catch(()=>({}));if(!o.ok)throw new Error(h.error||`forum_post_${o.status}`);if(!h.post?.id)throw new Error("forum_post_response_invalid");e.chat=[...e.chat.filter(b=>b.id!==h.post.id),h.post]}catch(o){return e.forumError=o instanceof Error?o.message:String(o),a(),!1}return a(),!0}async function Ct(n,s,o){const h=String(s||"").trim();if(!h)return!1;e.forumError="";try{const b=await A(`/forum/posts/${encodeURIComponent(n)}/replies`,{method:"POST",body:JSON.stringify({text:h,...o?{replyToId:o}:{}})}),w=await b.json().catch(()=>({}));if(!b.ok)throw new Error(w.error||`forum_reply_${b.status}`);if(!w.reply?.id)throw new Error("forum_reply_response_invalid");e.forumReplies[n]=[...e.forumReplies[n]||[],w.reply],e.chat=e.chat.map(k=>k.id===n?{...k,replyCount:(Number(k.replyCount)||0)+1}:k),e.forumExpandedPostIds.add(n)}catch(b){return e.forumError=b instanceof Error?b.message:String(b),a(),!1}return a(),!0}async function ye(){e.challengeError="";try{const n=await A("/fantasy/challenges"),s=await n.json().catch(()=>({}));if(!n.ok)throw new Error(s.error||`challenges_${n.status}`);e.challengeRequests={incoming:Array.isArray(s.incoming)?s.incoming:[],outgoing:Array.isArray(s.outgoing)?s.outgoing:[]}}catch(n){e.challengeError=n instanceof Error?n.message:String(n)}a()}async function xt(n,s){if(n){e.challengeError="";try{const o=await A("/fantasy/challenges",{method:"POST",body:JSON.stringify({opponentId:n,...s?{sourcePostId:s}:{}})}),h=await o.json().catch(()=>({}));if(!o.ok)throw new Error(h.error||`challenge_${o.status}`);e.communityUserId=n,await ye()}catch(o){e.challengeError=o instanceof Error?o.message:String(o),a()}}}async function Nt(n,s){e.challengeError="";try{const o=await A(`/fantasy/challenges/${encodeURIComponent(n)}/respond`,{method:"POST",body:JSON.stringify({decision:s})}),h=await o.json().catch(()=>({}));if(!o.ok)throw new Error(h.error||`challenge_response_${o.status}`);await ye()}catch(o){const h=o instanceof Error?o.message:String(o);e.challengeError={challenger_lineup_not_confirmed:"The challenger must confirm a valid starting lineup before this challenge can be accepted.",target_lineup_not_confirmed:"Confirm a valid starting lineup before accepting this challenge."}[h]||h,a()}}function qt(){e.chat=[],Ye(),y("Forum stream cleared."),a()}function Dt(n,s){const o=$e.find(k=>k.id===n);if(!o)return;const h=o.choices.find(k=>k.id===s);if(!h)return;const b=!!h.correct;e.arcade.answers[n]||(e.arcade.answers[n]={choiceId:s,correct:b,answeredAt:new Date().toISOString()},e.arcade.round=Math.min($e.length,Object.keys(e.arcade.answers).length+1),b?(e.arcade.score+=h.points,e.arcade.streak+=1,ie(4,1.2)):(e.arcade.streak=0,ie(1,.15)),Ke(),y(b?`Arcade round won: ${o.prompt}`:`Arcade miss: ${o.prompt}`),a())}function Bt(){e.arcade=et(Ze),Ke(),y("Arcade run reset."),a()}function y(n){e.chat.push({role:"system",room:e.forumRoom,text:n,time:new Date().toISOString()}),e.chat=e.chat.slice(-80),Ye()}async function Rt(){a()}function Ot(n,s){["displayName","bio"].includes(n)&&(e.account[n]=String(s||"").slice(0,n==="bio"?180:48),e.profileSaved=!1,ce())}async function Gt(n){const s={displayName:String(n.displayName||"").trim().slice(0,48),bio:String(n.bio||"").trim().slice(0,180),payoutAddress:String(n.payoutAddress||"").trim(),payoutNetwork:String(n.payoutNetwork||"")};e.account={...e.account,...s},e.profileError="",e.profileSaved=!1,e.profileSaving=!0,a();try{const o=await A("/fantasy/me/profile",{method:"PUT",body:JSON.stringify(s)}),h=await o.json().catch(()=>({}));if(!o.ok)throw new Error(h.error||`fantasy_profile_${o.status}`);return e.account=Ce(h.profile||s),e.profileSaved=!0,ce(),!0}catch(o){return e.profileError=o instanceof Error?o.message:String(o),!1}finally{e.profileSaving=!1,a()}}function Ut(n=10){return[...e.players].sort((s,o)=>{const h=o.stats.ovr-s.stats.ovr;return h!==0?h:o.stats.shotProgress-s.stats.shotProgress}).slice(0,n)}function jt(n){const s={arena:{title:"Goal Diggers Fantasy",eyebrow:"Fantasy selector",description:"Drafts, community, challenges, and profile in one fantasy board."},fantasy:{title:"Goal Diggers Fantasy",eyebrow:"Goal Diggers Fantasy",description:"Draft, community, head-to-head, leaderboard, and personal profile in one fantasy selector."},challenge:{title:"Head to Head",eyebrow:"Goal Diggers Fantasy",description:"Direct fantasy matchups, kept separate from the community shout stream."},draft:{title:"Draft Room",eyebrow:"Fantasy Command",description:"FIFA-style player cards, the live table, and growth radar in one focused draft flow."},lineup:{title:"Formation & Team Selection",eyebrow:"Matchday setup",description:"Set your shape, starting XI, and captain for the gameweek."},trust:{title:"Trust Center",eyebrow:"Account & Wallet",description:"Manage your account profile and preferences."},community:{title:"Forums",eyebrow:"The Forum",description:"Public match threads, manager posts, replies, and challenges."},leaderboard:{title:"Leaderboard",eyebrow:"The Table",description:"Real-time standings, user progression, and performance tiers."},history:{title:"FPL History",eyebrow:"Official Archive",description:"Browse official player points from completed gameweeks."},forum:{title:"Forum",eyebrow:"The Forum",description:"One room for every manager: the Banter Ground."},nexus:{title:"The Nexus",eyebrow:"Challenge & Fantasy",description:"FIFA-style draft cards, matchup simulation, and the growth radar."},profile:{title:"User Profile",eyebrow:"Private Profile",description:"Manage your personal profile and account settings."},arcade:{title:"The Arcade",eyebrow:"Gamified Box",description:"Quizzes, quick challenges, and your activity score."}};return s[n]||s.draft}function ie(n,s){e.account.xp+=n,e.account.trustScore=B(e.account.trustScore+s,0,100),We(),ce()}function Ht(){e.account.lastActiveAt=new Date().toISOString(),We(),ce()}function We(){e.account.level=Math.max(1,Math.floor(e.account.xp/100)+1)}function le(){localStorage.setItem(_.selectedIds,JSON.stringify(Array.from(e.selectedIds))),U()}function be(){localStorage.setItem(_.startingIds,JSON.stringify(e.startingIds)),U()}function Ye(){localStorage.setItem(_.chat,JSON.stringify(e.chat))}function Ke(){localStorage.setItem(_.arcade,JSON.stringify(e.arcade))}function ce(){const{payoutAddress:n,payoutNetwork:s,...o}=e.account;localStorage.setItem(_.account,JSON.stringify(o))}function Q(){localStorage.setItem(_.game,JSON.stringify(e.game)),U()}function U(){e.authenticated||localStorage.setItem(_.guestSquad,JSON.stringify({playerIds:Array.from(e.selectedIds),startingPlayerIds:e.startingIds,game:e.game,rosterLock:e.rosterLock,gameweekPick:e.gameweekPick,autoPickUsed:e.autoPickUsed}))}return{state:e,onChange:i,refresh:f,clearAccountSquad:l,getActivePlayer:N,getSelectedPlayers:C,getFilteredPlayers:H,getBudgetRemaining:g,getSquadBudget:()=>_e,getAvailableYieldUnits:E,getPendingYieldUnits:S,getClaimedYieldUnits:$,getAverageOvr:L,getProgressionPercent:F,getProgressionLabel:D,getStartingPlayers:oe,canConfirmLineup:Pt,canLockSeasonRoster:He,toggleStartingPlayer:Mt,getLineupConfirmation:St,getCommunityLeaderboard:Lt,refreshForum:c,refreshLeaderboard:u,refreshHistory:m,selectHistoryGameweek:v,loadForumReplies:I,replyToPost:Ct,refreshChallenges:ye,createChallenge:xt,respondToChallenge:Nt,togglePlayer:G,autoPickSquad:ne,lockSeasonRoster:vt,beginTransfer:V,cancelTransfer:he,completeTransfer:M,clearBoard:W,confirmLineup:wt,setFilter:_t,setQuery:$t,setActivePlayer:kt,setForumRoom:It,setFormation:Et,setCaptain:At,setCommunityUser:Ft,postChat:Tt,clearChat:qt,answerArcadeQuestion:Dt,resetArcade:Bt,sendArcadeRound:Rt,updateProfile:Ot,saveProfile:Gt,getTopPlayers:Ut,getRouteDescriptor:jt,ARCADE_QUESTIONS:$e,renderPlayerCard:Ta,renderRadarPanel:xa,renderPitchBoard:Ca,renderSquadTable:Na,renderStatBar:de,renderBadge:qa}}async function $a(){const e=await fa(`${ut}/fantasy/players`);if(!e.ok){const a=await e.json().catch(()=>({}));throw new Error(a.error||`player feed ${e.status}`)}const t=await e.json(),r=Array.isArray(t.players)?t.players:[];if(!r.length)throw new Error("empty SQL player registry");return r.map(Ia).sort((a,i)=>{const f=i.stats.ovr-a.stats.ovr;return f!==0?f:i.stats.selectedByPercent-a.stats.selectedByPercent||Ve[a.position]-Ve[i.position]})}async function A(e,t={}){const r=await na();return r?fetch(`${ut}${e}`,{...t,headers:{...t.headers||{},Authorization:"Bearer "+r,"Content-Type":"application/json"}}):new Response(JSON.stringify({success:!1,error:"auth_required"}),{status:401,headers:{"Content-Type":"application/json"}})}async function ka(e,t=()=>!0){const r=await R();if(!r){if(!t())return;const l=ba(re(_.guestSquad,null),e.players,e.guestId);l&&Object.assign(e,l);return}const a=await A("/fantasy/me/squad");if(!t())return;if(!a.ok)throw new Error(`squad ${a.status}`);const i=await a.json();if(!t())return;e.gameweekPick=i.gameweekPick||null,e.rosterLock=i.rosterLock||null,e.gameweekPick&&(e.game.formation=e.gameweekPick.formation,e.game.captainId=e.gameweekPick.captainId,saveGame());const f=Array.isArray(i.squad)?i.squad.map(l=>String(l.playerId||l.id)).filter(Boolean):[];e.selectedIds=new Set(f),e.startingIds=lt(getSelectedPlayers(),e.game.formation,e.gameweekPick?.startingPlayerIds||e.startingIds),e.selectedIds.forEach(l=>{const c=e.players.find(u=>u.id===l);c&&(c.draftedBy=r.uid,c.status="drafted")}),localStorage.setItem(_.selectedIds,JSON.stringify([...e.selectedIds])),localStorage.setItem(_.startingIds,JSON.stringify(e.startingIds))}function Ia(e){const t=String(e.id||e.player_id||"");if(!/^player_\d+$/.test(t))throw new Error("invalid SQL player registry record");return La({id:t,name:String(e.name||"Unnamed Player"),team:String(e.team||"UNK"),position:Ea(e.position),price:Number(e.price??0),form:Number(e.form??0),pointsPerGame:Number(e.pointsPerGame??e.points??0),totalPoints:Number(e.totalPoints??e.points??0),selectedByPercent:Number(e.selectedByPercent??0),chanceOfPlayingNext:e.chanceOfPlayingNext??88,status:String(e.status||"AVAILABLE"),draftedBy:e.draftedBy??null,draftedAt:e.draftedAt??null})}function Ea(e){const t=String(e||"MID").toUpperCase();return t==="FWD"?"FW":t==="GOALKEEPER"?"GK":t}function Ce(e){const t=Math.max(0,Number(e.xp??K.xp)),r=String(e.displayName||K.displayName);return{displayName:r==="Guest agent"?K.displayName:r,bio:String(e.bio||K.bio),payoutAddress:String(e.payoutAddress||""),payoutNetwork:String(e.payoutNetwork||""),trustScore:B(Number(e.trustScore??K.trustScore),0,100),xp:t,level:Math.max(1,Number(e.level??Math.floor(t/100)+1)),accountLock:String(e.accountLock||K.accountLock),createdAt:String(e.createdAt||K.createdAt),lastActiveAt:String(e.lastActiveAt||K.lastActiveAt)}}function mt(e){const t=e&&typeof e=="object"?e:{},r=a=>{const i=Number(a);return Number.isSafeInteger(i)&&i>0?i:0};return{...t,availableYieldUnits:r(t.availableYieldUnits),pendingYieldUnits:r(t.pendingYieldUnits),claimedYieldUnits:r(t.claimedYieldUnits),skipMode:!!(t.skipMode??ft.skipMode)}}async function Aa(e,t=()=>!0){e.profileError="";try{const r=await A("/fantasy/me/profile"),a=await r.json().catch(()=>({}));if(!t())return;if(!r.ok)throw new Error(a.error||`fantasy_profile_${r.status}`);a.profile&&typeof a.profile=="object"&&(e.account=Ce({...e.account,...a.profile}))}catch(r){t()&&(e.profileError=r instanceof Error?r.message:String(r))}}async function Pa(e,t=()=>!0){if(await R()&&t()){e.walletError="";try{const a=await A("/fantasy/me/wallet"),i=await a.json().catch(()=>({}));if(!t())return;if(!a.ok)throw new Error(i.error||`wallet_${a.status}`);e.walletExists=i.exists===!0,i.wallet&&typeof i.wallet=="object"&&(e.wallet=mt({...e.wallet,...i.wallet}))}catch(a){t()&&(e.walletError=a instanceof Error?a.message:String(a))}}}function xe(){return"banter-ground"}function Ma(e){return Array.isArray(e)?e.filter(t=>["global","banter-ground"].includes(t?.room)).map(t=>({...t,room:t?.room==="global"?"banter-ground":xe(t?.room)})):[]}function La(e){const t=Fa(e);return{...e,id:String(e.id),position:String(e.position||"MID").toUpperCase(),team:String(e.team||"UNK"),stats:t}}function Fa(e){const t=String(e.position||"MID").toUpperCase(),r=Number(e.form??0),a=Number(e.pointsPerGame??0),i=Number(e.totalPoints??0),f=Number(e.selectedByPercent??0),l=Number(e.price??0),c=e.chanceOfPlayingNext==null?88:Number(e.chanceOfPlayingNext),u={GK:-2,DEF:5,MID:9,FW:11}[t]||0,m=B(Math.round(34+a*8.2+r*5.2+i/40+f/5+l*2.2+u),45,99),v=B(Math.round(m*.43+(t==="FW"?18:t==="MID"?14:6)),20,99),I=B(Math.round(m*.46+r*4+(t==="MID"?12:5)),20,99),N=B(Math.round(m*.39+a*11.5+(t==="FW"?18:t==="MID"?10:0)),20,99),C=B(Math.round(c*.6+i/18+(t==="DEF"?12:0)),20,99),q=B(Math.round(m*.5+(t==="DEF"?16:t==="MID"?10:5)),20,99),H=B(Math.round((m+r*9+a*7)/3),30,99),g=B(Math.round((N+a*8+r*3)/2),20,99),E=B(Math.round((H+g)/2),20,99),S=m>=92?"Tier V":m>=86?"Tier IV":m>=78?"Tier III":m>=68?"Tier II":"Tier I",$=m>=92?"mythic":m>=86?"elite":m>=78?"rare":"core";return{ovr:m,pace:v,agility:I,shooting:N,durability:C,tactical:q,progression:H,accuracy:g,shotProgress:E,selectedByPercent:f,tier:S,rarity:$}}function et(e){return{score:Number(e.score??0),streak:Number(e.streak??0),round:Number(e.round??1),answers:typeof e.answers=="object"&&e.answers?e.answers:{}}}function Ta(e,t={}){const{active:r=!1,selected:a=!1,locked:i=!1,transferOut:f=!1,transferTarget:l=!1,canSelect:c=!0,canTransfer:u=!0}=t,m=e.stats;return`
        <article class="draft-card ${r?"is-active":""} ${a?"is-selected":""} ${i?"is-locked":""} ${f?"is-transfer-out":""}" data-action="focus-player" data-player-id="${T(e.id)}">
            <div class="draft-card__top">
                <div class="draft-card__avatar" aria-hidden="true">${T(e.name.split(/\s+/).map(v=>v[0]).slice(0,2).join(""))}</div>
                <div>
                    <div class="draft-card__meta">
                        <span>${T(e.team)}</span>
                        <span>${T(e.position)}</span>
                    </div>
                    <h3 class="draft-card__name">${T(e.name)}</h3>
                </div>
                <div class="draft-card__rating">
                    <strong>${m.ovr}</strong>
                    <span>OVR</span>
                </div>
            </div>
            <div class="draft-card__mid">
                <div class="draft-card__football-stats">
                    <span><strong>${Number(e.totalPoints??0)}</strong> pts</span>
                    <span><strong>${Number(e.goals??e.saves??0)}</strong> ${e.position==="GK"?"saves":"goals"}</span>
                    <span><strong>${Number(e.assists??e.cleanSheets??0)}</strong> ${e.position==="GK"?"CS":"assists"}</span>
                    <span><strong>${Number(e.minutes??0).toLocaleString()}</strong> min</span>
                </div>
                ${de("Pace / Agility",m.pace,m.agility)}
                ${de("Shooting / Finishing",m.shooting,m.shotProgress)}
                ${de("Durability / Stamina",m.durability,m.tactical)}
            </div>
            <div class="draft-card__footer">
                <span>Form ${Number(e.form??0).toFixed(1)}</span>
                <span>£${Number(e.price??0).toFixed(1)}m</span>
                ${f?'<button type="button" class="draft-card__action is-transfer" data-action="cancel-transfer">Cancel</button>':a&&u?`<button type="button" class="draft-card__action is-transfer" data-action="transfer-out" data-player-id="${T(e.id)}">Transfer out</button>`:a&&c?`<button type="button" class="draft-card__action" data-action="toggle-player" data-player-id="${T(e.id)}">Remove</button>`:a?'<span class="draft-card__action is-selected">In squad</span>':l?`<button type="button" class="draft-card__action is-transfer" data-action="transfer-in" data-player-id="${T(e.id)}">Transfer in</button>`:i?'<span class="draft-card__action is-selected">Locked</span>':c?`<button type="button" class="draft-card__action" data-action="toggle-player" data-player-id="${T(e.id)}">Select</button>`:'<span class="draft-card__action is-selected">Registration locked</span>'}
            </div>
            <div class="draft-card__badge ${m.rarity}"></div>
        </article>
    `}function de(e,t,r){return`
        <div class="draft-card__metric">
            <div class="draft-card__metric-head">
                <span>${T(e)}</span>
                <span>${t} / ${r}</span>
            </div>
            <div class="bar"><span style="width:${Math.min(100,Math.max(t,r))}%"></span></div>
        </div>
    `}function Ca(e){const t=e.getStartingPlayers(),[r,a,i]=e.state.game.formation.split("-").map(Number);return[{position:"GK",label:"Goalkeeper",count:1,hint:"Anchor"},{position:"DEF",label:"Defender",count:r,hint:"Back line"},{position:"MID",label:"Midfielder",count:a,hint:"Engine room"},{position:"FW",label:"Forward",count:i,hint:"Finishers"}].map(l=>{const c=t.filter(m=>m.position===l.position),u=[];for(let m=0;m<l.count;m+=1){const v=c[m];u.push(v?`
                    <article class="slot is-filled ${v.id===e.state.activePlayerId?"is-selected":""}" data-action="focus-player" data-player-id="${T(v.id)}">
                        <div class="slot__name">${T(v.name)}</div>
                        <div class="slot__meta">
                            <span>${T(v.team)}</span>
                            <span class="slot__badge">${v.stats.ovr}</span>
                        </div>
                    </article>
                `:`
                    <article class="slot">
                        <div class="slot__name">Open ${l.position} slot</div>
                        <div class="slot__meta">
                            <span>${T(l.hint)}</span>
                            <span class="slot__badge">${m+1}/${l.count}</span>
                        </div>
                    </article>
                `)}return`
            <div class="line-row">
                <div class="line-label">
                    <strong>${l.position}</strong>
                    <span>${l.label} · ${l.count} slots</span>
                </div>
                <div class="line-slots">${u.join("")}</div>
            </div>
        `}).join("")}function xa(e){const t=e?e.stats:{progression:50,accuracy:50,agility:50,durability:50,tactical:50},r=[t.progression,t.accuracy,t.agility,t.durability,t.tactical],a=420,i=210,f=210,l=138,c=4,u=-Math.PI/2,m=["Progression","Accuracy","Agility","Durability","Tactical"].map((S,$)=>u+Math.PI*2*$/5),v=[];for(let S=c;S>=1;S-=1){const $=l/c*S,L=m.map(F=>{const D=te(i,f,$,F);return`${D.x},${D.y}`}).join(" ");v.push(`<polygon class="grid-line" points="${L}"></polygon>`)}const I=m.map(S=>{const $=te(i,f,l,S);return`<line class="axis-line" x1="${i}" y1="${f}" x2="${$.x}" y2="${$.y}"></line>`}).join(""),N=["Progression","Accuracy","Agility","Durability","Tactical"].map((S,$)=>{const L=te(i,f,l+22,m[$]),F=L.x<i-10?"end":L.x>i+10?"start":"middle",D=L.y<f?-2:12;return`<text x="${L.x}" y="${L.y+D}" text-anchor="${F}">${S}</text>`}).join(""),C=r.map((S,$)=>{const L=S/100*l,F=te(i,f,L,m[$]);return`${F.x},${F.y}`}).join(" "),q=r.map((S,$)=>{const L=S/100*l,F=te(i,f,L,m[$]);return`<circle class="radar-point" cx="${F.x}" cy="${F.y}" r="4.5"></circle>`}).join(""),g=2*Math.PI*60,E=g-g*(t.durability/100);return{svg:`
            <svg viewBox="0 0 ${a} ${a}" role="img" aria-label="Growth radar">
                <defs>
                    <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#78e9dd"></stop>
                        <stop offset="100%" stop-color="#d8f85f"></stop>
                    </linearGradient>
                </defs>
                ${v.join("")}
                ${I}
                <polygon class="radar-polygon" points="${C}"></polygon>
                ${q}
                ${N}
            </svg>
        `,durabilityOffset:E,ringCircumference:g,stats:t}}function Na(e){const t=e.getSelectedPlayers();return t.length?`
        <div class="squad-table">
            ${t.map(r=>`
                <article class="squad-row" data-action="focus-player" data-player-id="${T(r.id)}">
                    <div>
                        <strong>${T(r.name)}</strong>
                        <span>${T(r.team)} · ${T(r.position)}</span>
                    </div>
                    <div class="squad-row__meta">
                        <span>OVR ${r.stats.ovr}</span>
                        <span>£${Number(r.price??0).toFixed(1)}m</span>
                    </div>
                </article>
            `).join("")}
        </div>
    `:'<div class="empty-state">No players selected. Build your squad in the Draft layer.</div>'}function qa(e,t="cyan"){return`<span class="pill pill--${t}">${T(e)}</span>`}function te(e,t,r,a){return{x:Number((e+Math.cos(a)*r).toFixed(1)),y:Number((t+Math.sin(a)*r).toFixed(1))}}function re(e,t){try{const r=localStorage.getItem(e);return r?JSON.parse(r):t}catch{return t}}function Da(){const e=localStorage.getItem(_.guestId);if(e)return e;const t=`guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;return localStorage.setItem(_.guestId,t),t}function tt(e){const t=e instanceof Error?e.message:String(e||"");return{invalid_squad_composition:"The squad needs 2 goalkeepers, 5 defenders, 5 midfielders, and 3 forwards.",invalid_squad:"The squad exceeds the £200m budget or contains invalid player data.",team_limit_reached:"Choose no more than 3 players from the same club.",player_unavailable:"One or more players are no longer available. Refresh the player list and try again.",player_not_found:"A selected player could not be found. Refresh the player list and try again.",season_roster_locked:"Your season squad is already locked. Use transfers to make changes."}[t]||t||"The request could not be completed."}function B(e,t,r){return Math.min(r,Math.max(t,e))}function T(e){const t=document.createElement("div");return t.textContent=String(e??""),t.innerHTML}const Ba={"auth/email-already-in-use":"An account already uses this email. Sign in instead, or use password reset.","auth/invalid-email":"Enter a valid email address.","auth/invalid-credential":"The email or password is incorrect.","auth/user-disabled":"This account is disabled. Contact support for help.","auth/weak-password":"Choose a stronger password with at least 6 characters.","auth/too-many-requests":"Too many attempts. Wait a little while, then try again.","auth/network-request-failed":"Could not reach the sign-in service. Check your connection and try again.","auth/popup-closed-by-user":"The Google sign-in window was closed before sign-in finished.","auth/unauthorized-domain":"This website is not authorized for sign-in. Add this site's domain to Firebase Authentication > Settings > Authorized domains, then retry.","auth/operation-not-allowed":"This sign-in method is not enabled. Contact support.","auth/account-exists-with-different-credential":"This email already has an account with another sign-in method. Sign in with that method first."};function ue(e){return e&&typeof e=="object"&&typeof e.code=="string"?Ba[e.code]||"Sign-in could not be completed. Try again or contact support.":e instanceof Error&&e.message?e.message:"Sign-in could not be completed. Try again or contact support."}function d(e){return String(e??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}const Ra=["all","GK","DEF","MID","FW"];function Oa(e){const t=e.getActivePlayer(),r=e.getFilteredPlayers(),a=e.renderRadarPanel(t),i=e.state.transferOutId,f=e.getBudgetRemaining(),l=e.getSelectedPlayers(),c=!!e.state.rosterLock,u=e.canLockSeasonRoster(),m=i?r.filter(v=>v.id!==i&&!e.state.selectedIds.has(v.id)&&!v.draftedBy):r;return`
        <section class="route-grid route-grid--nexus">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Draft layer</p>
                        <h2>${c?e.state.authenticated?"Season squad registered":"Local squad ready":"Build your season squad"}</h2>
                    </div>
                    <span class="panel-badge ${c?"panel-badge--alt":""}">${c?e.state.authenticated?"15 players locked":"15 players saved locally":e.state.authenticated?"Squad registration":"Local guest squad"}</span>
                </div>

                <div class="draft-controls">
                    <div class="draft-summary">
                        <span class="panel-caption">${c?`Season ${d(e.state.rosterLock.seasonKey)} · ${e.state.authenticated?"registration complete":"saved in this browser"}`:e.state.authenticated?"Season squad · 15 players":"Guest squad · saved in this browser"}</span>
                        <strong>${l.length}/15 players ${c?"registered":"selected"}</strong>
                        <span class="panel-caption">£${f.toFixed(1)}m of £${e.getSquadBudget().toFixed(1)}m remaining</span>
                    </div>
                    ${c?'<a class="action-btn" href="#lineup" data-route="lineup">Manage weekly formation & XI</a>':`<div class="roster-actions">
                            <button type="button" class="action-btn action-btn--ghost" data-action="auto-pick-squad" ${e.state.autoPicking||e.state.rosterLockSaving||e.state.loading||!e.state.players.length?"disabled":""}>${e.state.autoPicking?"Building squad...":e.state.autoPickUsed?"Generate a different squad":"Auto-pick 15 players"}</button>
                            <button type="button" class="action-btn" data-action="lock-season-roster" ${e.state.rosterLockSaving||e.state.autoPicking||!u?"disabled":""}>${e.state.rosterLockSaving?"Locking squad...":e.state.authenticated?"Confirm & lock season squad":"Lock local squad"}</button>
                        </div>`}
                </div>
                ${e.state.rosterActionError?`<p class="forum-error" role="alert">${d(e.state.rosterActionError)}</p>`:""}
                ${c?`<p class="panel-caption" role="status">Locked on ${d(new Date(e.state.rosterLock.confirmedAt).toLocaleDateString())}${e.state.authenticated?"":" in this browser"}. Transfers remain available here; formation and weekly picks are separate.</p>`:`<p class="panel-caption" role="status">${l.length<15?`Choose ${15-l.length} more player${l.length===14?"":"s"}, or use auto-pick.`:u?"Your 15-player squad is ready. Confirm to register it for the season.":"Check your position, club, and £200m limits before confirming."}</p>`}
                ${e.state.loading?'<p class="panel-caption" role="status">Loading the player list. The service may take a moment to wake.</p>':""}
                ${e.state.error?`<p class="panel-caption" role="alert">Draft data is unavailable: ${d(e.state.error)}. Saved squads are unchanged.</p>`:""}

                <div class="transfer-bar ${i?"is-active":""}">
                    <div>
                        <p class="eyebrow">Transfer market</p>
                            <strong>${i?"Choose a replacement player":"Manage your squad transfers"}</strong>
                            <span>${i?"The search and position filters show available replacements only.":`${e.state.game.freeTransfers} free transfer${e.state.game.freeTransfers===1?"":"s"} remaining · ${e.state.game.transferHits} transfer hit${e.state.game.transferHits===1?"":"s"}${e.state.authenticated?"":" · saved locally"}`}</span>
                    </div>
                    ${i?'<button type="button" class="action-btn action-btn--ghost" data-action="cancel-transfer">Cancel transfer</button>':""}
                </div>

                <div class="tool-row">
                    <input type="search" class="route-search" placeholder="${i?"Search available replacement players":"Search players, clubs, or traits"}" value="${d(e.state.query)}" data-action="search-players">
                    <div class="filter-row">
                        ${Ra.map(v=>`
                            <button type="button" class="filter-btn ${v===e.state.filter?"is-active":""}" data-action="set-filter" data-filter="${d(v)}">${d(v)}</button>
                        `).join("")}
                    </div>
                </div>

                <div class="nexus-layout">
                    <section class="nexus-column">
                        <div class="nexus-section-head">
                            <p class="eyebrow">Player cards</p>
                            <span class="panel-caption">${i?`${m.length} available replacements`:`${r.length} of ${e.state.players.length} EPL players`}</span>
                        </div>
                        <div class="card-grid">
                            ${i&&!m.length?'<p class="empty-state">No available replacement players match this search. Clear the search or choose another position.</p>':m.map(v=>e.renderPlayerCard(v,{active:v.id===t?.id,selected:e.state.selectedIds.has(v.id),locked:!!v.draftedBy&&v.draftedBy!==e.state.guestId,transferOut:v.id===i,transferTarget:!!i,canSelect:!c,canTransfer:c})).join("")}
                        </div>
                    </section>

                    <aside class="nexus-column nexus-column--aside">
                        <article class="route-panel route-panel--nested">
                            <div class="route-panel__head">
                                <div>
                                    <p class="eyebrow">Growth radar</p>
                                    <h2>Shot progression engine</h2>
                                </div>
                                <span class="panel-badge panel-badge--alt">${t?t.stats.tier:"Tier I"}</span>
                            </div>
                            <div class="radar-shell">
                                ${a.svg}
                                <div class="radar-ring">
                                    <svg viewBox="0 0 160 160" aria-hidden="true">
                                        <circle class="ring-base" cx="80" cy="80" r="60"></circle>
                                        <circle class="ring-fill" cx="80" cy="80" r="60" style="stroke-dasharray:${a.ringCircumference};stroke-dashoffset:${a.durabilityOffset}"></circle>
                                    </svg>
                                </div>
                            </div>
                            <div class="radar-stats">
                                ${Object.entries(a.stats).filter(([v])=>["ovr","pace","agility","shooting","durability","tactical"].includes(v)).map(([v,I])=>`
                                    <div class="radar-stat">
                                        <span>${d(v)}</span>
                                        <strong>${I}</strong>
                                    </div>
                                `).join("")}
                            </div>
                        </article>

                        <article class="route-panel route-panel--nested roster-state-card">
                            <p class="eyebrow">${c?"Season registration":"Your next step"}</p>
                            <h2>${c?"Squad is locked in":"Pick 15 for the season"}</h2>
                            <p class="panel-caption">${c?"Transfers are for replacing players. Formation, starters, and captain are selected separately for each gameweek.":"Auto-pick fills the required positions and respects the budget and club limits. Regenerate any time before locking."}</p>
                            ${c?'<a class="action-btn" href="#lineup" data-route="lineup">Go to Team Selection</a>':`<p class="panel-caption">${e.state.authenticated?"You can adjust your selections until you lock your season squad.":"Guest picks stay in this browser. Sign in above to use your separate account-backed squad."}</p>`}
                        </article>
                    </aside>
                </div>
            </article>
        </section>
    `}function Ga(e){const t=!e.state.authenticated;return`
        <section class="draft-stack" aria-labelledby="draftWorkspaceTitle">
            <header class="route-intro">
                <p class="eyebrow">${t?"Local guest draft":"Fantasy workspace"}</p>
                <h2 id="draftWorkspaceTitle">${t?e.state.rosterLock?"Your local season squad":"Build your season squad":e.state.rosterLock?"Your registered season squad":"Register your season squad"}</h2>
                <p>${t?"Draft, auto-pick, set your formation and lineup, and make transfers without signing in. This guest squad stays on this browser; signing in switches to your separate account-backed squad.":e.state.rosterLock?"Your 15 players are locked for the season. Make replacements through transfers; set formation, starters, and captain separately each gameweek.":"Choose or auto-pick 15 players, then confirm to lock your season squad. Formation and weekly starting XI are chosen separately."}</p>
            </header>
            ${Oa(e)}
        </section>
    `}const ke=[{id:"banter-ground",label:"Banter Ground",short:"Banter",hint:"Quick takes, matchday energy, and the big calls.",icon:"◉"}];let X="";function pt(e){const t=Number.isSafeInteger(e.managerRank)?`#${e.managerRank}`:"Pending",r=Number.isFinite(e.weeklyPoints)?`${e.weeklyPoints} GW pts`:"GW score pending";return`${t} · ${r}`}function gt(e,t){return t.getCommunityLeaderboard().find(r=>r.id===e.authorId)||e}function fe(e){return String(e||"Manager").trim().split(/\s+/).slice(0,2).map(t=>t.charAt(0)).join("").toUpperCase()||"M"}function Ua(e,t,r,a){e=gt(e,r);const i=e.authorName||"Manager";return`
        <article class="gdf-forum__reply ${!!(r.state.currentUserId&&e.authorId===r.state.currentUserId)?"gdf-forum__reply--self":"gdf-forum__reply--other"}"
            style="animation-delay:${Math.min(a,8)*25}ms">
            <span class="gdf-forum__avatar gdf-forum__avatar--small" aria-hidden="true">${d(fe(i))}</span>
            <div class="gdf-forum__reply-body">
                <div class="gdf-forum__post-meta">
                    <strong>${d(i)}</strong>
                    <span>${d(pt(e))}</span>
                    <time>${d(new Date(e.createdAt).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}))}</time>
                </div>
                <p>${d(e.text)}</p>
                <button type="button" class="gdf-forum__text-action" data-action="reply-to-author"
                    data-post-id="${d(t)}"
                    data-reply-id="${d(e.id||"")}"
                    data-author-name="${d(i)}">Reply to ${d(i)}</button>
            </div>
        </article>
    `}function ja(e){return`
        <form class="gdf-forum__reply-composer" data-action="forum-reply-form" data-post-id="${d(e)}">
            <label class="visually-hidden" for="forum-reply-${d(e)}">Write a reply</label>
            <textarea id="forum-reply-${d(e)}" name="message" data-forum-message
                maxlength="500" rows="2" placeholder="Add to the conversation…" required></textarea>
            <div class="gdf-forum__composer-footer">
                <span class="gdf-forum__counter" aria-live="polite"><span data-forum-counter>0</span>/500</span>
                <button type="submit" class="gdf-forum__button gdf-forum__button--reply">Reply <span aria-hidden="true">↗</span></button>
            </div>
        </form>
    `}function Ha(e,t,r){e=gt(e,t);const a=t.state.forumExpandedPostIds.has(e.id),i=t.state.forumReplyLoadingIds?.has(e.id),f=t.state.forumReplies[e.id]||[],l=t.state.currentUserId,c=!!(l&&e.authorId===l),u=e.authorName||"Manager",m=Number(e.replyCount)||0,v=`${u} ${e.text}`.toLowerCase();return`
        <article class="gdf-forum__post ${c?"gdf-forum__post--self":"gdf-forum__post--other"}"
            style="animation-delay:${Math.min(r,8)*35}ms"
            data-forum-post data-search="${d(v)}">
            <div class="gdf-forum__post-head">
                <span class="gdf-forum__avatar" aria-hidden="true">${d(fe(u))}</span>
                <div class="gdf-forum__author">
                    <strong>${d(u)}</strong>
                    <span>${d(pt(e))}</span>
                </div>
                <time>${d(new Date(e.createdAt).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}))}</time>
            </div>
            <p class="gdf-forum__post-copy">${d(e.text)}</p>
            <div class="gdf-forum__post-actions">
                <button type="button" class="gdf-forum__text-action" data-action="forum-replies"
                    data-post-id="${d(e.id)}" aria-expanded="${a}">
                    <span aria-hidden="true">${a?"⌃":"↳"}</span>
                    ${a?"Close thread":"Open thread"}
                    <span class="gdf-forum__reply-count">${m}</span>
                </button>
                ${e.authorId&&e.authorId!==l?`
                    <button type="button" class="gdf-forum__text-action" data-action="challenge-manager"
                        data-user-id="${d(e.authorId)}" data-post-id="${d(e.id)}">
                        Challenge this manager <span aria-hidden="true">→</span>
                    </button>
                `:""}
            </div>
            ${a?`
                <div class="gdf-forum__thread" aria-label="Replies to ${d(u)}">
                    ${i?'<p class="gdf-forum__thread-state" role="status">Opening the touchline thread…</p>':f.length?f.map((I,N)=>Ua(I,e.id,t,N)).join(""):'<p class="gdf-forum__thread-state">No replies yet. Make the opening move.</p>'}
                    ${ja(e.id)}
                </div>
            `:""}
        </article>
    `}function Wa(){return`
        <svg class="gdf-forum__pitch" viewBox="0 0 280 170" fill="none" aria-hidden="true">
            <rect x="20" y="12" width="240" height="146" rx="6" />
            <path d="M140 12v146M20 51h34v68H20m240-68h-34v68h34" />
            <circle cx="140" cy="85" r="29" />
            <circle class="gdf-forum__pitch-dot" cx="140" cy="85" r="5" />
            <circle class="gdf-forum__pitch-dot" cx="85" cy="65" r="5" />
            <circle class="gdf-forum__pitch-dot" cx="196" cy="105" r="5" />
            <path class="gdf-forum__pitch-run" d="m91 67 40 15m15 3 43 17" />
        </svg>
    `}function ht(e){X=String(e||"").trim().toLowerCase();const t=[...document.querySelectorAll("[data-forum-post]")];let r=0;t.forEach(f=>{const l=f.dataset.search.includes(X);f.hidden=!l,l&&(r+=1)});const a=document.querySelector("[data-forum-result-count]");a&&(a.textContent=String(r));const i=document.querySelector("[data-forum-no-results]");i&&(i.hidden=t.length===0||r>0)}function at(e){const t=e.state.forumRoom,r=ke.find(l=>l.id===t)||ke[0],a=e.state.chat.filter(l=>l.room===t),i=X?a.filter(l=>`${l.authorName||"Manager"} ${l.text||""}`.toLowerCase().includes(X)):a,f=e.state.communityManagers.find(l=>l.id===e.state.currentUserId)||e.getCommunityLeaderboard().find(l=>l.id===e.state.currentUserId);return`
        <section class="gdf-forum" aria-labelledby="forumTitle">
            <header class="gdf-forum__hero gdf-forum__surface">
                <div class="gdf-forum__hero-copy">
                    <p class="gdf-forum__eyebrow"><span class="gdf-forum__signal" aria-hidden="true"></span> The touchline · manager community</p>
                    <h2 id="forumTitle">Say it with your chest.</h2>
                    <p>Every fixture has a story. Bring your read, back your picks, and let the room answer.</p>
                    <div class="gdf-forum__hero-tags">
                        <span>One room · all managers</span>
                        <span>One gameweek at a time</span>
                        <span>All managers welcome</span>
                    </div>
                </div>
                <div class="gdf-forum__graphic" aria-hidden="true">
                    ${Wa()}
                    <span class="gdf-forum__graphic-label">READ THE GAME</span>
                </div>
                <div class="gdf-forum__hero-stamp" aria-hidden="true"><span>G</span><small>GD<br>FANTASY</small></div>
            </header>

            <div class="gdf-forum__layout">
                <main class="gdf-forum__main">
                    <section class="gdf-forum__surface gdf-forum__room" aria-label="Forum room">
                        <div class="gdf-forum__section-head">
                            <div>
                                <p class="gdf-forum__eyebrow">Choose your stand</p>
                                <h3>Find your room</h3>
                            </div>
                            <span class="gdf-forum__gameweek">${d(e.state.leaderboardGameweekName||"Gameweek in play")}</span>
                        </div>
                        <div class="gdf-forum__rooms" role="tablist" aria-label="Forum room">
                            ${ke.map(l=>{const c=l.id===t;return`
                                    <button type="button" class="gdf-forum__room-tab ${c?"is-active":""}"
                                        role="tab" aria-selected="${c}" tabindex="${c?"0":"-1"}"
                                        data-action="set-room" data-room="${d(l.id)}">
                                        <span class="gdf-forum__room-icon" aria-hidden="true">${d(l.icon)}</span>
                                        <span><strong>${d(l.short)}</strong><small>${d(l.hint)}</small></span>
                                    </button>
                                `}).join("")}
                        </div>
                    </section>

                    <section class="gdf-forum__surface gdf-forum__conversation" aria-labelledby="activeRoomTitle">
                        <div class="gdf-forum__section-head gdf-forum__conversation-head">
                            <div>
                                <p class="gdf-forum__eyebrow">You’re in</p>
                                <h3 id="activeRoomTitle">${d(r.label)}</h3>
                                <p class="gdf-forum__room-hint">${d(r.hint)}</p>
                            </div>
                            <label class="gdf-forum__search">
                                <span class="visually-hidden">Search posts in this room</span>
                                <span aria-hidden="true">⌕</span>
                                <input type="search" data-action="forum-search" value="${d(X)}"
                                    maxlength="80" placeholder="Find a take…" autocomplete="off">
                                <button type="button" data-action="clear-forum-search" aria-label="Clear search" ${X?"":"hidden"}>×</button>
                            </label>
                        </div>

                        ${e.state.forumError?`<p class="gdf-forum__error" role="alert">${d(e.state.forumError)}</p>`:""}

                        <form class="gdf-forum__composer" data-action="forum-form">
                            <div class="gdf-forum__composer-top">
                                <span class="gdf-forum__avatar gdf-forum__avatar--composer" aria-hidden="true">${d(fe(f?.displayName||f?.name||"GDF"))}</span>
                                <div><strong>Drop your matchday read</strong><span>Good calls age well. Get yours on the board.</span></div>
                            </div>
                            <label class="visually-hidden" for="forum-new-post">Write a forum post</label>
                            <textarea id="forum-new-post" name="message" data-forum-message maxlength="500" rows="3"
                                placeholder="What are you seeing that the rest of the room might be missing?" required></textarea>
                            <div class="gdf-forum__composer-footer">
                                <span class="gdf-forum__counter"><span data-forum-counter>0</span>/500 characters</span>
                                <button type="submit" class="gdf-forum__button">Post your take <span aria-hidden="true">↗</span></button>
                            </div>
                        </form>

                        <div class="gdf-forum__feed-head">
                            <h4>On the touchline <span class="gdf-forum__feed-count" data-forum-result-count>${i.length}</span></h4>
                            <span>${a.length?"Fresh from the room":"The first word is yours"}</span>
                        </div>
                        <div class="gdf-forum__feed" aria-live="polite" aria-busy="${!!e.state.forumLoading}">
                            ${e.state.forumLoading&&!i.length?'<p class="gdf-forum__thread-state" role="status">Getting the room ready…</p>':i.length?i.map((l,c)=>Ha(l,e,c)).join(""):X?"":'<div class="gdf-forum__empty"><span aria-hidden="true">✳</span><strong>Quiet before kickoff.</strong><p>Start the first thread and set the tone for this room.</p></div>'}
                        </div>
                        <div class="gdf-forum__empty gdf-forum__empty--search" data-forum-no-results ${!X||i.length?"hidden":""}>
                            <span aria-hidden="true">⌕</span><strong>No matching takes.</strong><p>Try another name or phrase.</p>
                        </div>
                    </section>
                </main>

                <aside class="gdf-forum__aside">
                    <section class="gdf-forum__surface gdf-forum__aside-card">
                        <p class="gdf-forum__eyebrow">Matchday rhythm</p>
                        <h3>Bring the take.<br>Respect the game.</h3>
                        <ul class="gdf-forum__guidelines">
                            <li><span>01</span><p>Back your call with the football, not the noise.</p></li>
                            <li><span>02</span><p>Reply to the manager, not just the scoreline.</p></li>
                            <li><span>03</span><p>Good rivalry keeps the room better for everyone.</p></li>
                        </ul>
                        <div class="gdf-forum__room-note"><span aria-hidden="true">${d(r.icon)}</span><p><strong>${d(r.label)}</strong><br>${d(r.hint)}</p></div>
                    </section>
                    <section class="gdf-forum__surface gdf-forum__aside-card gdf-forum__standings">
                        <p class="gdf-forum__eyebrow">The table talks</p>
                        <h3>Rank & gameweek form</h3>
                        <p>Standings use confirmed starting XIs and official FPL points, with captain points doubled. Bench substitutions are not included.</p>
                        ${e.state.leaderboardError?`<p class="gdf-forum__error" role="alert">Standings could not be loaded: ${d(e.state.leaderboardError)}</p>`:'<a href="#leaderboard" class="gdf-forum__standings-link">View the league table <span aria-hidden="true">→</span></a>'}
                    </section>
                    <section class="gdf-forum__surface gdf-forum__aside-card" aria-labelledby="gdfManagersTitle">
                        <p class="gdf-forum__eyebrow">In the community</p>
                        <h3 id="gdfManagersTitle">Registered managers</h3>
                        ${e.state.communityManagersError?`<p class="gdf-forum__error" role="alert">Manager list unavailable: ${d(e.state.communityManagersError)}</p>`:`<ul class="gdf-forum__manager-list">${e.state.communityManagers.map(l=>`
                                <li><span class="gdf-forum__avatar gdf-forum__avatar--small" aria-hidden="true">${d(fe(l.displayName))}</span>
                                    <span>${d(l.displayName)}${l.id===e.state.currentUserId?" · You":""}</span></li>
                            `).join("")||"<li>No registered managers found.</li>"}</ul>`}
                    </section>
                </aside>
            </div>
        </section>
    `}function Ya(e){const t=e.state.wallet,a=Object.prototype.hasOwnProperty.call(t,"coins")&&Number.isFinite(Number(t.coins))&&Number(t.coins)>=0?new Intl.NumberFormat(void 0,{maximumFractionDigits:2}).format(Number(t.coins)):"—",i=e.state.currentUserId||e.state.guestId;return`
        <section class="route-grid route-grid--profile">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Manager profile</p>
                        <h2>Identity & account</h2>
                    </div>
                    <span class="panel-badge">Your settings</span>
                </div>

                <div class="profile-hero">
                    <div class="profile-avatar profile-avatar--large">${d(e.state.account.displayName.slice(0,2).toUpperCase())}</div>
                    <div>
                        <div class="profile-state">Fantasy manager</div>
                        <h3>${d(e.state.account.displayName)}</h3>
                        <p>Account ID · ${d(i)}</p>
                    </div>
                </div>

                <form class="profile-editor" data-action="profile-save">
                    <label><span>Display name</span><input name="displayName" type="text" value="${d(e.state.account.displayName)}" maxlength="48" required></label>
                    <label><span>Profile note</span><textarea name="bio" maxlength="180" placeholder="A short line for your fantasy profile">${d(e.state.account.bio)}</textarea></label>
                    <label><span>Withdrawal network</span>
                        <select name="payoutNetwork">
                            <option value="" ${e.state.account.payoutNetwork?"":"selected"}>Choose a network</option>
                            <option value="bnb-smart-chain-bep20-usdt" ${e.state.account.payoutNetwork==="bnb-smart-chain-bep20-usdt"?"selected":""}>BNB Smart Chain · BEP-20 USDT</option>
                        </select>
                    </label>
                    <label><span>Wallet address</span>
                        <input name="payoutAddress" type="text" inputmode="text" autocomplete="off"
                            value="${d(e.state.account.payoutAddress)}" maxlength="42"
                            pattern="0x[a-fA-F0-9]{40}" placeholder="0x…" aria-describedby="walletAddressHelp">
                    </label>
                    <p id="walletAddressHelp" class="panel-caption">Use a wallet address on the selected network. Never enter a recovery phrase or private key.</p>
                    ${e.state.profileError?`<p class="forum-error" role="alert">${d(e.state.profileError)}</p>`:""}
                    ${e.state.profileSaved?'<p class="profile-save-status" role="status">Profile saved.</p>':""}
                    <button type="submit" class="action-btn" ${!e.state.authenticated||e.state.profileSaving?"disabled":""}>
                        ${e.state.profileSaving?"Saving…":e.state.authenticated?"Save profile":"Sign in to save"}
                    </button>
                </form>
                ${e.state.authenticated?"":'<p class="panel-caption">Sign in to save your profile and wallet address to your account.</p>'}

                <div class="metric-grid metric-grid--profile">
                    <div><span>Progression</span><strong>${e.getProgressionLabel()}</strong></div>
                    <div><span>Stars</span><strong>${"★".repeat(Math.ceil(e.getProgressionPercent()/10))}${"☆".repeat(10-Math.ceil(e.getProgressionPercent()/10))}</strong></div>
                    <div><span>Account</span><strong>Active</strong></div>
                </div>
            </article>

            <aside class="claimed-earnings" aria-labelledby="claimedRevenueTitle">
                <div>
                    <p class="eyebrow">Goal Diggers wallet</p>
                    <h2 id="claimedRevenueTitle">Coins & withdrawals</h2>
                </div>
                ${e.state.walletError?`<p class="forum-error" role="alert">${d(e.state.walletError)}</p>`:""}
                <div class="claimed-balance">
                    <span class="claimed-balance__label">Coin balance</span>
                    <strong class="claimed-balance__value" data-value="${d(a)}" data-visible="false" data-coin-balance>••••</strong>
                    <button type="button" class="claimed-balance__toggle" data-action="reveal-wallet-balance"
                        aria-label="Reveal coin balance">Reveal</button>
                </div>
                <p class="panel-caption">Coins are game credits. A coin-to-dollar rate has not been configured, so claiming coins, wagering cash, and withdrawing are not available yet.</p>
                <button type="button" class="action-btn" disabled aria-describedby="claimAvailability">Claim earnings</button>
                <p id="claimAvailability" class="panel-caption">Claiming will be enabled when the conversion rate and ledger flow are implemented.</p>
                <div class="withdrawal-guidance">
                    <strong>Withdrawal guide</strong>
                    <p>When requests are enabled, the minimum is $3 and each manager may request once per week. Requests cannot currently be submitted.</p>
                </div>
            </aside>
        </section>
    `}const Ka=[{route:"challenge",title:"Head to Head",hint:"Take on a rival in a direct gameweek matchup.",icon:'<path d="M7 4H4v3"/><path d="M4 7a8 8 0 1 1-.4 5"/><path d="M17 20h3v-3"/><path d="M20 17a8 8 0 0 1 .4-5"/><path d="M9 10h6M9 14h6"/>'},{route:"draft",title:"Fantasy Draft",hint:"Explore players, build your squad, and make transfers.",icon:'<path d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Z"/><path d="m4.5 7 7.5 4 7.5-4M12 11v10"/><path d="m8 5 7.5 4"/>'},{route:"lineup",title:"Formation & Team Selection",hint:"Set your formation, starting XI, and captain.",icon:'<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 15h16M9 4v5m6-5v5M9 15v5m6-5v5"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/>'},{route:"forum",title:"Forums",hint:"Join match threads and talk with other managers.",icon:'<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>'},{route:"leaderboard",title:"Leaderboard",hint:"See the table and weekly manager movement.",icon:'<path d="M5 20V10h4v10M10 20V4h4v16M15 20v-8h4v8"/><path d="M3 20h18"/>'},{route:"history",title:"FPL History",hint:"Browse archived official player points from completed gameweeks.",icon:'<path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'},{route:"profile",title:"Account & Trust",hint:"Manage your profile, identity, and wallet settings.",icon:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><path d="m17 14 1.5 1.5L21 13"/>'}];function rt(e){const t=!!e.state.rosterLock,r=e.getSelectedPlayers().length,a=Math.round(r/15*100);return`
        <section class="fantasy-hub" aria-labelledby="gameSpacesTitle">
            <div class="fantasy-hub__intro">
                <div>
                    <p class="eyebrow">Matchday hub · your season, your call</p>
                    <h2 id="gameSpacesTitle">The next 90 starts here.</h2>
                    <p>Build your squad, shape your team, and make every decision count.</p>
                </div>
                <a class="action-btn" href="#draft" data-route="draft">${t?"Manage your squad":"Enter the squad builder"} <span aria-hidden="true">↗</span></a>
            </div>
            <div class="hub-dashboard">
                <section class="hub-dashboard__spaces" aria-label="Game spaces">
                    <div class="nexus-section-head">
                        <div>
                            <p class="eyebrow">Your game spaces</p>
                            <h3>Choose your next move</h3>
                        </div>
                        <span class="panel-caption">Season 2026/27</span>
                    </div>
                    <div class="fantasy-hub__grid">
                        ${Ka.map(({route:i,title:f,hint:l,icon:c},u)=>`
                            <a class="hub-card ${i==="draft"?"hub-card--featured":""}" href="#${i}" data-route="${i}">
                                <span class="hub-card__index">0${u+1} <span aria-hidden="true">/</span> GAME SPACE</span>
                                <svg class="hub-card__icon ${i==="draft"&&t?"hub-card__icon--complete":""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i==="draft"&&t?'<path d="M5 12.5 9.5 17 19 7.5"/><circle cx="12" cy="12" r="9"/>':c}</svg>
                                <strong>${d(f)}</strong>
                                <em>${d(i==="draft"&&t?"Season squad registered. Manage transfers.":l)}</em>
                                <span class="hub-card__open">${i==="draft"&&t?"Manage squad":"Open space"} <span aria-hidden="true">↗</span></span>
                            </a>
                        `).join("")}
                    </div>
                </section>
                <aside class="hub-dashboard__aside" aria-label="Season status">
                    <article class="hub-status-card">
                        <div class="hub-status-card__head">
                            <div>
                                <p class="eyebrow">Season dossier</p>
                                <h3>${t?"Squad locked in":"Build your 15"}</h3>
                            </div>
                            <span class="hub-status-card__signal" aria-label="Season squad status"></span>
                        </div>
                        <div class="hub-status-card__count">
                            <strong>${String(r).padStart(2,"0")}</strong>
                            <span>/ 15 players</span>
                        </div>
                        <div class="progress-track" role="progressbar" aria-label="Season squad progress" aria-valuemin="0" aria-valuemax="15" aria-valuenow="${r}">
                            <span class="progress-track__fill" style="width:${a}%"></span>
                        </div>
                        <div class="hub-status-card__budget">
                            <span>Budget remaining</span>
                            <strong>£${e.getBudgetRemaining().toFixed(1)}m</strong>
                        </div>
                        <a class="hub-status-card__action" href="#${t?"lineup":"draft"}" data-route="${t?"lineup":"draft"}">
                            ${t?"Set your weekly XI":"Continue your draft"} <span aria-hidden="true">→</span>
                        </a>
                    </article>
                    <article class="hub-status-card hub-status-card--tier">
                        <p class="eyebrow">Manager profile</p>
                        <strong>${d(e.getProgressionLabel())}</strong>
                        <span>${e.getProgressionPercent()}% to your next tier</span>
                        <div class="progress-track" role="progressbar" aria-label="Manager progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${e.getProgressionPercent()}">
                            <span class="progress-track__fill" style="width:${e.getProgressionPercent()}%"></span>
                        </div>
                        <a class="hub-status-card__action" href="#profile" data-route="profile">View account <span aria-hidden="true">→</span></a>
                    </article>
                </aside>
            </div>
        </section>
    `}function st(e,t){const r=t?e.challengerName:e.targetName||"Manager",a=e.score,i=a?a.challengerPoints===null||a.targetPoints===null?`${a.gameweekName}: waiting for both confirmed scores`:`${a.gameweekName}: ${a.challengerPoints} – ${a.targetPoints} · ${a.result==="live"?"Live":a.result==="draw"?"Draw":a.result===(t?"lost":"won")?"You won":"You lost"}`:e.scoreStatus==="lineup_snapshot_unavailable"?"Result unavailable for this older challenge.":e.scoreStatus?"Official result is temporarily unavailable.":"",f=t&&e.status==="pending"?`<div class="challenge-card__actions">
                <button type="button" class="action-btn" data-action="respond-to-challenge"
                    data-challenge-id="${d(e.id)}" data-decision="accepted">Accept</button>
                <button type="button" class="action-btn action-btn--ghost" data-action="respond-to-challenge"
                    data-challenge-id="${d(e.id)}" data-decision="declined">Decline</button>
           </div>`:"";return`
        <article class="challenge-card">
            <div>
                <strong>${d(r||"Manager")}</strong>
                <span>${d(e.status||"pending")} · ${d(new Date(e.createdAt).toLocaleDateString())}</span>
                ${i?`<span>${d(i)}</span>`:""}
            </div>
            ${f}
        </article>
    `}function za(e){const{incoming:t,outgoing:r}=e.state.challengeRequests;return`
        <section class="challenge-stage">
            <div class="route-panel challenge-stage__intro">
                <p class="eyebrow">Head to head</p>
                <h2>Manager challenges</h2>
                <p class="challenge-stage__copy">Send and answer rivalry invitations from community threads.</p>
                ${e.state.challengeError?`<p class="forum-error" role="alert">${d(e.state.challengeError)}</p>`:""}
            </div>
            <div class="route-stack">
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Your inbox</p><h2>Incoming</h2></div></div>
                    <div class="challenge-list">
                        ${t.length?t.map(a=>st(a,!0)).join(""):'<p class="forum-empty">No incoming challenges.</p>'}
                    </div>
                </section>
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Sent by you</p><h2>Outgoing</h2></div></div>
                    <div class="challenge-list">
                        ${r.length?r.map(a=>st(a,!1)).join(""):'<p class="forum-empty">No outgoing challenges.</p>'}
                    </div>
                </section>
            </div>
        </section>
    `}function Xa(e){const t=e.getCommunityLeaderboard(100);if(!t.length)return`
            <section class="route-grid route-grid--leaderboard">
                <article class="route-panel route-panel--wide">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Platform table</p>
                            <h2>Top 100 managers</h2>
                        </div>
                        <span class="panel-badge">${d(e.state.leaderboardGameweekName||"Gameweek")}</span>
                    </div>
                    ${e.state.leaderboardError?`<div class="empty-state" role="alert">Manager standings could not be loaded: ${d(e.state.leaderboardError)}</div>`:'<div class="empty-state">No confirmed lineups have scored for this gameweek yet.</div>'}
                </article>
            </section>
        `;const r=t.find(a=>a.id===e.state.communityUserId)||t[0];return`
        <section class="route-grid route-grid--leaderboard">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Platform table</p>
                        <h2>Top 100 managers</h2>
                    </div>
                    <span class="panel-badge">${d(e.state.leaderboardGameweekName||"Gameweek")}</span>
                </div>
                <p class="panel-caption">Score is the confirmed starting XI from official FPL gameweek points, with the captain counted twice. Bench substitutions are not included.</p>

                <div class="table-board">
                    ${t.map((a,i)=>`
                        <button type="button" class="table-row ${a.id===r?.id?"is-selected":""}" data-action="focus-community-user" data-user-id="${d(a.id)}">
                            <span class="table-row__rank">#${i+1}</span>
                            <span class="table-row__player">
                                <strong>${d(a.name)}</strong>
                                <span>${a.weeklyPoints} gameweek points</span>
                            </span>
                            <span class="table-row__meta">
                                <span>${a.points} total</span>
                                <span>${"★".repeat(a.stars)}${"☆".repeat(10-a.stars)}</span>
                            </span>
                        </button>
                    `).join("")}
                </div>
            </article>

            <aside class="route-stack">
                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Manager highlight</p>
                            <h2>Selected manager</h2>
                        </div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-card__avatar">${d(r.name.slice(0,2).toUpperCase())}</div>
                        <div><strong>${d(r.name)}</strong><span>Ranked manager</span></div>
                    </div>
                    <div class="metric-grid">
                        <div><span>Global points</span><strong>${r.points}</strong></div>
                        <div><span>This week</span><strong>${r.weeklyPoints}</strong></div>
                        <div><span>Progress</span><strong>${r.stars}/10</strong></div>
                    </div>
                </article>
            </aside>
        </section>
    `}const Qa=["3-4-3","3-5-2","4-3-3","4-4-2","4-5-1","5-2-3","5-3-2","5-4-1"];function Ja(e){const t=e.getStartingPlayers(),r=e.getSelectedPlayers(),a=!!e.state.rosterLock,i=e.getLineupConfirmation(),f=e.canConfirmLineup(),l=i?`Confirmed${e.state.authenticated?"":" on this browser"} · ${new Date(i).toLocaleString()}`:e.state.gameweekPick?"Squad or lineup changed · confirm again":"Not yet confirmed";return`
        <section class="lineup-workspace" aria-labelledby="lineupTitle">
            <header class="route-intro">
                <p class="eyebrow">Team selection</p>
                <h2 id="lineupTitle">Formation & starting XI</h2>
                <p>${e.state.authenticated?"Your season squad is separate. Choose a formation, 11 starters, and a captain, then confirm to save all three for this gameweek. If you change them later, confirm again.":"Choose a formation, 11 starters, and a captain, then save the gameweek pick in this browser. Signing in switches to your separate account-backed squad; guest picks are not automatically transferred."}</p>
            </header>

            <article class="route-panel lineup-panel">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">${a?"Weekly team selection":"Season registration"}</p>
                        <h2>${r.length}/15 squad · ${t.length}/11 starting</h2>
                    </div>
                    <a class="action-btn action-btn--ghost" href="#draft" data-route="draft">${a?"Manage transfers":"Build season squad"}</a>
                </div>

                ${e.state.error?`<p class="panel-caption" role="alert">Squad data is unavailable: ${d(e.state.error)}.</p>`:""}
                ${a?`
                <div class="draft-summary lineup-budget">
                    <span class="panel-caption">£${e.getBudgetRemaining().toFixed(1)}m of £${e.getSquadBudget().toFixed(1)}m remaining</span>
                    <span class="panel-caption" role="status">Current formation: <strong>${d(e.state.game.formation)}</strong>. The pitch preview updates when you choose a new shape.</span>
                    <div class="filter-row" aria-label="Starting formation">
                        ${Qa.map(c=>`<button type="button" class="filter-btn ${c===e.state.game.formation?"is-active":""}" data-action="set-formation" data-formation="${c}" aria-pressed="${c===e.state.game.formation}">${c}</button>`).join("")}
                    </div>
                </div>

                <div class="pitch-board">
                    ${e.renderPitchBoard(e)}
                </div>
                <section class="starting-selection" aria-labelledby="startingSelectionTitle">
                    <div class="nexus-section-head">
                        <div>
                            <p class="eyebrow">Weekly gameweek pick</p>
                            <h3 id="startingSelectionTitle">Choose your starting XI</h3>
                        </div>
                        <span class="panel-caption">${t.length}/11 selected · remaining players stay on the bench</span>
                    </div>
                    ${e.state.lineupSelectionError?`<p class="forum-error" role="alert">${d(e.state.lineupSelectionError)}</p>`:""}
                    <div class="starting-selection__players">
                        ${r.map(c=>{const u=t.some(m=>m.id===c.id);return`
                                <div class="starting-selection__player ${u?"is-starting":""}">
                                    <span class="starting-selection__identity">
                                        <strong>${d(c.name)}</strong>
                                        <span>${d(c.position)} · ${d(c.team)}</span>
                                    </span>
                                    <span class="panel-badge">${u?"Starting":"Bench"}</span>
                                    <button type="button" class="action-btn action-btn--ghost"
                                        data-action="toggle-starting-player" data-player-id="${d(c.id)}"
                                        aria-pressed="${u}">
                                        ${u?"Move to bench":"Add to starting XI"}
                                    </button>
                                </div>
                            `}).join("")}
                    </div>
                </section>
                <div class="captain-list">
                    ${t.length?t.map(c=>`<button type="button" class="captain-chip ${e.state.game.captainId===c.id?"is-active":""}" data-action="set-captain" data-player-id="${d(c.id)}">${e.state.game.captainId===c.id?"C":"Set C"} · ${d(c.name)}</button>`).join(""):'<span class="panel-caption">Build a squad to choose your starting XI and captain.</span>'}
                </div>
                <p class="panel-caption" role="status">
                    ${r.length<15?`Draft ${15-r.length} more player${15-r.length===1?"":"s"} to complete your squad.`:t.length<11?`Choose ${11-t.length} more starter${11-t.length===1?"":"s"} for this formation.`:f?"Your squad and starting XI are ready to confirm for this gameweek.":"Choose your captain from the starting XI."}
                </p>
                <p class="panel-caption" role="status">${d(l)}</p>
                <button type="button" class="action-btn lineup-confirm" data-action="confirm-lineup" ${e.state.lineupSaving||!f?"disabled":""}>${e.state.lineupSaving?"Saving gameweek pick...":e.state.authenticated?"Confirm gameweek pick":"Save gameweek pick on this device"}</button>
                `:`
                    <div class="roster-lock-required" role="status">
                        <strong>Register your 15-player season squad first.</strong>
                        <span>Once it is locked, formation, starting players, and captain are managed here for each gameweek.</span>
                        <a class="action-btn" href="#draft" data-route="draft">Go to season squad</a>
                    </div>
                `}
            </article>
        </section>
    `}function Va(e){const{archiveGameweeks:t,archiveSelectedGameweek:r,archiveScores:a,archiveError:i,archiveLoading:f}=e.state,l=t.find(u=>u.gameweek===r),c=[...a].sort((u,m)=>m.totalPoints-u.totalPoints||u.fplPlayerId-m.fplPlayerId);return`
        <section class="route-grid route-grid--leaderboard">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Official FPL archive</p>
                        <h2>Completed gameweek scores</h2>
                    </div>
                    ${l?`<span class="panel-badge">${d(l.gameweekName)}</span>`:""}
                </div>
                <p class="panel-caption">Official player points only. This archive does not contain historical Goal Diggers lineups, manager standings, challenges, or wagers.</p>
                ${t.length?`
                    <div class="history-gameweeks" aria-label="Choose a gameweek">
                        ${t.map(u=>`
                            <button type="button"
                                class="panel-badge history-gameweek ${u.gameweek===r?"is-selected":""}"
                                data-action="select-history-gameweek"
                                data-gameweek="${u.gameweek}"
                                aria-pressed="${u.gameweek===r}">
                                ${d(u.gameweekName)} <span>${u.playerCount} players</span>
                            </button>
                        `).join("")}
                    </div>
                `:""}
                ${f?'<div class="empty-state" role="status">Loading official scores...</div>':""}
                ${i?`<div class="empty-state" role="alert">History could not be loaded: ${d(i)}</div>`:""}
                ${!f&&!i&&!t.length?'<div class="empty-state">No completed gameweek scores are archived yet.</div>':""}
                ${!f&&!i&&c.length?`
                    <div class="table-board">
                        ${c.map((u,m)=>`
                            <div class="table-row">
                                <span class="table-row__rank">#${m+1}</span>
                                <span class="table-row__player">
                                    <strong>FPL player ${u.fplPlayerId}</strong>
                                    <span>Official gameweek points</span>
                                </span>
                                <span class="table-row__meta"><strong>${u.totalPoints}</strong></span>
                            </div>
                        `).join("")}
                    </div>
                `:""}
            </article>
        </section>
    `}const Ne={fantasy:rt,"fantasy-hub":rt,leaderboard:Xa,history:Va,challenge:za,draft:Ga,lineup:Ja,community:at,forum:at,profile:Ya},Za=[["fantasy","Home",'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z"/>'],["draft","Draft",'<path d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Z"/><path d="m4.5 7 7.5 4 7.5-4M12 11v10"/>'],["lineup","Lineup",'<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 15h16M9 4v5m6-5v5m-6 6v6m6-6v6"/>'],["challenge","Challenges",'<path d="M7 4H4v3"/><path d="M4 7a8 8 0 1 1-.4 5"/><path d="M17 20h3v-3"/><path d="M20 17a8 8 0 0 1 .4-5"/>'],["forum","Forum",'<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>'],["leaderboard","League",'<path d="M5 20V10h4v10M10 20V4h4v16M15 20v-8h4v8"/><path d="M3 20h18"/>'],["profile","Account",'<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>']],p=_a(),er=document.getElementById("firestormApp");er.innerHTML=`
    <div class="firestorm-app">
        <header id="firestormTopbar" class="firestorm-topbar firestorm-topbar--routed">
            <a class="brand" href="#fantasy" aria-label="Go to Goal Diggers Fantasy game spaces">
                <span class="brand-mark">G</span>
                Goal Diggers Fantasy
            </a>

            <nav id="firestormNav" class="app-primary-nav" aria-label="App navigation">
                ${Za.map(([e,t,r])=>`
                    <a class="app-primary-nav__link" href="#${e}" data-route="${e}" aria-label="${t}" title="${t}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${r}</svg>
                        <span>${t}</span>
                    </a>
                `).join("")}
            </nav>

            <div class="topbar-actions">
                <button type="button" class="topbar-metric topbar-wallet" data-action="toggle-wallet-balance"
                    aria-label="Reveal coin balance">
                    <span><span class="topbar-wallet__icon" aria-hidden="true">◈</span> Coins</span>
                    <strong data-coin-balance>••••</strong>
                </button>
                <span class="topbar-metric-mask">
                    <a class="topbar-metric" href="#draft" data-route="draft" aria-label="Open my squad">
                        <span>My squad</span>
                        <strong><span id="selectedCount">0</span>/15</strong>
                    </a>
                    <span class="topbar-metric-mask__cover" aria-hidden="true"></span>
                </span>
            </div>
        </header>

        <section class="route-shell">
            <div class="auth-session" aria-label="Account sign-in">
                <span id="authSessionStatus" role="status">Checking sign-in status…</span>
                <button id="authSignOutButton" type="button" class="auth-session__button" data-action="auth-sign-out" hidden>Sign out</button>
                <button id="authEmailToggle" type="button" class="auth-session__button" data-action="auth-email-toggle" hidden>Sign in with email</button>
                <span id="authSessionError" class="auth-session__error" role="alert" hidden></span>
                <form id="authEmailForm" class="auth-email" data-action="auth-email-form" hidden>
                    <label for="authEmail">Email</label>
                    <input id="authEmail" name="email" type="email" autocomplete="email" maxlength="254" required>
                    <label for="authPassword">Password</label>
                    <input id="authPassword" name="password" type="password" autocomplete="current-password" minlength="6" required>
                    <button id="authEmailSubmit" type="submit" class="auth-session__button">Sign in</button>
                    <button id="authEmailMode" type="button" class="auth-session__link" data-action="auth-email-mode">Create an account</button>
                    <button id="authPasswordReset" type="button" class="auth-session__link" data-action="auth-password-reset">Forgot password?</button>
                </form>
            </div>
            <div class="route-hero">
                <div>
                    <p id="routeEyebrow" class="eyebrow">Matchday control room · season 2026/27</p>
                    <h1 id="routeTitle">Own the next 90.</h1>
                    <p id="routeDescription">Build your 15. Lock the season. Shape your XI under the lights.</p>
                </div>
                <div class="route-hero__metrics">
                    <div>
                        <span>Squad built</span>
                        <strong><span id="heroSelectedCount">0</span><small> / 15</small></strong>
                    </div>
                    <div>
                        <span>Budget left</span>
                        <strong id="budgetRemaining">£200.0m</strong>
                    </div>
                    <div>
                        <span>Manager tier</span>
                        <strong id="activeTierLabel">Novice</strong>
                    </div>
                </div>
            </div>

            <section id="fantasyProgress" class="progress-shell" aria-label="User progression">
                <div class="progress-shell__copy">
                    <div>
                        <p class="eyebrow">Manager progression</p>
                        <h2 id="progressLabel">Fresh profile</h2>
                    </div>
                    <div class="progress-shell__stats">
                        <span id="progressStat">0% to next tier</span>
                    </div>
                </div>
                <div class="progress-track" aria-hidden="true">
                    <span id="progressFill" class="progress-track__fill" style="width: 12%"></span>
                </div>
            </section>

            <main id="firestormOutlet" class="route-outlet" aria-live="polite"></main>
        </section>
        <footer id="firestormFooter" class="firestorm-footer">
            <span>Goal Diggers Fantasy LLC · Registered Principal Office: 512 Oak Street, Taylor, PA 18517. All rights reserved. For support, contact support@goaldiggersfantasy.com.</span>
            <span class="firestorm-footer__links"><a href="/terms">Terms</a><a href="/privacy">Privacy</a></span>
        </footer>
    </div>
`;const tr=document.getElementById("firestormOutlet"),ar=document.getElementById("routeEyebrow"),rr=document.getElementById("routeTitle"),sr=document.getElementById("routeDescription"),nr=document.getElementById("activeTierLabel"),or=document.getElementById("progressLabel"),ir=document.getElementById("progressStat"),lr=document.getElementById("progressFill"),cr=document.getElementById("selectedCount"),dr=document.getElementById("heroSelectedCount"),ur=document.getElementById("budgetRemaining"),me=document.getElementById("authSessionStatus"),qe=document.getElementById("authSignOutButton"),yt=document.getElementById("authEmailToggle"),J=document.getElementById("authEmailForm"),De=document.getElementById("authEmail"),Be=document.getElementById("authPassword"),Re=document.getElementById("authEmailSubmit"),Oe=document.getElementById("authEmailMode"),Ge=document.getElementById("authPasswordReset"),x=document.getElementById("authSessionError"),fr=Array.from(document.querySelectorAll(".app-primary-nav__link"));let Ie="",ae=null,Z=!1,Ee=!1,Ae=!1,Pe=!1,O=null,se="sign-in";function pe(){me.textContent=O?`Signed in as ${O.displayName||O.email||"your account"}`:"Not signed in",qe.disabled=!1,qe.hidden=!O,yt.hidden=!!O,J.hidden=!!O||J.dataset.open!=="true"}async function bt(){await p.refresh();const e=ee();e==="forum"||e==="community"?(p.refreshForum(),p.refreshLeaderboard()):e==="challenge"?p.refreshChallenges():e==="leaderboard"?p.refreshLeaderboard():e==="history"&&p.refreshHistory()}function ee(){const e=String(location.hash||"#fantasy").replace(/^#/,"");return Object.prototype.hasOwnProperty.call(Ne,e)?e:"fantasy"}function Ue(){const e=p.state.wallet.coins,t=e==null||e===""?"—":Number.isFinite(Number(e))&&Number(e)>=0?new Intl.NumberFormat(void 0,{maximumFractionDigits:2}).format(Number(e)):"—";document.querySelectorAll("[data-coin-balance]").forEach(a=>{a.textContent=Z?t:"••••"}),document.querySelectorAll('[data-action="toggle-wallet-balance"]').forEach(a=>{a.setAttribute("aria-label",Z?"Hide coin balance":"Reveal coin balance")});const r=document.querySelector('[data-action="reveal-wallet-balance"]');r instanceof HTMLButtonElement&&(r.textContent=Z?"Hide":"Reveal",r.setAttribute("aria-label",Z?"Hide coin balance":"Reveal coin balance"))}function mr(e){const t=p.getRouteDescriptor(e);ar.textContent=e==="fantasy"?"Matchday control room · season 2026/27":t.eyebrow,rr.textContent=e==="fantasy"?"Own the next 90.":t.title,sr.textContent=e==="fantasy"?"Build your 15. Lock the season. Shape your XI under the lights.":t.description;const r=p.getActivePlayer();nr.textContent=r?r.stats.tier:"Novice";const a=p.getSelectedPlayers().length;cr.textContent=String(a),dr.textContent=String(a).padStart(2,"0"),ur.textContent=`£${p.getBudgetRemaining().toFixed(1)}m`,or.textContent=p.getProgressionLabel(),ir.textContent=`${p.getProgressionPercent()}% to next tier`,lr.style.width=`${p.getProgressionPercent()}%`,Ue();const i=e==="fantasy";document.getElementById("firestormTopbar").hidden=!1,document.querySelector(".route-hero").hidden=!i,document.getElementById("fantasyProgress").hidden=!i,document.getElementById("firestormFooter").hidden=!1,fr.forEach(f=>{const l=f.dataset.route===e||e==="community"&&f.dataset.route==="forum";f.classList.toggle("is-active",l),f.setAttribute("aria-current",l?"page":"false")})}function je(){const e=ee(),t=Ne[e]||Ne.fantasy;if(e==="forum"||e==="community"){const r=`${e}:${p.state.forumRoom}`;Ie!==r&&(Ie=r,p.refreshForum(),p.refreshLeaderboard()),ae||(ae=window.setInterval(()=>{!O||!["forum","community"].includes(ee())||(p.refreshForum(!1),p.refreshLeaderboard())},15e3))}else Ie="",ae&&(window.clearInterval(ae),ae=null);if(e==="challenge"&&!Ee?(Ee=!0,p.refreshChallenges()):e!=="challenge"&&(Ee=!1),e==="leaderboard"&&!Ae?(Ae=!0,p.refreshLeaderboard()):e!=="leaderboard"&&(Ae=!1),e==="history"&&!Pe?(Pe=!0,p.refreshHistory()):e!=="history"&&(Pe=!1),mr(e),typeof window.renderFantasyRoute!="function")throw new Error("Fantasy route renderer has not been initialized.");window.renderFantasyRoute(tr,t(p),e),Ue(),document.title=`Goal Diggers Fantasy | ${p.getRouteDescriptor(e).title}`}document.addEventListener("click",async e=>{const t=e.target.closest("[data-action]");if(!t)return;const{action:r}=t.dataset;if(r==="auth-email-toggle"){J.dataset.open="true",J.hidden=!1,De.focus();return}if(r==="auth-email-mode"){se=se==="sign-in"?"sign-up":"sign-in";const a=se==="sign-up";J.dataset.mode=se,Re.textContent=a?"Create account":"Sign in",Oe.textContent=a?"Already have an account? Sign in":"Create an account",Be.autocomplete=a?"new-password":"current-password",Ge.hidden=a,x.hidden=!0;return}if(r==="auth-password-reset"){t.disabled=!0,x.hidden=!0;try{await ia(De.value),x.textContent="If an account exists for that address, Firebase will send a password reset email.",x.hidden=!1}catch(a){x.textContent=ue(a),x.hidden=!1}finally{t.disabled=!1}return}if(r==="auth-sign-out"){t.disabled=!0;try{await la(),O=null,p.clearAccountSquad(),pe(),window.location.reload()}catch(a){x.textContent=ue(a),x.hidden=!1,t.disabled=!1}return}if(r==="set-filter"){p.setFilter(t.dataset.filter||"all");return}if(r==="navigate"){location.hash=t.dataset.route||"fantasy";return}if(r==="select-history-gameweek"){p.selectHistoryGameweek(t.dataset.gameweek);return}if(r==="toggle-starting-player"){p.toggleStartingPlayer(t.dataset.playerId);return}if(r==="focus-player"){p.setActivePlayer(t.dataset.playerId);return}if(r==="toggle-player"){p.togglePlayer(t.dataset.playerId);return}if(r==="auto-pick-squad"){p.autoPickSquad();return}if(r==="lock-season-roster"){p.lockSeasonRoster();return}if(r==="transfer-out"){p.beginTransfer(t.dataset.playerId);return}if(r==="transfer-in"){p.completeTransfer(t.dataset.playerId);return}if(r==="cancel-transfer"){p.cancelTransfer();return}if(r==="set-room"){p.setForumRoom(t.dataset.room||"global");return}if(r==="clear-forum-search"){const a=document.querySelector('[data-action="forum-search"]');a instanceof HTMLInputElement&&(a.value="",ht(""),a.focus());return}if(r==="forum-replies"){p.loadForumReplies(t.dataset.postId);return}if(r==="reply-to-author"){const i=t.closest(".gdf-forum__post")?.querySelector(".gdf-forum__reply-composer"),f=i?.querySelector('textarea[name="message"]');if(i instanceof HTMLFormElement&&f instanceof HTMLTextAreaElement){i.dataset.replyToId=t.dataset.replyId||"",f.value=`@${t.dataset.authorName||"Manager"} `;const l=i.querySelector("[data-forum-counter]");l&&(l.textContent=String(f.value.length)),f.focus()}return}if(r==="challenge-manager"){const a=t.dataset.userId;a&&(p.setCommunityUser(a),location.hash="challenge",p.createChallenge(a,t.dataset.postId));return}if(r==="respond-to-challenge"){p.respondToChallenge(t.dataset.challengeId,t.dataset.decision);return}if(r==="toggle-wallet-balance"||r==="reveal-wallet-balance"){Z=!Z,Ue();return}if(r==="set-formation"){p.setFormation(t.dataset.formation||"3-4-3");return}if(r==="set-captain"){p.setCaptain(t.dataset.playerId);return}if(r==="focus-community-user"){p.setCommunityUser(t.dataset.userId);return}if(r==="add-wallet"){p.addWallet();return}if(r==="remove-wallet"){p.removeWallet(t.dataset.walletId);return}if(r==="clear-chat"){p.clearChat();return}if(r==="clear-board"){p.clearBoard();return}if(r==="confirm-lineup"){p.confirmLineup();return}if(r==="refresh-roster"){p.refresh();return}if(r==="answer-arcade"){p.answerArcadeQuestion(t.dataset.questionId,t.dataset.choiceId);return}r==="reset-arcade"&&p.resetArcade()});document.addEventListener("submit",async e=>{const t=e.target;if(!(t instanceof HTMLFormElement)||!t.matches('[data-action="auth-email-form"]'))return;e.preventDefault();const r=se==="sign-up";Re.disabled=!0,Oe.disabled=!0,Ge.disabled=!0,x.hidden=!0,me.textContent=r?"Creating your account…":"Signing in…";try{O=(await oa(De.value,Be.value,r)).user,Be.value="",J.dataset.open="false",pe(),await bt()}catch(a){me.textContent="Not signed in",x.textContent=ue(a),x.hidden=!1}finally{Re.disabled=!1,Oe.disabled=!1,Ge.disabled=!1}});document.addEventListener("input",e=>{const t=e.target;if(!(!(t instanceof HTMLInputElement)&&!(t instanceof HTMLTextAreaElement))){if(t.matches('[data-action="forum-search"]')){ht(t.value);const r=document.querySelector('[data-action="clear-forum-search"]');r instanceof HTMLButtonElement&&(r.hidden=t.value.length===0);return}if(t.matches("[data-forum-message]")){const r=t.closest("form")?.querySelector("[data-forum-counter]");r&&(r.textContent=String(t.value.length));return}if(t.matches('[data-action="search-players"]')){p.setQuery(t.value);return}t.matches('[data-action="profile-field"]')&&p.updateProfile(t.dataset.field,t.value)}});document.addEventListener("submit",e=>{const t=e.target;if(t instanceof HTMLFormElement){if(t.matches('[data-action="forum-form"]')){e.preventDefault();const r=t.querySelector('[name="message"]');if(!(r instanceof HTMLTextAreaElement))return;const a=r.value,i=t.querySelector('[type="submit"]');i instanceof HTMLButtonElement&&(i.disabled=!0,i.textContent="Sending your take…"),p.postChat(a).then(f=>{if(f)return;const l=document.querySelector('[data-action="forum-form"] [name="message"]');l instanceof HTMLTextAreaElement&&(l.value=a,l.closest("form")?.querySelector("[data-forum-counter]")?.replaceChildren(String(a.length)),l.focus())});return}if(t.matches('[data-action="forum-reply-form"]')){e.preventDefault();const r=t.querySelector('[name="message"]');if(!(r instanceof HTMLTextAreaElement))return;const a=r.value,i=t.dataset.replyToId,f=t.querySelector('[type="submit"]');f instanceof HTMLButtonElement&&(f.disabled=!0,f.textContent="Sending…"),p.replyToPost(t.dataset.postId,a,i).then(l=>{if(l)return;const c=`[data-action="forum-reply-form"][data-post-id="${CSS.escape(t.dataset.postId||"")}"]`,u=document.querySelector(`${c} [name="message"]`);u instanceof HTMLTextAreaElement&&(u.value=a,u.closest("form")?.querySelector("[data-forum-counter]")?.replaceChildren(String(a.length)),u.focus())});return}if(t.matches('[data-action="profile-save"]')){e.preventDefault();const r=new FormData(t);p.saveProfile({displayName:r.get("displayName"),bio:r.get("bio"),payoutAddress:r.get("payoutAddress"),payoutNetwork:r.get("payoutNetwork")})}}});document.addEventListener("keydown",e=>{const t=e.target;if(!(t instanceof HTMLButtonElement)||!t.matches('.gdf-forum__room-tab[role="tab"]'))return;const r=[...document.querySelectorAll('.gdf-forum__room-tab[role="tab"]')],a=r.indexOf(t);let i;if(e.key==="ArrowRight")i=(a+1)%r.length;else if(e.key==="ArrowLeft")i=(a-1+r.length)%r.length;else if(e.key==="Home")i=0;else if(e.key==="End")i=r.length-1;else return;e.preventDefault(),r[i]?.focus(),r[i]?.click()});window.addEventListener("hashchange",je);p.onChange(je);je();aa().then(async()=>{O=await R(),pe();const e=sa();e&&(x.textContent=ue(e),x.hidden=!1),await p.refresh(),(ee()==="forum"||ee()==="community")&&p.refreshForum(),ee()==="challenge"&&p.refreshChallenges(),ra(t=>{(O?.uid||null)!==(t?.uid||null)&&(O=t,x.textContent="",x.hidden=!0,pe(),bt())})}).catch(e=>(console.error("Fantasy authentication initialization failed:",e),me.textContent="Sign-in is unavailable.",qe.hidden=!0,yt.hidden=!0,J.hidden=!0,x.textContent=e instanceof Error?e.message:String(e),x.hidden=!1,p.refresh()));
